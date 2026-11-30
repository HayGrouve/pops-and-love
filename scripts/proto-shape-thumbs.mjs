// PROTOTYPE (issue #51, branch prototype/pop-shapes; never merged): the three pop shapes as small realistic thumbnails, front-on,
// stick down, in every flavour's coating: the round cake pop, the disc (3/4, so its face and thick edge show) and the cakesicle
// (a tall rounded bar on a flat wooden stick).
//
//   node scripts/proto-shape-thumbs.mjs      writes public/img/proto-shape-<shape>-<flavour>.webp and lib/proto-shape-art.ts
//
// The coating is the box pops' own (scripts/box-pops.mjs, whose renderer block is copied below unchanged): each flavour's colour
// and light fitted from its pop in the guide as a function of the surface normal, the light turned to the upper left as in the
// box, the same satin sheen and edge darkening, and real speckles cut out of the guide's source photo. Here the normal comes from
// a small signed-distance ray-marcher (orthographic, in cm), so the same coating can be laid on any shape; the speckles are
// scattered evenly over the visible surface and stamped on its tangent plane. Sticks: a white paper one (round pop, disc) and a
// pale wooden one (cakesicle), lit by the same sun, with the head's soft shadow and a little occlusion where they go in, each
// cut off cleanly (round 2: a short fading stub made the round pop read as a push-pin). Every picture is 30 px per cm, so the page can draw them to scale or not.
import sharp from 'sharp';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SRC = 'design/assets/img';
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = process.env.OUT || 'public/img';  // OUT=<folder> ONLY=disc: just trying things (no lib file is written)
const FLAVOURS = JSON.parse(readFileSync('dictionaries/types.ts', 'utf8').match(/flavourIds = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const MIRROR_BLEND = 0.3;
const LIGHT = { el: 50, az: 125 };
const SHEEN = { k: 0.06, p: 10 };
const PX_PER_CM = 30;
const SS = 3;                 // samples per pixel each way
const BALL_R = 1.9;           // cm: the round pop (about 3.8 cm across); the speckles' scale and density are set by it
const STICK = 4.6;            // cm of paper stick under the round pop and the disc: about 1.2x the ball's width, ending crisply
const WOOD_STICK = 3.0;       // cm of the cakesicle's wooden stick below the bar (over 30% of its length)
const WEBP = { quality: 88, alphaQuality: 92, smartSubsample: true, effort: 6 };
// ---------------------------------------------------------------- COPIED from scripts/hero-bouquet.mjs (PR #19), unchanged
const LUT = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const toS = (v) => {
  v = Math.min(1, Math.max(0, v));
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
};
const ss = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const quantile = (a, q) => {
  const s = Float64Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
};
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
// Gaussian elimination with partial pivoting; A is n rows of n + 1 (the right-hand side last)
function solve(A, n) {
  for (let i = 0; i < n; i++) {
    let m = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(A[j][i]) > Math.abs(A[m][i])) m = j;
    [A[i], A[m]] = [A[m], A[i]];
    for (let j = i + 1; j < n; j++) {
      const f = A[j][i] / A[i][i];
      for (let k = i; k <= n; k++) A[j][k] -= f * A[i][k];
    }
  }
  const s = new Float64Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let v = A[i][n];
    for (let k = i + 1; k < n; k++) v -= A[i][k] * s[k];
    s[i] = v / A[i][i];
  }
  return s;
}
// a circle through points: x^2 + y^2 = a x + b y + c
function circle(pts) {
  const M = Array.from({ length: 3 }, () => new Float64Array(4));
  for (const [x, y] of pts) {
    const f = [x, y, 1], z = x * x + y * y;
    for (let p = 0; p < 3; p++) {
      for (let q = 0; q < 3; q++) M[p][q] += f[p] * f[q];
      M[p][3] += f[p] * z;
    }
  }
  const [a, b, c] = solve(M, 3);
  return { cx: a / 2, cy: b / 2, R: Math.sqrt(c + (a * a + b * b) / 4) };
}
// a seeded random, so a re-run makes the same picture
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---- 1. The speckles, cut out of the guide's source photo (the white pop on the cup rim).
async function speckleStamps() {
  const { data: full, info } = await sharp(`${SRC}/pop-flavour-source-crop.jpg`).raw().toBuffer({ resolveWithObject: true });
  // the ball's outline: along rays from a rough centre, the first pixel of the blue-grey backdrop (not towards the stick)
  const FW = info.width, pts = [];
  for (let a = 0; a < 360; a += 3) {
    if (a > 20 && a < 80) continue;
    const t = (a * Math.PI) / 180;
    for (let r = 300; r < 520; r++) {
      let bg = 0;
      for (let k = 0; k < 4; k++) {
        const i = (Math.round(490 + Math.sin(t) * (r + k)) * FW + Math.round(497 + Math.cos(t) * (r + k))) * 3;
        if (full[i + 2] - full[i] > 6) bg++;
      }
      if (bg >= 3) {
        pts.push([497 + Math.cos(t) * r, 490 + Math.sin(t) * r]);
        break;
      }
    }
  }
  const c0 = circle(pts);
  // work on the ball's box only
  const left = Math.max(0, Math.floor(c0.cx - c0.R - 4)), top = Math.max(0, Math.floor(c0.cy - c0.R - 4));
  const W = Math.min(FW - left, Math.ceil(2 * c0.R + 8)), H = Math.min(info.height - top, Math.ceil(2 * c0.R + 8)), N = W * H;
  const cx = c0.cx - left, cy = c0.cy - top, R = c0.R;
  const lin = [0, 1, 2].map((ch) => {
    const a = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = LUT[full[((y + top) * FW + x + left) * 3 + ch]];
    return a;
  });
  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) Y[i] = lum([lin[0][i], lin[1][i], lin[2][i]]);
  const blur = (a, s) => {
    const r = Math.ceil(3 * s), k = new Float32Array(2 * r + 1);
    let t = 0;
    for (let i = -r; i <= r; i++) t += k[i + r] = Math.exp((-i * i) / (2 * s * s));
    for (let i = 0; i < k.length; i++) k[i] /= t;
    const tmp = new Float32Array(N), o = new Float32Array(N);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += k[i + r] * a[y * W + Math.min(W - 1, Math.max(0, x + i))];
      tmp[y * W + x] = v;
    }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let v = 0;
      for (let i = -r; i <= r; i++) v += k[i + r] * tmp[Math.min(H - 1, Math.max(0, y + i)) * W + x];
      o[y * W + x] = v;
    }
    return o;
  };
  const mul = (a, w) => a.map((v, i) => v * w[i]);
  const norm = (num, den) => num.map((v, i) => (den[i] > 1e-4 ? v / den[i] : 0));
  const geo = (i) => {
    const u = ((i % W) - cx) / R, v = (((i / W) | 0) - cy) / R;
    return { rho: Math.hypot(u, v), ang: (Math.atan2(v, u) * 180) / Math.PI };
  };
  const inside = new Float32Array(N);
  for (let i = 0; i < N; i++) inside[i] = geo(i).rho * R < R - 4 ? 1 : 0;
  // dark = darker than the coating around it (speckles and drizzle)
  let L = norm(blur(mul(Y, inside), 14), blur(inside, 14));
  const lit = inside.map((v, i) => (v && Y[i] > 0.8 * L[i] ? 1 : 0));
  L = norm(blur(mul(Y, lit), 8), blur(lit, 8));
  const dark = inside.map((v, i) => (v && Y[i] < 0.93 * L[i] ? 1 : 0));
  // the drizzle: dark areas too wide to be speckles (they survive an erosion), grown back out past their raised, lit edges
  const er = blur(dark, 8);
  const dz = blur(er.map((v) => (v > 0.9 ? 1 : 0)), 12);
  const drizzle = dz.map((v) => (v > 0.01 ? 1 : 0));
  const db = blur(dark, 1.2);
  const clean = inside.map((v, i) => (v && db[i] < 0.08 && !drizzle[i] ? 1 : 0));
  // each pixel over the clean coating around it: 1 is coating, darker is speckle
  const rr = lin.map((a) => {
    const loc = norm(blur(mul(a, clean), 10), blur(clean, 10));
    return a.map((v, i) => (inside[i] ? Math.min(1.04, Math.max(0.04, v / Math.max(loc[i], 1e-4))) : 1));
  });
  // the good part of the ball: not the drizzle, the neck (lower right) or near the rim; and its surface area, in R^2
  const good = new Uint8Array(N);
  let area = 0;
  for (let i = 0; i < N; i++) {
    const { rho, ang } = geo(i);
    if (!inside[i] || rho > 0.88 || drizzle[i] || (rho > 0.65 && ang > 5 && ang < 95)) continue;
    good[i] = 1;
    area += 1 / (R * R * Math.sqrt(1 - rho * rho));
  }
  // stamps: every clear speckle wholly in the good part, with a 2 px margin, its colour over the coating (faint mottle let go)
  const dl = (i) => 1 - lum([rr[0][i], rr[1][i], rr[2][i]]);
  const seen = new Uint8Array(N), stamps = [];
  for (let i0 = 0; i0 < N; i0++) {
    if (!good[i0] || seen[i0] || dl(i0) < 0.22) continue;
    const comp = [i0];
    seen[i0] = 1;
    let whole = true;
    for (let q = 0; q < comp.length; q++) {
      const i = comp[q];
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= N || seen[j] || dl(j) < 0.11) continue;
        if (!good[j]) {
          whole = false;
          continue;
        }
        seen[j] = 1;
        comp.push(j);
      }
    }
    if (!whole || comp.length < 8 || comp.length > 1500 || Math.max(...comp.map(dl)) < 0.3) continue;
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const i of comp) {
      const x = i % W, y = (i / W) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 -= 2; y0 -= 2; x1 += 2; y1 += 2;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Float32Array(w * h * 3);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, k = 0.85 * ss(dl(i), 0.03, 0.12), o = ((y - y0) * w + x - x0) * 3;
      for (let ch = 0; ch < 3; ch++) px[o + ch] = 1 + (rr[ch][i] - 1) * k;
    }
    stamps.push({ w, h, px });
  }
  console.log(`speckles: ${stamps.length} cut out of the source ball (r ${R.toFixed(0)} px), ${(stamps.length / area).toFixed(1)} per R^2 of surface`);
  return { R, density: stamps.length / area, stamps };
}

// A ball's speckles: stamps scattered evenly over its front half, at the source's density, each turned and flipped at random and
// squeezed where the surface turns away. The layer over the box (x0, y0, w, h); 1 is coating.
function speckles(SPK, b, n, sc, x0, y0, w, h) {
  const lay = [0, 1, 2].map(() => new Float32Array(w * h).fill(1));
  const rand = rng(1000 + n * 7919), r = b.r * sc, cx = b.x * sc, cy = b.y * sc, s = r / SPK.R;
  const count = Math.round(SPK.density * 2 * Math.PI);
  for (let k = 0; k < count; k++) {
    const nz = rand(), az = rand() * 2 * Math.PI, st = SPK.stamps[Math.floor(rand() * SPK.stamps.length)];
    const turn = Math.floor(rand() * 4), flip = rand() < 0.5;
    if (nz < 0.08) continue; // too side-on to see
    const rho = Math.sqrt(1 - nz * nz), u = rho * Math.cos(az), v = rho * Math.sin(az);
    const px = cx + u * r, py = cy + v * r;
    const ex = rho > 1e-3 ? u / rho : 1, ey = rho > 1e-3 ? v / rho : 0; // the way the surface turns away
    const ext = (Math.max(st.w, st.h) / 2 + 1) * s;
    for (let y = Math.floor(py - ext); y <= Math.ceil(py + ext); y++) for (let x = Math.floor(px - ext); x <= Math.ceil(px + ext); x++) {
      const lx = x - x0, ly = y - y0;
      if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
      const dx = x + 0.5 - px, dy = y + 0.5 - py;
      const a = (dx * ex + dy * ey) / nz, t = -dx * ey + dy * ex; // across the turn (unsqueezed), and along it
      let sx = (a * ex - t * ey) / s, sy = (a * ey + t * ex) / s;
      for (let q = 0; q < turn; q++) [sx, sy] = [-sy, sx];
      if (flip) sx = -sx;
      const fx = sx + st.w / 2 - 0.5, fy = sy + st.h / 2 - 0.5;
      if (fx < 0 || fy < 0 || fx > st.w - 1 || fy > st.h - 1) continue;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const at = (X, Y, c) => st.px[(Math.min(st.h - 1, Y) * st.w + Math.min(st.w - 1, X)) * 3 + c];
      const j = ly * w + lx;
      for (let c = 0; c < 3; c++) {
        const val = (1 - ty) * ((1 - tx) * at(ix, iy, c) + tx * at(ix + 1, iy, c)) + ty * ((1 - tx) * at(ix, iy + 1, c) + tx * at(ix + 1, iy + 1, c));
        lay[c][j] = Math.min(lay[c][j], val);
      }
    }
  }
  return lay;
}

// ---- 2. Each flavour's colour and lighting, from its pop in the guide: linear RGB as a polynomial of degree 4 in the surface
// normal (nx, ny, nz), fitted over the coating; what is darker than the fit (drizzle, speckles) or much lighter is left out and
// the fit repeated. All six guide pops are one photo in one place, so the outline is taken once, from the palest.
const DEG = 4;
const FEATS = [];
for (let a = 0; a <= DEG; a++) for (let b = 0; b <= DEG - a; b++) for (let c = 0; c <= DEG - a - b; c++) FEATS.push([a, b, c]);
const phi = (u, v) => {
  const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
  return FEATS.map(([a, b, c]) => u ** a * v ** b * nz ** c);
};
async function guideOutline() {
  const { data: alpha, info } = await sharp('public/img/pop-flavour-vanilla-cut.webp').ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < 480; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] > 100) { sx += x; sy += y; n++; }
  const pts = [];
  for (let a = 0; a < 360; a += 2) {
    if (a > 55 && a < 125) continue; // the neck
    const t = (a * Math.PI) / 180;
    for (let r = 60; r < 330; r++) {
      const x = Math.round(sx / n + Math.cos(t) * r), y = Math.round(sy / n + Math.sin(t) * r);
      if (x < 0 || y < 0 || x >= W || y >= info.height || alpha[y * W + x] < 128) { pts.push([x, y]); break; }
    }
  }
  return circle(pts);
}
async function guideShade(id, { cx, cy, R }) {
  const { data, info } = await sharp(`public/img/pop-flavour-${id}-cut.webp`).flatten({ background: PAGE }).raw().toBuffer({ resolveWithObject: true });
  const px = [];
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const u = (x + 0.5 - cx) / R, v = (y + 0.5 - cy) / R;
    if (Math.hypot(u, v) > 0.97 || (v > 0.7 && Math.abs(u) < 0.4)) continue;
    const i = (y * info.width + x) * 3;
    px.push({ c: [LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]], f: phi(u, v), w: 1 });
  }
  const F = FEATS.length;
  let coef;
  for (let it = 0; it < 4; it++) {
    coef = [0, 1, 2].map((ch) => {
      const A = Array.from({ length: F }, () => new Float64Array(F + 1));
      for (const p of px) {
        if (!p.w) continue;
        for (let a = 0; a < F; a++) {
          for (let b = 0; b < F; b++) A[a][b] += p.f[a] * p.f[b];
          A[a][F] += p.f[a] * p.c[ch];
        }
      }
      for (let a = 0; a < F; a++) A[a][a] += 1e-4;
      return solve(A, F);
    });
    for (const p of px) {
      const r = lum(p.c) / Math.max(lum(coef.map((k) => k.reduce((t, v, j) => t + v * p.f[j], 0))), 1e-4);
      p.w = r > 0.9 && r < 1.12 ? 1 : 0;
    }
  }
  console.log(`${id}: lighting fitted over ${Math.round((100 * px.filter((p) => p.w).length) / px.length)}% of the guide pop's coating`);
  return (u, v) => {
    const f = phi(u, v);
    return coef.map((k) => Math.max(0, k.reduce((t, c, j) => t + c * f[j], 0)));
  };
}
// ---------------------------------------------------------------- end of COPIED

const rad = (d) => (d * Math.PI) / 180;
const SUN = [Math.cos(rad(LIGHT.el)) * Math.cos(rad(LIGHT.az)), -Math.cos(rad(LIGHT.el)) * Math.sin(rad(LIGHT.az)), Math.sin(rad(LIGHT.el))];
const HL = (() => { const l = Math.hypot(SUN[0], SUN[1], SUN[2] + 1); return [SUN[0] / l, SUN[1] / l, (SUN[2] + 1) / l]; })();
// as scripts/box-pops.mjs lightAngle
function lightAngle(shade) {
  let mean = 0, n = 0;
  const pts = [];
  for (let v = -0.95; v <= 0.95; v += 0.05) for (let u = -0.95; u <= 0.95; u += 0.05) {
    if (u * u + v * v > 0.9) continue;
    const L = lum(shade(u, v));
    pts.push([u, v, L]);
    mean += L;
    n++;
  }
  mean /= n;
  let x = 0, y = 0;
  for (const [u, v, L] of pts) { x += (L - mean) * u; y += (L - mean) * v; }
  return Math.atan2(y, x);
}

// ---- Signed distances, cm. Object space: x right, y down (the stick goes +y), z towards the camera; the head's centre at 0.
const len2 = (x, y) => Math.hypot(x, y);
const len3 = (x, y, z) => Math.hypot(x, y, z);
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const capsuleY = (x, y, z, y0, y1, r) => len3(x, y - Math.min(y1, Math.max(y0, y)), z) - r;
// a cylinder round y from y0 down to y1
const rodY = (x, y, z, y0, y1, r) => {
  const dx = len2(x, z) - r, dy = Math.max(y0 - y, y - y1);
  return Math.min(Math.max(dx, dy), 0) + len2(Math.max(dx, 0), Math.max(dy, 0));
};
// a 2D shape in x-y, extruded along z to half-thickness h with its edges rounded by rr (rounded extrusion)
const extrude = (d2, z, h, rr) => {
  const wx = d2 + rr, wy = Math.abs(z) - (h - rr);
  return Math.min(Math.max(wx, wy), 0) + len2(Math.max(wx, 0), Math.max(wy, 0)) - rr;
};
// 2D rounded box (half sizes bx, by, corner radius r)
const box2 = (x, y, bx, by, r) => {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r;
  return Math.min(Math.max(qx, qy), 0) + len2(Math.max(qx, 0), Math.max(qy, 0)) - r;
};

// Each shape: its head (coated), its stick, its material, its turn (yaw about y, then pitch about x, degrees)
const SHAPES = {
  // the round cake pop: a ball, the coating's collar where the stick goes in, a white paper stick
  round: {
    yaw: 0, pitch: 0, stick: 'paper',
    head: (x, y, z) => smin(len3(x, y, z) - BALL_R, capsuleY(x, y, z, 1.4, 2.12, 0.27), 0.5),
    stickD: (x, y, z) => rodY(x, y, z, 1.0, BALL_R + STICK, 0.2),
  },
  // the disc: a flat round, about 6.5 cm across and 1.5 cm thick, seen front-on (round 2: the 3/4 view read as an egg or a
  // balloon at 40 px). Its face flat, shaded flat (see flatFace in main: an even gradient and a broad soft sheen, not a ball's
  // highlight), its rim coated round and darkened (rim) so a band of it reads as the edge of a coin.
  disc: {
    yaw: 0, pitch: 0, stick: 'paper', flatFace: { R: 3.25, rim: 0.45, tone: 0.86 },
    head: (x, y, z) => {
      const d = extrude(len2(x, y) - 3.25, z, 0.75, 0.56);
      return smin(d, capsuleY(x, y, z, 2.9, 3.62, 0.26), 0.4);
    },
    stickD: (x, y, z) => rodY(x, y, z, 2.0, 3.25 + STICK, 0.2),
  },
  // the cakesicle: a tall bar, rounded top, softly rounded bottom corners, 5 cm wide, 8 cm tall, 2 cm thick, its face a little
  // domed; a flat pale wooden stick
  cakesicle: {
    yaw: -24, pitch: -8, stick: 'wood', satin: { x: -0.9, y: -1.6, sx: 1.1, sy: 1.9, k: 0.045 },
    head: (x, y, z) => {
      const w = 2.5, mid = -1.5, bot = 4;
      // the 2D outline: a half-disc on top of a rectangle with rounded bottom corners (its top corners far up, out of the way)
      const outline = y < mid ? len2(x, y - mid) - w : box2(x, y - (mid - 2 + bot) / 2, w, (bot - mid + 2) / 2, 1.0);
      // the face a little domed: a smooth bulge, highest in the middle
      const px = Math.max(0, 1 - (x / w) ** 2), py = Math.max(0, 1 - (y / 4.1) ** 2);
      const dome = 0.22 * px * Math.sqrt(py);
      return extrude(outline, z, 1.0, 0.6) - dome;
    },
    stickD: (x, y, z) => {
      const by = 4 + WOOD_STICK, bx = 0.5, bz = 0.11;
      const qx = Math.abs(x) - bx + 0.08, qy = Math.abs(y - (3 + by) / 2) - (by - 3) / 2 + 0.08, qz = Math.abs(z) - bz + 0.05;
      return Math.min(Math.max(qx, qy, qz), 0) + len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) - 0.08;
    },
  },
};

// rotation: object -> view (yaw about y, then pitch about x) and its inverse
function rot(yaw, pitch) {
  const cy = Math.cos(rad(yaw)), sy = Math.sin(rad(yaw)), cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  // view = Rx(pitch) * Ry(yaw) * obj
  const M = [
    [cy, 0, sy],
    [sp * sy, cp, -sp * cy],
    [-cp * sy, sp, cp * cy],
  ];
  const toView = (p) => [M[0][0] * p[0] + M[0][1] * p[1] + M[0][2] * p[2], M[1][0] * p[0] + M[1][1] * p[1] + M[1][2] * p[2], M[2][0] * p[0] + M[2][1] * p[1] + M[2][2] * p[2]];
  const toObj = (p) => [M[0][0] * p[0] + M[1][0] * p[1] + M[2][0] * p[2], M[0][1] * p[0] + M[1][1] * p[1] + M[2][1] * p[2], M[0][2] * p[0] + M[1][2] * p[1] + M[2][2] * p[2]];
  return { toView, toObj };
}

// ---- Geometry pass: per sample, what is hit (0 nothing, 1 coating, 2 stick), where (view space) and its normal
function geometry(shape) {
  const { toObj } = rot(shape.yaw, shape.pitch);
  const sdf = (p) => { const o = toObj(p); return Math.min(shape.head(o[0], o[1], o[2]), shape.stickD(o[0], o[1], o[2])); };
  const headV = (p) => { const o = toObj(p); return shape.head(o[0], o[1], o[2]); };
  const stickV = (p) => { const o = toObj(p); return shape.stickD(o[0], o[1], o[2]); };
  // the head's extent in view space, and the stick's end, by brute force on a coarse grid
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, end = -1e9;
  for (let y = -6; y <= 11; y += 0.04) for (let x = -5; x <= 5; x += 0.04) {
    let head = false, any = false;
    for (let z = 6; z >= -6; z -= 0.08) {
      if (headV([x, y, z]) < 0) { head = any = true; break; }
      if (stickV([x, y, z]) < 0) any = true;
    }
    if (head) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (any) end = Math.max(end, y);
  }
  const pad = 0.12;
  const X0 = Math.min(x0 - pad, -0.6), X1 = Math.max(x1 + pad, 0.6), Y0 = y0 - pad, Y1 = end + 0.1;
  const W = Math.ceil((X1 - X0) * PX_PER_CM), H = Math.ceil((Y1 - Y0) * PX_PER_CM);
  const N = W * H * SS * SS;
  const kind = new Uint8Array(N), P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), shadow = new Float32Array(N).fill(1), ao = new Float32Array(N).fill(1);
  const e = 1e-3;
  for (let py = 0; py < H * SS; py++) for (let px = 0; px < W * SS; px++) {
    const i = py * W * SS + px;
    const x = X0 + (px + 0.5) / (SS * PX_PER_CM), y = Y0 + (py + 0.5) / (SS * PX_PER_CM);
    let z = 8, hit = false;
    for (let it = 0; it < 160; it++) {
      const d = sdf([x, y, z]);
      if (d < 2e-4) { hit = true; break; }
      z -= Math.max(d * 0.8, 1e-4);
      if (z < -8) break;
    }
    if (!hit) continue;
    const p = [x, y, z];
    const isHead = headV(p) <= stickV(p) + 1e-4;
    const f = isHead ? headV : stickV;
    let nx = f([x + e, y, z]) - f([x - e, y, z]), ny = f([x, y + e, z]) - f([x, y - e, z]), nz = f([x, y, z + e]) - f([x, y, z - e]);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    kind[i] = isHead ? 1 : 2;
    P.set(p, i * 3);
    Nn.set([nx, ny, nz], i * 3);
    if (!isHead) {
      // the head's soft shadow on the stick, towards the sun; and a little occlusion close under the head
      let s = 1, t = 0.03;
      for (let it = 0; it < 80 && t < 12; it++) {
        const h = headV([x + SUN[0] * t + nx * 0.01, y + SUN[1] * t + ny * 0.01, z + SUN[2] * t + nz * 0.01]);
        if (h < 1e-4) { s = 0; break; }
        s = Math.min(s, (10 * h) / t);
        t += Math.max(h, 0.02);
      }
      shadow[i] = 0.25 + 0.75 * Math.max(0, Math.min(1, s));
      // round 3: a firmer contact shadow where the stick goes into the coating
      ao[i] = 0.4 + 0.6 * ss(headV(p), 0.0, 0.8);
    }
  }
  return { W, H, X0, Y0, kind, P, Nn, shadow, ao, headBottom: y1, headTop: y0 };
}

// ---- Speckles over the visible coating: uniform per area of surface (screen points accepted by nz), each with its own tangent
// basis, turn and flip; a grid in view x-y to find them
function scatter(SPK, g, seed) {
  const rand = rng(seed);
  const perCm2 = SPK.density / (BALL_R * BALL_R);
  const scale = BALL_R / SPK.R;          // cm per source pixel
  const heads = [];
  const n = g.W * g.H * SS * SS;
  for (let i = 0; i < n; i++) if (g.kind[i] === 1) heads.push(i);
  const sampleArea = 1 / (SS * PX_PER_CM) ** 2; // cm^2 of screen per sample
  const NZMIN = 0.08;
  const candidates = Math.round((heads.length * sampleArea * perCm2) / NZMIN);
  const list = [];
  for (let k = 0; k < candidates; k++) {
    const i = heads[Math.floor(rand() * heads.length)];
    const nz = g.Nn[i * 3 + 2], acc = rand(), st = SPK.stamps[Math.floor(rand() * SPK.stamps.length)], ang = rand() * 2 * Math.PI, flip = rand() < 0.5;
    if (nz < NZMIN || acc > NZMIN / nz) continue;
    const p = [g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], nn = [g.Nn[i * 3], g.Nn[i * 3 + 1], g.Nn[i * 3 + 2]];
    // a tangent basis: any vector not along the normal, made perpendicular, then turned by ang
    let a = Math.abs(nn[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const d = a[0] * nn[0] + a[1] * nn[1] + a[2] * nn[2];
    a = [a[0] - d * nn[0], a[1] - d * nn[1], a[2] - d * nn[2]];
    const al = Math.hypot(...a); a = a.map((v) => v / al);
    const b = [nn[1] * a[2] - nn[2] * a[1], nn[2] * a[0] - nn[0] * a[2], nn[0] * a[1] - nn[1] * a[0]];
    const c = Math.cos(ang), s = Math.sin(ang);
    const e1 = a.map((v, j) => c * v + s * b[j]), e2 = a.map((v, j) => -s * v + c * b[j]);
    list.push({ p, n: nn, e1, e2, st, flip, ext: (Math.max(st.w, st.h) / 2 + 1) * scale });
  }
  const cell = 0.25, grid = new Map();
  for (const sp of list) {
    const gx = Math.floor(sp.p[0] / cell), gy = Math.floor(sp.p[1] / cell);
    const key = `${gx},${gy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(sp);
  }
  return { list, grid, cell, scale };
}
function speckleAt(sk, p, out) {
  out[0] = out[1] = out[2] = 1;
  const gx = Math.floor(p[0] / sk.cell), gy = Math.floor(p[1] / sk.cell);
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const cellList = sk.grid.get(`${gx + dx},${gy + dy}`);
    if (!cellList) continue;
    for (const sp of cellList) {
      const rx = p[0] - sp.p[0], ry = p[1] - sp.p[1], rz = p[2] - sp.p[2];
      if (Math.abs(rx) > sp.ext || Math.abs(ry) > sp.ext || Math.abs(rz) > sp.ext) continue;
      if (Math.abs(rx * sp.n[0] + ry * sp.n[1] + rz * sp.n[2]) > 0.08) continue; // not on this speckle's patch of surface
      let sx = (rx * sp.e1[0] + ry * sp.e1[1] + rz * sp.e1[2]) / sk.scale, sy = (rx * sp.e2[0] + ry * sp.e2[1] + rz * sp.e2[2]) / sk.scale;
      if (sp.flip) sx = -sx;
      const st = sp.st, fx = sx + st.w / 2 - 0.5, fy = sy + st.h / 2 - 0.5;
      if (fx < 0 || fy < 0 || fx > st.w - 1 || fy > st.h - 1) continue;
      const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
      const at = (X, Y, c) => st.px[(Math.min(st.h - 1, Y) * st.w + Math.min(st.w - 1, X)) * 3 + c];
      for (let c = 0; c < 3; c++) {
        const v = (1 - ty) * ((1 - tx) * at(ix, iy, c) + tx * at(ix + 1, iy, c)) + ty * ((1 - tx) * at(ix, iy + 1, c) + tx * at(ix + 1, iy + 1, c));
        out[c] = Math.min(out[c], v);
      }
    }
  }
  return out;
}

// ---- The coating's colour for a normal, exactly as scripts/box-pops.mjs pop() works it out for its ball
function coating(shade, guide, turnLight, nx, ny, nz) {
  const cl = Math.cos(turnLight), sl = Math.sin(turnLight);
  const rho = Math.min(0.999, Math.hypot(nx, ny)), k = rho > 0.96 ? 0.96 / rho : 1;
  const gu = nx * k * cl - ny * k * sl, gv = nx * k * sl + ny * k * cl;
  const ax = Math.cos(guide), ay = Math.sin(guide), dot = gu * ax + gv * ay, mu = 2 * dot * ax - gu, mv = 2 * dot * ay - gv;
  const t = ss(gv - mv, -MIRROR_BLEND, MIRROR_BLEND), c0 = shade(gu, gv), c1 = shade(mu, mv);
  const spec = SHEEN.k * Math.max(0, nx * HL[0] + ny * HL[1] + Math.max(0, nz) * HL[2]) ** SHEEN.p;
  const f = (1 - 0.25 * ss(rho, 0.96, 1)) * (1 - 0.14 * ss(rho, 0.5, 1));
  return [0, 1, 2].map((ch) => ({ c: (c0[ch] + (c1[ch] - c0[ch]) * t) * f, spec }));
}

// ---- A flat face (the disc): the coating's colour for a face turned to the camera is one flat colour, so it gets an even
// gradient towards the sun and a broad soft sheen up towards it, as a flat glossy coating catches the light; and its rim, where
// the surface turns away (the rounded edge), a band darker than the face, so it reads as the edge of a coin
const SUN2 = (() => { const l = Math.hypot(SUN[0], SUN[1]); return [SUN[0] / l, SUN[1] / l]; })();
// round 3: the rim's shade is a deeper, warmer version of the flavour's own colour (darkening to grey made Vanilla's rim grey
// and Lemon's brass: metal coins), reached by mixing towards it, not by multiplying the colour down
const rimShade = (c) => c.map((v, ch) => Math.pow(v, 1.5) * 0.78 * [1.03, 0.93, 0.8][ch]);
function flatFace({ R, rim, tone }, p, n, c) {
  const along = (p[0] * SUN2[0] + p[1] * SUN2[1]) / R;            // -1 away from the sun .. 1 towards it
  const grad = tone * (1 + 0.1 * along);                          // tone: the face as dark on average as the ball's
  const sx = p[0] - 0.38 * R * SUN2[0], sy = p[1] - 0.38 * R * SUN2[1];
  const sheen = 0.05 * Math.exp(-(sx * sx + sy * sy) / (2 * (0.45 * R) ** 2));
  const turned = 1 - Math.max(0, n[2]);                            // 0 on the face, up to 1 at the very edge
  const t = (rim / 0.45) * ss(turned, 0.004, 0.16), deep = rimShade(c);
  return c.map((v, ch) => (v * grad) * (1 - t) + deep[ch] * t + sheen * (1 - ss(turned, 0.0, 0.1)));
}

// ---- The sticks: white paper (a satin roll) and pale wood (a flat stick, its grain along it)
const PAPER = [0.78, 0.755, 0.71];
const WOOD = [0.62, 0.43, 0.24];
function stickColour(type, p, n, shadow, ao) {
  const lam = Math.max(0, n[0] * SUN[0] + n[1] * SUN[1] + n[2] * SUN[2]);
  const spec = Math.max(0, n[0] * HL[0] + n[1] * HL[1] + n[2] * HL[2]) ** 24;
  let base = PAPER, ks = 0.06;
  if (type === 'wood') {
    const g = 1 + 0.07 * Math.sin(p[0] * 38 + 2.6 * Math.sin(p[1] * 1.7) + 1.3 * Math.sin(p[1] * 4.3 + p[0] * 5)) + 0.04 * Math.sin(p[0] * 97 + p[1] * 0.6);
    base = WOOD.map((v) => v * g);
    ks = 0.02;
  }
  return base.map((v) => v * (0.34 + 0.72 * lam * shadow) * ao + ks * spec * shadow);
}

async function main() {
  const SPK = await speckleStamps();
  const outline = await guideOutline();
  const shades = {};
  for (const f of FLAVOURS) shades[f] = await guideShade(f, outline);
  const angles = FLAVOURS.map((f) => lightAngle(shades[f]));
  const guide = Math.atan2(angles.reduce((t, a) => t + Math.sin(a), 0), angles.reduce((t, a) => t + Math.cos(a), 0));
  const turnLight = guide - Math.atan2(SUN[1], SUN[0]);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  for (const old of readdirSync(OUT).filter((f) => /^proto-shape-.*\.webp$/.test(f) && (!only || only.some((n) => f.startsWith(`proto-shape-${n}-`))))) rmSync(`${OUT}/${old}`);
  const meta = {};
  const files = {};
  for (const [name, shape] of Object.entries(SHAPES).filter(([n]) => !process.env.ONLY || process.env.ONLY.split(',').includes(n))) {
    const t0 = Date.now();
    const g = geometry(shape);
    const sk = scatter(SPK, g, name.length * 7919 + 17);
    console.log(`${name}: ${g.W}x${g.H} px, ${sk.list.length} speckles, ${Date.now() - t0} ms`);
    meta[name] = { width: g.W, height: g.H, cmHigh: Number((g.H / PX_PER_CM).toFixed(3)), headTop: Number(((g.headTop - g.Y0) / (g.H / PX_PER_CM)).toFixed(4)), headBottom: Number(((g.headBottom - g.Y0) / (g.H / PX_PER_CM)).toFixed(4)) };
    files[name] = {};
    const tmp = [0, 0, 0];
    for (const f of FLAVOURS) {
      const out = Buffer.alloc(g.W * g.H * 4);
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        let r = 0, gg = 0, b = 0, hits = 0;
        for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
          const i = (y * SS + sy) * g.W * SS + x * SS + sx;
          const kd = g.kind[i];
          if (!kd) continue;
          const p = [g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], n = [g.Nn[i * 3], g.Nn[i * 3 + 1], g.Nn[i * 3 + 2]];
          let c;
          if (kd === 1) {
            const co = coating(shades[f], guide, turnLight, n[0], n[1], n[2]);
            speckleAt(sk, p, tmp);
            c = co.map((v, ch) => v.c * tmp[ch] + v.spec);
            if (shape.flatFace) c = flatFace(shape.flatFace, p, n, c);
            if (shape.satin) {
              // round 3: a soft, long satin sheen down the bar's face (it read a little like clay), no hotspot
              const { x: hx, y: hy, sx, sy, k } = shape.satin;
              const sh = k * Math.exp(-((p[0] - hx) ** 2) / (2 * sx * sx) - ((p[1] - hy) ** 2) / (2 * sy * sy)) * ss(n[2], 0.6, 0.95);
              c = c.map((v) => v + sh);
            }
          } else c = stickColour(shape.stick, p, n, g.shadow[i], g.ao[i]);
          r += c[0]; gg += c[1]; b += c[2]; hits++;
        }
        if (!hits) continue;
        const j = (y * g.W + x) * 4;
        out[j] = toS(r / hits); out[j + 1] = toS(gg / hits); out[j + 2] = toS(b / hits);
        out[j + 3] = Math.round((255 * hits) / (SS * SS));
      }
      const buf = await sharp(out, { raw: { width: g.W, height: g.H, channels: 4 } }).webp(WEBP).toBuffer();
      // a hash of the file in its name, as /img is cached for a year
      const file = `proto-shape-${name}-${f}-${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.webp`;
      writeFileSync(`${OUT}/${file}`, buf);
      files[name][f] = `/img/${file}`;
      if (process.env.PNG_TO) await sharp(out, { raw: { width: g.W, height: g.H, channels: 4 } }).png().toFile(`${process.env.PNG_TO}/${name}-${f}.png`);
      console.log(`  ${file}: ${(buf.length / 1024).toFixed(1)} KB`);
    }
  }
  if (!process.env.ONLY) writeFileSync('lib/proto-shape-art.ts', `/* PROTOTYPE (issue #51): written by scripts/proto-shape-thumbs.mjs. The three pop shapes' thumbnails per flavour, 30 px per cm;
   cmHigh is each picture's height in cm (to draw them to scale), headTop/headBottom where the head is, as fractions of its height. */
import type { FlavourId } from '@/dictionaries';

export type Shape = 'round' | 'disc' | 'cakesicle';
export const shapeMeta = ${JSON.stringify(meta)} as const satisfies Record<Shape, { width: number; height: number; cmHigh: number; headTop: number; headBottom: number }>;
export const shapeSrc = ${JSON.stringify(files)} as const satisfies Record<Shape, Record<FlavourId, string>>;
`);
}
await main();
