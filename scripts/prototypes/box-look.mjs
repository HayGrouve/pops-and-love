// PROTOTYPE for HayGrouve/pops-and-love#26 (map #20). Throwaway: not part of the site.
// Question: what does the filled box look like? Makes the parts the browser layers into a filled box (design/prototypes/box-look/):
//   - pops/    one top-down pop per flavour, 3 speckle variants each, drawn by the hero's renderer (scripts/hero-bouquet.mjs,
//              PR #19): the same fitted colour and light from the guide pops, the same real speckles. Lines marked LIFTED below
//              are copied from it unchanged.
//   - plates/  the empty box, rendered in Blender (scripts/prototypes/box-look-plate.py): 3 card finishes x 2 ways of seating
//              the pop x 2 camera angles for the 12, and the 6 and 24 in all three finishes.
//   - shadows/ per plate, the shadow one pop casts into its slot: the same render with an invisible ball in one slot, divided by
//              the empty one. Black with alpha, so it darkens whatever card is under it.
//   - data.js  every plate's slot centres and pop radius (from Blender's camera), for the page.
//
//   node scripts/prototypes/box-look.mjs                 everything (Blender plates take ~20 min on 4 cores)
//   node scripts/prototypes/box-look.mjs pops            only the pops
//   node scripts/prototypes/box-look.mjs plates [match]  only the plates (and their shadows) whose name contains match
// Blender's renders are kept in $TMPDIR/box-look-work and reused; RERENDER=1 renders them again.
//
// Blender: BLENDER=/path/to/blender, default ~/.local/opt/blender-4.2.23-linux-x64/blender (the portable 4.2 LTS tarball).
// Card textures: ambientCG Paper001 and Paper006 (CC0), downloaded once into $TMPDIR/box-look-tex.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = 'design/assets/img';
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = 'design/prototypes/box-look';
const WORK = join(tmpdir(), 'box-look-work');
const TEX = join(tmpdir(), 'box-look-tex');
const BLENDER = process.env.BLENDER || join(homedir(), '.local/opt/blender-4.2.23-linux-x64/blender');
const FLAVOURS = ['raspberry', 'blueberry', 'caramel', 'strawberry', 'vanilla', 'lemon'];
const VARIANTS = 3;
const POP_D = 320; // px across: 2x the biggest slot's pop (about 133 css px x 0.9), with room to spare

// ---------------------------------------------------------------- LIFTED from scripts/hero-bouquet.mjs (helpers, speckles, shade)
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

// ---------------------------------------------------------------- end of LIFTED

// ---- 1. The pops: a ball drawn exactly as the hero draws one (render()'s ball loop), alone on a transparent square.
function pop(SPK, shade, n) {
  const pad = 2, S = POP_D + 2 * pad, r = POP_D / 2, c0 = S / 2;
  const spk = speckles(SPK, { x: c0, y: c0, r }, n, 1, 0, 0, S, S);
  const out = Buffer.alloc(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cov = Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - c0, y + 0.5 - c0) + 0.5));
    if (cov <= 0) continue;
    const u = (x + 0.5 - c0) / r, v = (y + 0.5 - c0) / r, rho = Math.min(0.999, Math.hypot(u, v)), k = rho > 0.96 ? 0.96 / rho : 1;
    const c = shade(u * k, v * k), j = y * S + x, f = 1 - 0.25 * ss(rho, 0.96, 1);
    for (let ch = 0; ch < 3; ch++) out[j * 4 + ch] = toS(c[ch] * spk[ch][j] * f);
    out[j * 4 + 3] = Math.round(cov * 255);
  }
  return sharp(out, { raw: { width: S, height: S, channels: 4 } });
}

async function makePops() {
  mkdirSync(`${OUT}/pops`, { recursive: true });
  const SPK = await speckleStamps();
  const outline = await guideOutline();
  for (const f of FLAVOURS) {
    const shade = await guideShade(f, outline);
    for (let v = 0; v < VARIANTS; v++) {
      const img = pop(SPK, shade, FLAVOURS.indexOf(f) * 10 + v);
      const i = await img.clone().webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(`${OUT}/pops/pop-${f}-${v}.webp`);
      await img.clone().avif({ quality: 60, effort: 9, chromaSubsampling: '4:4:4' }).toFile(`${OUT}/pops/pop-${f}-${v}.avif`);
      console.log(`pops/pop-${f}-${v}.webp  ${i.width}px  ${(i.size / 1024).toFixed(1)} KB`);
    }
  }
}

// The other option: the flavour guide's own pops, ball only (they carry the guide's chocolate drizzle), cut out on its outline.
async function makeGuidePops() {
  for (const f of FLAVOURS) {
    const file = `public/img/pop-flavour-${f}-cut.webp`;
    // the ball's outline: its widest span and its top, above the stick. The cut-out's alpha follows brightness (its drizzle and
    // shaded rim are part-transparent), so anything over 24 counts as ball
    const { data: al, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
    let x0 = info.width, x1 = 0, y0 = info.height;
    for (let y = 0; y < 480; y++) for (let x = 0; x < info.width; x++) if (al[y * info.width + x] > 24) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); }
    // then a circle through the left and right edges of each row down to below the middle (the neck starts lower)
    const pts = [];
    for (let y = y0 + 4; y < y0 + 1.5 * (x1 - x0) / 2; y++) {
      let l = -1, r = -1;
      for (let x = 0; x < info.width; x++) if (al[y * info.width + x] > 24) { if (l < 0) l = x; r = x; }
      if (l >= 0) pts.push([l, y], [r + 1, y]);
    }
    const { cx, cy, R } = circle(pts), sc = POP_D / (2 * R), S = POP_D + 4;
    const half = R + 2 / sc, left = Math.round(cx - half), top = Math.round(cy - half), side = Math.round(2 * half);
    // over the page colour first (as the guide shows it), so the drizzle stays dark over any card; then cut on the circle
    const ball = await sharp(file).flatten({ background: PAGE }).extract({ left, top, width: side, height: side }).resize(S, S).ensureAlpha().raw().toBuffer();
    const c0 = S / 2, r = POP_D / 2 - 1; // a pixel inside the edge, clear of the cut-out's fringe
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const cov = Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - c0, y + 0.5 - c0) + 0.5));
      ball[(y * S + x) * 4 + 3] = Math.round(255 * cov);
    }
    const i = await sharp(ball, { raw: { width: S, height: S, channels: 4 } }).webp({ quality: 82, alphaQuality: 90, effort: 6 }).toFile(`${OUT}/pops/guide-${f}.webp`);
    console.log(`pops/guide-${f}.webp  ${i.width}px  ${(i.size / 1024).toFixed(1)} KB  (ball r ${R} px in the guide file)`);
  }
}

// ---- 2. The plates and their shadows.
const SIZES = { 6: [3, 2], 12: [4, 3], 24: [6, 4] };
const WIDTH = { 6: 1100, 12: 1400, 24: 1900 }; // the plate image (box + room for its shadow) at 2x the #25 sizes
const PROBE = { 6: 1, 12: 5, 24: 8 };          // the slot whose shadow is measured: inside the grid where there is one
const PLATES = [];
for (const material of ['black', 'kraft', 'cream']) {
  for (const seat of ['well', 'stick']) PLATES.push({ n: 12, material, seat, tilt: 0 });
  PLATES.push({ n: 12, material, seat: 'well', tilt: 20 });
  for (const n of [6, 24]) PLATES.push({ n, material, seat: 'well', tilt: 0 });
}
const plateName = (p) => `box-${p.n}-${p.material}-${p.seat}-t${p.tilt}`;

async function textures() {
  for (const a of ['Paper001', 'Paper006']) {
    if (existsSync(`${TEX}/${a}/${a}_2K-JPG_Color.jpg`)) continue;
    mkdirSync(`${TEX}/${a}`, { recursive: true });
    const res = await fetch(`https://ambientcg.com/get?file=${a}_2K-JPG.zip`);
    if (!res.ok) throw new Error(`ambientCG ${a}: ${res.status}`);
    writeFileSync(`${TEX}/${a}.zip`, Buffer.from(await res.arrayBuffer()));
    execFileSync('unzip', ['-oq', `${TEX}/${a}.zip`, '-d', `${TEX}/${a}`]);
  }
}

function blender(cfg) {
  const json = cfg.out.replace(/\.png$/, '.json');
  if (!process.env.RERENDER && existsSync(cfg.out) && existsSync(json)) return JSON.parse(readFileSync(json, 'utf8')); // RERENDER=1 redoes it
  execFileSync(BLENDER, ['--background', '--factory-startup', '--python', 'scripts/prototypes/box-look-plate.py', '--', JSON.stringify(cfg)], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  return JSON.parse(readFileSync(json, 'utf8'));
}

// 16-bit RGBA, as linear luminance and alpha
async function linear16(file) {
  const { data, info } = await sharp(file).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const px = new Uint16Array(data.buffer, data.byteOffset, data.length / 2), N = info.width * info.height;
  const toL = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const Y = new Float32Array(N), A = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    Y[i] = 0.2126 * toL(px[i * 4] / 65535) + 0.7152 * toL(px[i * 4 + 1] / 65535) + 0.0722 * toL(px[i * 4 + 2] / 65535);
    A[i] = px[i * 4 + 3] / 65535;
  }
  return { Y, A, W: info.width, H: info.height };
}

async function makePlate(p) {
  const name = plateName(p), [cols, rows] = SIZES[p.n];
  const base = { cols, rows, material: p.material, seat: p.seat, tilt: p.tilt, width: WIDTH[p.n], tex: TEX, samples: 64 };
  const t0 = Date.now();
  const meta = blender({ ...base, out: resolve(`${WORK}/${name}.png`), probe: null });
  const half = 2.6;
  blender({ ...base, out: resolve(`${WORK}/${name}-probe.png`), probe: PROBE[p.n], probeHalf: half, samples: 256 });
  // the plate
  // the table shadow is cut off where the picture ends: fade the picture's alpha out over its outer 5%
  const { data: raw, info: ri } = await sharp(`${WORK}/${name}.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fade = 0.05 * ri.width;
  for (let y = 0; y < ri.height; y++) for (let x = 0; x < ri.width; x++) {
    const d = Math.min(x, y, ri.width - 1 - x, ri.height - 1 - y);
    if (d < fade) raw[(y * ri.width + x) * 4 + 3] = Math.round(raw[(y * ri.width + x) * 4 + 3] * ss(d, 0, fade));
  }
  const png = await sharp(raw, { raw: { width: ri.width, height: ri.height, channels: 4 } }).png().toBuffer();
  const iw = await sharp(png).webp({ quality: 80, alphaQuality: 80, effort: 6 }).toFile(`${OUT}/plates/${name}.webp`);
  const ia = await sharp(png).avif({ quality: 55, effort: 9 }).toFile(`${OUT}/plates/${name}.avif`);
  // the shadow: probe over empty, around the probe ball, as black with alpha (in sRGB: what darkens by that ratio in linear)
  const E = await linear16(`${WORK}/${name}.png`), P = await linear16(`${WORK}/${name}-probe.png`);
  const [bx, by] = meta.balls[PROBE[p.n]], S = Math.round(half * meta.ballR), cx = Math.round(bx), cy = Math.round(by);
  const side = 2 * S, alpha = new Float32Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const X = cx - S + x, Y = cy - S + y;
    if (X < 0 || Y < 0 || X >= E.W || Y >= E.H) continue;
    const i = Y * E.W + X;
    let ratio = 1;
    if (E.A[i] > 0.99 && P.A[i] > 0.99 && E.Y[i] > 0.004) ratio = Math.min(1, P.Y[i] / E.Y[i]);
    const edge = Math.min(x, y, side - 1 - x, side - 1 - y) / (0.12 * S); // fade out towards the square's edge
    alpha[y * side + x] = (1 - ratio ** (1 / 2.2)) * ss(edge, 0, 1);
  }
  const a8 = Buffer.alloc(side * side * 2);
  for (let i = 0; i < side * side; i++) a8[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0, alpha[i])));
  // soft, so half size is plenty: the page scales it back up
  const is = await sharp(a8, { raw: { width: side, height: side, channels: 2 } }).blur(0.8).resize(side / 2, side / 2).webp({ quality: 85, alphaQuality: 85, effort: 6 }).toFile(`${OUT}/shadows/${name}.webp`);
  console.log(`${name}: plate ${iw.width}x${iw.height} ${(iw.size / 1024).toFixed(0)} KB webp / ${(ia.size / 1024).toFixed(0)} KB avif, shadow ${side}px ${(is.size / 1024).toFixed(1)} KB, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return {
    name, ...p, cols, rows, width: meta.width, height: meta.height, ballR: meta.ballR, balls: meta.balls, box: meta.box, shadowSide: side,
    kb: { plateWebp: iw.size / 1024, plateAvif: ia.size / 1024, shadow: is.size / 1024 },
  };
}

async function makePlates(match) {
  mkdirSync(`${OUT}/plates`, { recursive: true });
  mkdirSync(`${OUT}/shadows`, { recursive: true });
  mkdirSync(WORK, { recursive: true });
  await textures();
  const dataFile = `${OUT}/data.js`;
  const prev = existsSync(dataFile) ? JSON.parse(readFileSync(dataFile, 'utf8').replace(/^window\.BOX_LOOK = /, '').replace(/;\s*$/, '')) : { plates: {} };
  for (const p of PLATES) {
    if (match && !plateName(p).includes(match)) continue;
    prev.plates[plateName(p)] = await makePlate(p);
  }
  prev.pops = Object.fromEntries(FLAVOURS.map((f) => [f, Array.from({ length: VARIANTS }, (_, v) => {
    const file = `${OUT}/pops/pop-${f}-${v}.webp`;
    return existsSync(file) ? statSync(file).size / 1024 : null;
  })]));
  writeFileSync(dataFile, `window.BOX_LOOK = ${JSON.stringify(prev)};\n`);
  console.log(`wrote ${dataFile}`);
}

const [what, match] = process.argv.slice(2);
if (!what || what === 'pops') await makePops();
if (!what || what === 'pops' || what === 'guide') await makeGuidePops();
if (!what || what === 'plates') await makePlates(match);
