// Makes the pictures of "Create your box" (#33 slice 3; the look is #26's): everything the browser layers into a filled box.
//
//   node scripts/box-pops.mjs        writes public/img/box-* and lib/box-art.ts
//
// What it writes (public/img; every name carries a hash of the file, since /img is cached for a year):
//   box-<n>-<hash>.webp          the empty box of 6 (3x2), 12 (4x3) or 24 (6x4) seen straight down, with room for its soft
//                                shadow on the table, transparent elsewhere. A Blender render (scripts/box-plate.py).
//   box-<n>-shadow-<hash>.webp   the shadow one pop casts into and around its hole: black with alpha, half size (it is soft).
//                                Measured as the box rendered with an invisible ball in one slot, divided by the empty box.
//   box-<n>-rim-<hash>.webp      the hole's lip as it looks with a pop in it, laid OVER the pop: the insert's edge hides the rim of
//                                the ball all round, with the contact shadow where the ball goes in. From the same scene with the
//                                ball as a holdout (transparent where it shows), and a white ball with and without the box.
//   box-pop-<flavour>-<0|1|2>-<hash>.webp   one top-down pop per flavour and speckle variant, drawn by the hero's renderer.
// and lib/box-art.ts: per box the picture's size, where the box is in it, the pop radius, every slot centre and the files; the
// pop files; the per-slot size table (+-2%) and the speckle-variant rule.
//
// How the page lays a box out (all in percentages of the picture, so it scales smoothly): a wrapper the size of the box itself
// (box: [x0, y0, x1, y1] in the picture), the picture hung over it; then for every filled slot, in this order: its shadow
// (shadowSide square, centred on the slot), its pop (2 * ballR * POP_SIDE / POP_BALL wide, centred, CSS `scale` from slotScale)
// and its rim (rimSide square, centred). Empty slots get none of the three, and show the empty hole.
//
// The pops: the hero's renderer, copied (the block marked COPIED below, unchanged) from scripts/hero-bouquet.mjs on
// feat/hero-smooth (PR #19, commit c539b09), so this script does not depend on that branch. Each flavour's colour and light are
// fitted from its pop in the guide (public/img/pop-flavour-*-cut.webp), and its speckles are real ones cut out of the guide's
// source photo (design/assets/img/pop-flavour-source-crop.jpg) and scattered afresh. Per variant the speckles are a new scatter,
// turned by SPECKLE_TURN (drawn turned, so the light stays put), and the coating a shade lighter or darker (TONE).
//
// Needs:
//   - Blender 4.2 LTS: the portable Linux tarball (download.blender.org/release/Blender4.2/blender-4.2.23-linux-x64.tar.xz)
//     unpacked into ~/.local/opt (no sudo). BLENDER=/path/to/blender if it is elsewhere. Cycles on the CPU.
//   - The card texture, ambientCG Paper001 (2K JPG, CC0 1.0: https://ambientcg.com/view?id=Paper001,
//     https://docs.ambientcg.com/license/), downloaded on the first run into $TMPDIR/box-pops-tex and checked against its hash.
// Blender's renders are kept in $TMPDIR/box-pops-work, named by a hash of their settings and of scripts/box-plate.py, so they are
// redone only when either changes (RERENDER=1 redoes them anyway). From scratch it takes about 15 minutes on 4 cores.
// Reproducing: with the renders cached, a re-run writes the same bytes every time. Rendered afresh, the box pictures and pops
// come out the same, but Blender's renders are not bit-exact from run to run, so the rim and shadow images can differ by one
// level in a few pixels, which gives them new hashed names (and lib/box-art.ts new file names). Nothing visible changes.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = 'design/assets/img';
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = 'public/img';
const LIB = 'lib/box-art.ts';
const PLATE_PY = 'scripts/box-plate.py';
const WORK = join(tmpdir(), 'box-pops-work');
const TEX = join(tmpdir(), 'box-pops-tex');
const BLENDER = process.env.BLENDER || join(homedir(), '.local/opt/blender-4.2.23-linux-x64/blender');
const TEX_ZIP = { url: 'https://ambientcg.com/get?file=Paper001_2K-JPG.zip', sha256: '21b3b955d9cd8bd6c83ebac6a71f7dcbaea819d28b6a0f82a1a3805f67793dcb' };
// the flavours in the guide's order, as dictionaries/types.ts lists them (the variant rule counts in this order)
const FLAVOURS = JSON.parse(readFileSync('dictionaries/types.ts', 'utf8').match(/flavourIds = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const VARIANTS = 3;
const SPECKLE_TURN = [0, 120, 240]; // degrees, per variant
const TONE = [1, 0.97, 1.03];       // the coating's brightness, per variant
const POP_D = 280;                  // px across: 2x the biggest slot's pop (#25: about 133 css px x 0.9 at most)
const POP_PAD = 2;                  // transparent margin round the ball
const SIZES = { 6: [3, 2], 12: [4, 3], 24: [6, 4] };
const WIDTH = { 6: 1100, 12: 1400, 24: 1900 }; // the box picture (box + room for its shadow): 2x #25's largest boxes
const PROBE = { 6: 1, 12: 5, 24: 8 };          // the slot the shadow and rim are measured in: inside the grid where there is one
const SHADOW_HALF = 2.6;                       // the shadow image reaches 2.6 pop radii each way
const RIM_HALF = 1.2;                          // the rim image 1.2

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

const sha = (buf, n = 8) => createHash('sha256').update(buf).digest('hex').slice(0, n);
const kb = (b) => `${(b.length / 1024).toFixed(1)} KB`;
const written = [];
function emit(name, buf) {
  writeFileSync(`${OUT}/${name}`, buf);
  written.push(name);
  return `/img/${name}`;
}

// ---- 1. The pops: a ball drawn as the hero draws one (render()'s ball loop), alone on a transparent square, its speckles turned.
function pop(SPK, shade, n, turn, tone) {
  const S = POP_D + 2 * POP_PAD, r = POP_D / 2, c0 = S / 2;
  const spk = speckles(SPK, { x: c0, y: c0, r }, n, 1, 0, 0, S, S);
  const cs = Math.cos((turn * Math.PI) / 180), sn = Math.sin((turn * Math.PI) / 180);
  // the speckle layer, read turned about the ball's centre (bilinear; 1, no speckle, off the edge)
  const at = (ch, fx, fy) => {
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const g = (X, Y) => (X < 0 || Y < 0 || X >= S || Y >= S ? 1 : spk[ch][Y * S + X]);
    return (1 - ty) * ((1 - tx) * g(ix, iy) + tx * g(ix + 1, iy)) + ty * ((1 - tx) * g(ix, iy + 1) + tx * g(ix + 1, iy + 1));
  };
  const out = Buffer.alloc(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cov = Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - c0, y + 0.5 - c0) + 0.5));
    if (cov <= 0) continue;
    const u = (x + 0.5 - c0) / r, v = (y + 0.5 - c0) / r, rho = Math.min(0.999, Math.hypot(u, v)), k = rho > 0.96 ? 0.96 / rho : 1;
    const dx = x + 0.5 - c0, dy = y + 0.5 - c0, sx = c0 + cs * dx + sn * dy - 0.5, sy = c0 - sn * dx + cs * dy - 0.5;
    const c = shade(u * k, v * k), j = y * S + x, f = tone * (1 - 0.25 * ss(rho, 0.96, 1));
    for (let ch = 0; ch < 3; ch++) out[j * 4 + ch] = toS(c[ch] * at(ch, sx, sy) * f);
    out[j * 4 + 3] = Math.round(cov * 255);
  }
  return sharp(out, { raw: { width: S, height: S, channels: 4 } });
}

async function makePops() {
  const SPK = await speckleStamps();
  const outline = await guideOutline();
  const files = {}, sizes = [];
  for (const f of FLAVOURS) {
    const shade = await guideShade(f, outline);
    files[f] = [];
    for (let v = 0; v < VARIANTS; v++) {
      const buf = await pop(SPK, shade, FLAVOURS.indexOf(f) * 10 + v, SPECKLE_TURN[v], TONE[v])
        .webp({ quality: 82, alphaQuality: 90, effort: 6 }).toBuffer();
      files[f].push(emit(`box-pop-${f}-${v}-${sha(buf)}.webp`, buf));
      sizes.push(buf.length);
      console.log(`pop ${f} ${v}: ${POP_D + 2 * POP_PAD} px, ${kb(buf)}`);
    }
  }
  return { files, bytes: sizes.reduce((a, b) => a + b, 0) };
}

// ---- 2. The boxes.
async function textures() {
  if (existsSync(`${TEX}/Paper001/Paper001_2K-JPG_Color.jpg`)) return;
  mkdirSync(`${TEX}/Paper001`, { recursive: true });
  const res = await fetch(TEX_ZIP.url);
  if (!res.ok) throw new Error(`ambientCG Paper001: ${res.status}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (sha(zip, 64) !== TEX_ZIP.sha256) throw new Error('ambientCG Paper001: the download is not the file these pictures were made with');
  writeFileSync(`${TEX}/Paper001.zip`, zip);
  execFileSync('unzip', ['-oq', `${TEX}/Paper001.zip`, '-d', `${TEX}/Paper001`]);
}

// One Blender picture, cached under a hash of its settings and of the scene script
function blender(cfg) {
  const key = sha(JSON.stringify(cfg) + readFileSync(PLATE_PY, 'utf8') + TEX_ZIP.sha256, 16);
  const out = resolve(`${WORK}/${key}.png`), json = out.replace(/\.png$/, '.json');
  if (process.env.RERENDER || !existsSync(out) || !existsSync(json)) {
    execFileSync(BLENDER, ['--background', '--factory-startup', '--python', PLATE_PY, '--', JSON.stringify({ ...cfg, out, tex: TEX })], {
      stdio: ['ignore', 'ignore', 'inherit'],
    });
  }
  return { file: out, meta: JSON.parse(readFileSync(json, 'utf8')) };
}

// 16-bit RGBA as linear RGB, luminance and alpha
async function linear16(file) {
  const { data, info } = await sharp(file).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const px = new Uint16Array(data.buffer, data.byteOffset, data.length / 2), N = info.width * info.height;
  const toL = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const C = [0, 1, 2].map(() => new Float32Array(N)), Y = new Float32Array(N), A = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    for (let c = 0; c < 3; c++) C[c][i] = toL(px[i * 4 + c] / 65535);
    Y[i] = 0.2126 * C[0][i] + 0.7152 * C[1][i] + 0.0722 * C[2][i];
    A[i] = px[i * 4 + 3] / 65535;
  }
  return { C, Y, A, W: info.width, H: info.height };
}

async function makeBox(n) {
  const [cols, rows] = SIZES[n], t0 = Date.now();
  const base = { cols, rows, width: WIDTH[n] };
  const probe = (pass, half) => blender({ ...base, pass, probe: PROBE[n], half, samples: 128 });
  const plate = blender({ ...base, pass: 'plate', samples: 64 });
  const shadowR = probe('shadow', SHADOW_HALF), holdR = probe('holdout', RIM_HALF), contR = probe('contact', RIM_HALF), aloneR = probe('alone', RIM_HALF);
  const meta = plate.meta;

  // the box picture: the table shadow is cut off where the picture ends, so its alpha fades out over the outer 5%
  const { data: raw, info: ri } = await sharp(plate.file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const fade = 0.05 * ri.width;
  for (let y = 0; y < ri.height; y++) for (let x = 0; x < ri.width; x++) {
    const d = Math.min(x, y, ri.width - 1 - x, ri.height - 1 - y);
    if (d < fade) raw[(y * ri.width + x) * 4 + 3] = Math.round(raw[(y * ri.width + x) * 4 + 3] * ss(d, 0, fade));
  }
  const plateBuf = await sharp(raw, { raw: { width: ri.width, height: ri.height, channels: 4 } }).webp({ quality: 80, alphaQuality: 80, effort: 6 }).toBuffer();

  const E = await linear16(plate.file);
  const [bx, by] = meta.balls[PROBE[n]], cx = Math.round(bx), cy = Math.round(by), R = meta.ballR;

  // the shadow: probe over empty, around the probe ball, as black with alpha (in sRGB: what darkens by that ratio in linear)
  const P = await linear16(shadowR.file);
  const S = Math.round(SHADOW_HALF * R), side = 2 * S, alpha = new Float32Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const X = cx - S + x, Y = cy - S + y;
    if (X < 0 || Y < 0 || X >= E.W || Y >= E.H) continue;
    const i = Y * E.W + X;
    let ratio = 1;
    if (E.A[i] > 0.99 && P.A[i] > 0.99 && E.Y[i] > 0.004) ratio = Math.min(1, P.Y[i] / E.Y[i]);
    // only the probe's own shadow: faded out well before the neighbouring holes (whose dark wells are mostly render noise here)
    const far = 1 - ss(Math.hypot(X + 0.5 - bx, Y + 0.5 - by) / R, 1.7, 2.3);
    alpha[y * side + x] = (1 - ratio ** (1 / 2.2)) * far;
  }
  const a8 = Buffer.alloc(side * side * 2);
  for (let i = 0; i < side * side; i++) a8[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0, alpha[i])));
  const shadowBuf = await sharp(a8, { raw: { width: side, height: side, channels: 2 } }).blur(0.8).resize(side / 2, side / 2)
    .webp({ quality: 85, alphaQuality: 85, effort: 6 }).toBuffer();

  // the rim: the holdout render around the ball (the insert and its lip, with the pop's shadow on them), opaque out to just past
  // the biggest pop's edge and fading after; inside, where the ball shows, black with the contact shadow's alpha: the white ball
  // in the box over the same ball alone, divided by its value in the middle of the ball (so only the darkening near the lip is
  // kept, not a shift in the whole pop's brightness)
  const Hd = await linear16(holdR.file), Ct = await linear16(contR.file), Al = await linear16(aloneR.file);
  const Q = Math.round(RIM_HALF * R), rs = 2 * Q, rim = Buffer.alloc(rs * rs * 4);
  const mid = [];
  for (let y = -Q; y < Q; y++) for (let x = -Q; x < Q; x++) {
    if (Math.hypot(x + 0.5 + cx - bx, y + 0.5 + cy - by) > 0.5 * R) continue;
    const i = (cy + y) * E.W + cx + x;
    if (Al.Y[i] > 1e-4) mid.push(Ct.Y[i] / Al.Y[i]);
  }
  const m0 = quantile(mid, 0.5);
  for (let y = 0; y < rs; y++) for (let x = 0; x < rs; x++) {
    const X = cx - Q + x, Y = cy - Q + y, i = Y * E.W + X, o = (y * rs + x) * 4;
    const d = Math.hypot(X + 0.5 - bx, Y + 0.5 - by) / R;
    const keep = 1 - ss(d, 1.05, 1.17);                 // where the rim image covers the picture
    const aH = Hd.A[i] * keep;
    const q = Al.Y[i] > 1e-4 && Al.A[i] > 0.5 ? Math.min(1, Ct.Y[i] / Al.Y[i] / m0) : 1;
    const aC = (1 - q ** (1 / 2.2)) * (1 - Hd.A[i]);  // the contact shadow, where the ball shows
    const a = aH + (1 - aH) * aC;
    for (let c = 0; c < 3; c++) rim[o + c] = a > 0 ? toS((Hd.C[c][i] * aH) / a) : 0;
    rim[o + 3] = Math.round(255 * Math.min(1, a));
  }
  const rimBuf = await sharp(rim, { raw: { width: rs, height: rs, channels: 4 } }).webp({ quality: 85, alphaQuality: 95, effort: 6 }).toBuffer();

  const r1 = (v) => Math.round(v * 10) / 10;
  const art = {
    width: meta.width, height: meta.height, box: meta.box.map(r1), ballR: r1(R), holeR: r1(meta.holeR),
    balls: meta.balls.map(([x, y]) => [r1(x), r1(y)]), shadowSide: side, rimSide: rs,
    plate: emit(`box-${n}-${sha(plateBuf)}.webp`, plateBuf),
    shadow: emit(`box-${n}-shadow-${sha(shadowBuf)}.webp`, shadowBuf),
    rim: emit(`box-${n}-rim-${sha(rimBuf)}.webp`, rimBuf),
  };
  const [x0, y0, x1, y1] = art.box;
  console.log(`box of ${n}: picture ${art.width}x${art.height} ${kb(plateBuf)}, box ratio ${((x1 - x0) / (y1 - y0)).toFixed(3)}, ` +
    `shadow ${side / 2}px ${kb(shadowBuf)}, rim ${rs}px ${kb(rimBuf)}, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { art, bytes: plateBuf.length + shadowBuf.length + rimBuf.length };
}

// ---- 3. Per-slot size, +-2%: a fixed table (server and client agree), drawn once from a seeded random
function slotScales(n) {
  const rand = rng(4242 + n);
  return Array.from({ length: n }, () => Math.round((0.98 + 0.04 * rand()) * 1000) / 1000);
}

// ---- run
mkdirSync(WORK, { recursive: true });
await textures();
for (const f of readdirSync(OUT)) if (/^box-.*\.webp$/.test(f)) rmSync(`${OUT}/${f}`);
const pops = await makePops();
const boxes = {};
for (const n of Object.keys(SIZES).map(Number)) {
  const { art, bytes } = await makeBox(n);
  boxes[n] = art;
  console.log(`  worst case on screen (box, shadow, rim and all 18 pops): ${((bytes + pops.bytes) / 1024).toFixed(0)} KB`);
}
const data = {
  boxes,
  pops: pops.files,
  popSide: POP_D + 2 * POP_PAD,
  popBall: POP_D,
  slotScale: Object.fromEntries(Object.keys(SIZES).map((n) => [n, slotScales(Number(n))])),
};
writeFileSync(
  LIB,
  `/* Written by scripts/box-pops.mjs: run it again rather than editing this. The pictures of "Create your box" and where things are
   in them. /img is cached for a year, so every file name carries a hash of the file.

   Laying out a box, all in percentages so it scales smoothly:
   - a wrapper the size of the box itself, ratio (x1 - x0) / (y1 - y0) of \`box\`;
   - the box picture hung over it: left -x0 / (x1 - x0), top -y0 / (y1 - y0), width width / (x1 - x0), height height / (y1 - y0);
     the box's soft shadow on the table hangs outside the wrapper (its section needs overflow-x: clip);
   - for each filled slot, in this order, each centred on its slot centre in \`balls\` (px of the picture): the shadow image
     (shadowSide wide), the pop image (2 * ballR * popSide / popBall wide, with CSS \`scale\` from slotScale, never \`transform\`),
     then the rim image (rimSide wide), which lays the hole's lip over the pop's edge. Empty slots get none of them. */
import { flavourIds, type FlavourId } from '@/dictionaries';

export type BoxSize = 6 | 12 | 24;

export interface BoxArt {
  /** The box picture's size, px */
  width: number;
  height: number;
  /** The box itself inside the picture (x0, y0, x1, y1), px; the rest is room for its shadow on the table */
  box: readonly [number, number, number, number];
  /** A pop's radius and its hole's radius (the lip overlaps the pop by the difference), px of the picture */
  ballR: number;
  holeR: number;
  /** Slot centres, px of the picture, row by row from the top left */
  balls: readonly (readonly [number, number])[];
  /** The shadow and rim images' sides, px of the picture (the shadow file is half that, being soft) */
  shadowSide: number;
  rimSide: number;
  /** The files */
  plate: string;
  shadow: string;
  rim: string;
}

const data = /* data */ ${JSON.stringify(data)} /* end data */;

/** The three boxes' pictures */
export const boxArt = data.boxes as unknown as Record<BoxSize, BoxArt>;
/** Each flavour's pop, in three speckle variants */
export const popSrc = data.pops as unknown as Record<FlavourId, readonly [string, string, string]>;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop size (about +-2%), by slot index: apply with CSS \`scale\` */
export const slotScale = data.slotScale as unknown as Record<BoxSize, readonly number[]>;
/** Which speckle variant a slot's pop uses: stable, and neighbouring pops of one flavour differ */
export const popVariant = (slot: number, flavour: FlavourId): 0 | 1 | 2 =>
  ((slot + flavourIds.indexOf(flavour)) % 3) as 0 | 1 | 2;
`,
);
console.log(`wrote ${written.length} files to ${OUT} and ${LIB}`);
