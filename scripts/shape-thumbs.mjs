// Makes the pictures of the three pop shapes (#58 slice 2; the look is #51's, variant A round 3, polished): each shape in each
// flavour's coating, front-on, stick down, all drawn to one scale, for the box builder's menu.
//
//   node scripts/shape-thumbs.mjs        writes public/img/shape-* and lib/shape-art.ts
//   OUT=/some/folder ONLY=disc PNG_TO=/some/folder node scripts/shape-thumbs.mjs
//                                        for trying things: just those shapes, into that folder, and lossless PNGs to look at
//                                        (neither lib/shape-art.ts nor any removal)
//
// What it writes (public/img; every name carries a hash of the file, since /img is cached for a year):
//   shape-<shape>-<flavour>-<hash>.webp   cakepop | disc | cakesicle, in every flavour: the shape on a transparent ground, its
//                                         stick straight down and centred, PX_PER_CM pixels to the centimetre (36, so a cake
//                                         pop's head shown 40 px wide is still sharp on a 3x phone), PAD cm clear all round.
// and lib/shape-art.ts: per shape the picture's size and where its head and stick are in it, in cm, so the page can line all
// three up on one baseline at one scale; per shape and flavour the file. The neutral set (Fill and mix's chips, which show a
// shape and not a flavour) is the vanilla pictures. A re-run makes the same files (every random is seeded); the old files of
// this script are removed at the end, after everything is written.
//
// The shapes, in cm (the owner's sizes, near enough): the cake pop a ball about 3.8 cm across on a white paper stick; the disc a
// flat round 6.5 cm across and 1.4 cm thick, seen front-on, on the same stick; the cakesicle a bar 5 x 8 cm, 2 cm thick, round
// at the top, on a flat pale wooden stick, turned a little so its thickness shows. Each is a signed distance, ray-marched
// (orthographic), so one coating can be laid on any shape.
//
// The coating is the box pops' (scripts/box-pops.mjs), so the shapes match the round pops the site shows: the block marked
// COPIED below is scripts/hero-bouquet.mjs's renderer (as of c539b09, PR #19), as box-pops.mjs copies it. Each flavour's colour
// and light are fitted from its pop in the guide (public/img/pop-flavour-*-cut.webp) as a function of the surface normal, the light turned to
// the upper left as in the box, with the same satin sheen and edge darkening; the speckles are real ones cut out of the guide's
// source photo (design/assets/img/pop-flavour-source-crop.jpg), scattered evenly over the visible surface at the guide's density
// and laid on its tangent plane: only single, compact, brown flecks (cleanStamps), drawn a little larger, each flavour and
// shape with its own layout, and none in a highlight. On top of that, per shape:
//   - the disc is real geometry (a rounded cylinder), shaded from the ball's face-on colour as a flat glossy surface under the
//     same light (discShade): a gentle slope from top left to bottom right, a broad feathered sheen over the upper-left quarter,
//     a narrow glint where the edge turns to the light at 10 to 11 o'clock, and its edge darkening only on the shadow side,
//     softly, keeping the coating's colour; its collar at the stick is shaded as the cake pop's;
//   - the cakesicle's cross-section is one smooth oval, its arch the same oval turned round the top, so it shades as a rounded
//     bar (not a flat face and a bevel), rolled off from a third of the way across to the shaded right edge, its left side held
//     bright, with one soft gloss streak down its left side carried round the arch and a faint one along its right edge, and a
//     little hand-dipped collar at the stick;
//     the flat wooden stick's end is rounded right round, with a soft shade down its right side and a light, feathered contact shadow;
//   - the disc and the cakesicle are brought to their flavour's box pop colour (matchBox): their own lighting made them paler;
//   - the sticks (white paper, pale wood) are lit by the same sun, with the head's soft shadow and a firmer contact shadow where
//     they go in, and cut off cleanly. The cakesicle's wooden stick shows about half the bar's length, as in the owner's photo.
import sharp from 'sharp';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';

const SRC = 'design/assets/img';
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = process.env.OUT || 'public/img';
const LIB = 'lib/shape-art.ts';
// (FLAVOURS=a,b,... overrides it, for a branch where the art runs ahead of the dictionaries)
const FLAVOURS = process.env.FLAVOURS ? process.env.FLAVOURS.split(',')
  : JSON.parse(readFileSync('dictionaries/types.ts', 'utf8').match(/flavourIds = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const MIRROR_BLEND = 0.3;
const LIGHT = { el: 50, az: 125 };
const SHEEN = { k: 0.06, p: 10 };
const SHEEN_K = { brownie: 0.1 }; // per flavour, where it differs (as scripts/box-pops.mjs)
let sheenK = SHEEN.k;              // the flavour being drawn's
const PX_PER_CM = Number(process.env.PX_PER_CM) || 36;
const PAD = 0.15;             // cm clear round every picture (the same for all three, so their bottoms line up as their sticks do)
const SS = 3;                 // samples per pixel each way
const BALL_R = 1.9;           // cm: the round pop (about 3.8 cm across); the speckles' scale and density are set by it
const STICK = 4.6;            // cm of paper stick under the round pop and the disc: about 1.2x the ball's width, ending crisply
const WOOD_STICK = 3.9;       // cm of the cakesicle's wooden stick below the bar: about half the bar's length shows, as in the owner's photo
const WEBP = { quality: 88, alphaQuality: 92, smartSubsample: true, effort: 6 };
// ---------------------------------------------------------------- COPIED from scripts/hero-bouquet.mjs (PR #19), unchanged but
// for two helpers this script does not use (quantile, and speckles(), which stamps a flat ball's)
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
    if (DARK.has(y * info.width + x)) continue;
    px.push({ c: [LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]], f: phi(u, v), w: 1, at: y * info.width + x });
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
  // the palest pop's drizzle and speckles (darker than its fit) are where every pop's are, as they are one photo: left out of the
  // others' fits (as scripts/box-pops.mjs)
  if (id === 'vanilla') for (const p of px) { const r = lum(p.c) / Math.max(lum(coef.map((k) => k.reduce((t, v, j) => t + v * p.f[j], 0))), 1e-4); if (r < 0.9) DARK.add(p.at); }
  console.log(`${id}: lighting fitted over ${Math.round((100 * px.filter((p) => p.w).length) / px.length)}% of the guide pop's coating`);
  return (u, v) => {
    const f = phi(u, v);
    return coef.map((k) => Math.max(0, k.reduce((t, c, j) => t + c * f[j], 0)));
  };
}
// ---------------------------------------------------------------- end of COPIED
// As scripts/box-pops.mjs: the vanilla's dark marks left out of every fit; the brownie takes the cocoa's light, scaled by the two
// guide pops' mean coating colours (its own fit wandered); and each flavour's speckles styled (SPECKLE_STYLE, styleStamp).
const DARK = new Set();
const BORROW = { brownie: 'cocoa' };
async function guideMean(id, { cx, cy, R }) {
  const { data, info } = await sharp(`public/img/pop-flavour-${id}-cut.webp`).flatten({ background: PAGE }).raw().toBuffer({ resolveWithObject: true });
  const m = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const u = (x + 0.5 - cx) / R, v = (y + 0.5 - cy) / R;
    if (Math.hypot(u, v) > 0.8 || DARK.has(y * info.width + x)) continue;
    const i = (y * info.width + x) * 3;
    for (let c = 0; c < 3; c++) m[c] += LUT[data[i + c]];
    n++;
  }
  return m.map((v) => v / n);
}
const SPRINKLES = [[244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [244, 92, 150], [252, 206, 48], [72, 170, 236], [160, 112, 226]];
const SPECKLE_STYLE = {
  funfetti: { grow: 1.35, more: 1.5, sprinkles: true },
  oreo: { grow: 1.45, more: 1.6, crumb: 0.035 },
  cocoa: { grey: 0.7 },
  brownie: { grey: 1 },
};
function styleStamp(st, style, rand) {
  if (!style) return st;
  const N = st.w * st.h, px = new Float32Array(N * 3);
  const tint = style.sprinkles ? SPRINKLES[Math.floor(rand() * SPRINKLES.length)].map((v) => Math.min(1.04, LUT[v] / 0.9)) : null;
  for (let i = 0; i < N; i++) {
    const c = [st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2]], d = 1 - lum(c);
    for (let ch = 0; ch < 3; ch++) {
      if (tint) px[i * 3 + ch] = 1 + (tint[ch] - 1) * ss(d, 0.03, 0.22);
      else if (style.crumb) px[i * 3 + ch] = 1 + (style.crumb - 1) * ss(d, 0.04, 0.2);
      else px[i * 3 + ch] = c[ch] + (1 - d - c[ch]) * style.grey;
    }
  }
  return { w: st.w, h: st.h, px };
}

const sha = (buf, n = 8) => createHash('sha256').update(buf).digest('hex').slice(0, n);
const rad = (d) => (d * Math.PI) / 180;
const clamp01 = (v) => Math.min(1, Math.max(0, v));
// the sun's direction in the picture's frame (x right, y down, z towards the camera), and the half-way vector to the camera
const SUN = [Math.cos(rad(LIGHT.el)) * Math.cos(rad(LIGHT.az)), -Math.cos(rad(LIGHT.el)) * Math.sin(rad(LIGHT.az)), Math.sin(rad(LIGHT.el))];
const HL = (() => { const l = Math.hypot(SUN[0], SUN[1], SUN[2] + 1); return [SUN[0] / l, SUN[1] / l, (SUN[2] + 1) / l]; })();
// Where a guide pop's light comes from, as an angle in the picture (as scripts/box-pops.mjs lightAngle)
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
// a 2D shape in x-y (its distance d2), extruded along z to half-thickness h, its edges rounded by rr
const extrude = (d2, z, h, rr) => {
  const wx = d2 + rr, wy = Math.abs(z) - (h - rr);
  return Math.min(Math.max(wx, wy), 0) + len2(Math.max(wx, 0), Math.max(wy, 0)) - rr;
};
// an ellipsoid (radii a, b, c), near enough a distance for small k
const ellipsoid = (x, y, z, a, b, c) => (len3(x / a, y / b, z / c) - 1) * Math.min(a, b, c);

// The cakesicle's bar: 5 cm wide, 8 cm tall (y -4 to 4), 2 cm thick, round at the top. Its cross-section is one smooth oval
// (a superellipse, exponent p), not a flat face with a bevelled edge (which shaded as a plateau with a bright band round it:
// soap, or a 3D icon); the arch is the same oval turned round the top's centre, so the top meets the sides without a seam
const BAR = { w: 2.5, H: 1.0, mid: -1.5, bot: 4, p: 2.0, round: 0.45 };
const smax = (a, b, k) => -smin(-a, -b, k);
const barHead = (x, y, z) => {
  const { w, mid, bot, p, round } = BAR;
  const r = y < mid ? len2(x, y - mid) : Math.abs(x);     // across the bar: from its middle line, or from the arch's centre
  const H = BAR.H + 0.05 * ss(y, 1.5, bot);               // a touch thicker low down, where a dipped coating pools
  // the oval, as a distance that never overestimates (it is exact through the face and shorter towards the sides)
  const body = (((r / w) ** p + (Math.abs(z) / H) ** p) ** (1 / p) - 1) * Math.min(w, H);
  return smax(body, y - bot, round);                      // the bottom cut off, its corners rounded
};

// the bar's gloss streak: at sp.r from the middle line on the left side (a fifth of the way in), carried round the arch on the
// circle of that radius and fading out past the top, and out towards the bottom
const barStreak = (sp, o) => {
  const { mid } = BAR;
  let r, side;
  if (o[1] >= mid) { r = Math.abs(o[0]); side = o[0] < 0 ? 1 : 0; }
  else {
    r = len2(o[0], o[1] - mid);
    side = 1 - ss((Math.atan2(mid - o[1], -o[0]) * 180) / Math.PI, sp.round[0], sp.round[1]);   // 0 at the left, 90 at the top
  }
  return Math.exp(-((r - sp.r) ** 2) / (2 * sp.w * sp.w)) * side * (1 - ss(o[1], sp.y1 - 2.4, sp.y1));
};

// Each shape: its head (coated), its stick, its stick's material, its turn (yaw about y, then pitch about x, degrees)
const SHAPES = {
  // the cake pop: a ball, the coating's collar where the stick goes in, a white paper stick (as round 3: it matches the site's pops)
  cakepop: {
    yaw: 0, pitch: 0, stick: 'paper',
    head: (x, y, z) => smin(len3(x, y, z) - BALL_R, capsuleY(x, y, z, 1.4, 2.12, 0.27), 0.5),
    stickD: (x, y, z) => rodY(x, y, z, 1.0, BALL_R + STICK, 0.2),
  },
  // the disc: a rounded cylinder, 6.5 cm across and 1.4 cm thick, its edge rounded with a 0.6 cm radius, front-on and perfectly
  // round (a 3/4 view read as an egg or a balloon at 40 px), lit exactly as the cake pop is (see face in main): its rim is just
  // the rounded edge turning away, so it takes the ball's own light and shade, with no painted band
  disc: {
    yaw: 0, pitch: 0, stick: 'paper', matchBox: true, face: { R: 3.25 },
    head: (x, y, z) => smin(extrude(len2(x, y) - 3.25, z, 0.7, 0.6), capsuleY(x, y, z, 2.9, 3.62, 0.26), 0.4),
    stickD: (x, y, z) => rodY(x, y, z, 2.0, 3.25 + STICK, 0.2),
  },
  // the cakesicle: the bar, with a soft collar of coating where the flat wooden stick goes in
  cakesicle: {
    yaw: -24, pitch: -8, stick: 'wood', matchBox: true,
    bar: {
      roll: 0.4, n0: -0.1, left: 0.16, under: 0.18,
      streak: { k: 0.07, r: 1.5, w: 0.36, round: [60, 125], y1: 3.8 },
      back: { k: 0.025, x: 2.3, w: 0.13, y0: -2.8, y1: 3.4 },
    },
    head: (x, y, z) => smin(barHead(x, y, z), ellipsoid(x, y - BAR.bot + 0.04, z, 0.72, 0.2, 0.36), 0.25),
    // the flat wooden stick, 1 cm wide and 0.22 cm thick, its end rounded right round (radius half its width), its edges eased
    stickD: (x, y, z) => {
      const end = BAR.bot + WOOD_STICK - 0.5;
      const d2 = y > end ? len2(x, y - end) - 0.5 : Math.max(Math.abs(x) - 0.5, BAR.bot - 1 - y);
      return extrude(d2, z, 0.11, 0.05);
    },
  },
};

// rotation: object -> view (yaw about y, then pitch about x), and back
function rot(yaw, pitch) {
  const cy = Math.cos(rad(yaw)), sy = Math.sin(rad(yaw)), cp = Math.cos(rad(pitch)), sp = Math.sin(rad(pitch));
  const M = [
    [cy, 0, sy],
    [sp * sy, cp, -sp * cy],
    [-cp * sy, sp, cp * cy],
  ];
  const toObj = (p) => [M[0][0] * p[0] + M[1][0] * p[1] + M[2][0] * p[2], M[0][1] * p[0] + M[1][1] * p[1] + M[2][1] * p[2], M[0][2] * p[0] + M[1][2] * p[1] + M[2][2] * p[2]];
  return { toObj };
}

// ---- Geometry pass: per sample, what is hit (0 nothing, 1 coating, 2 stick), where (view space, cm) and its normal
function geometry(shape) {
  const { toObj } = rot(shape.yaw, shape.pitch);
  const headV = (p) => { const o = toObj(p); return shape.head(o[0], o[1], o[2]); };
  const stickV = (p) => { const o = toObj(p); return shape.stickD(o[0], o[1], o[2]); };
  const sdf = (p) => Math.min(headV(p), stickV(p));
  // a ray straight into the picture at (x, y): what it hits first (0, 1 head, 2 stick), and where. A ray that skims a surface
  // creeps along it in small steps, so it gets plenty of them (the prototype's 160 ran out along the cakesicle's top, and the
  // misses bit a notch out of its arch)
  const march = (x, y) => {
    let z = 8;
    for (let it = 0; it < 4000; it++) {
      const d = sdf([x, y, z]);
      if (d < 2e-4) return { kind: headV([x, y, z]) <= stickV([x, y, z]) + 1e-4 ? 1 : 2, z };
      z -= Math.max(d * 0.8, 1e-4);
      if (z < -8) break;
    }
    return { kind: 0, z };
  };
  // where the head and the stick are, in view space: a coarse grid, then each edge found to 0.002 cm by halving
  const anyIn = (kinds, test) => { for (let x = -5; x <= 5; x += 0.01) { const k = march(x, test).kind; if (kinds.includes(k)) return true; } return false; };
  const colIn = (kinds, test) => { for (let y = -6; y <= 11; y += 0.01) { const k = march(test, y).kind; if (kinds.includes(k)) return true; } return false; };
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, end = -1e9;
  for (let y = -6; y <= 11; y += 0.05) for (let x = -5; x <= 5; x += 0.05) {
    const k = march(x, y).kind;
    if (k === 1) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (k) end = Math.max(end, y);
  }
  const edge = (has, inside, outside) => { for (let i = 0; i < 12; i++) { const m = (inside + outside) / 2; if (has(m)) inside = m; else outside = m; } return inside; };
  const top = edge((t) => anyIn([1], t), y0, y0 - 0.05), bottom = edge((t) => anyIn([1], t), y1, y1 + 0.05);
  const left = edge((t) => colIn([1], t), x0, x0 - 0.05), right = edge((t) => colIn([1], t), x1, x1 + 0.05);
  const stickEnd = edge((t) => anyIn([1, 2], t), end, end + 0.05);
  // the frame: the stick's axis (x = 0) in the middle, PAD clear all round, the stick's end PAD above the bottom edge
  const half = Math.max(-left, right) + PAD;
  const W = 2 * Math.ceil(half * PX_PER_CM), H = Math.ceil((stickEnd + PAD - (top - PAD)) * PX_PER_CM);
  const X0 = -W / 2 / PX_PER_CM, Y0 = stickEnd + PAD - H / PX_PER_CM;
  const N = W * H * SS * SS;
  const kind = new Uint8Array(N), P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), shadow = new Float32Array(N).fill(1), ao = new Float32Array(N).fill(1);
  const e = 1e-3;
  for (let py = 0; py < H * SS; py++) for (let px = 0; px < W * SS; px++) {
    const i = py * W * SS + px;
    const x = X0 + (px + 0.5) / (SS * PX_PER_CM), y = Y0 + (py + 0.5) / (SS * PX_PER_CM);
    const hit = march(x, y);
    if (!hit.kind) continue;
    const { z } = hit, p = [x, y, z];
    const f = hit.kind === 1 ? headV : stickV;
    let nx = f([x + e, y, z]) - f([x - e, y, z]), ny = f([x, y + e, z]) - f([x, y - e, z]), nz = f([x, y, z + e]) - f([x, y, z - e]);
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    kind[i] = hit.kind;
    P.set(p, i * 3);
    Nn.set([nx, ny, nz], i * 3);
    if (hit.kind === 2) {
      // the head's soft shadow on the stick, towards the sun; and a firmer contact shadow where the stick goes into the coating
      let s = 1, t = 0.03;
      for (let it = 0; it < 80 && t < 12; it++) {
        const h = headV([x + SUN[0] * t + nx * 0.01, y + SUN[1] * t + ny * 0.01, z + SUN[2] * t + nz * 0.01]);
        if (h < 1e-4) { s = 0; break; }
        s = Math.min(s, (10 * h) / t);
        t += Math.max(h, 0.02);
      }
      shadow[i] = 0.25 + 0.75 * clamp01(s);
      ao[i] = shape.stick === 'wood' ? 0.58 + 0.42 * ss(headV(p), 0.0, 0.9) : 0.4 + 0.6 * ss(headV(p), 0.0, 0.8);
    }
  }
  // in cm from the picture's top left corner
  const r3 = (v) => Math.round(v * 1000) / 1000;
  const metrics = {
    width: W, height: H,
    widthCm: r3(W / PX_PER_CM), heightCm: r3(H / PX_PER_CM),
    headTop: r3(top - Y0), headBottom: r3(bottom - Y0), headLeft: r3(left - X0), headRight: r3(right - X0),
    stickEnd: r3(stickEnd - Y0), axisX: r3(-X0),
  };
  return { W, H, kind, P, Nn, shadow, ao, metrics };
}

// ---- The speckle stamps, tidied: a stamp made of more than one blob (they read as squiggles, a "Z" or an "8"), one too big or
// too long, or one orange rather than brown (Vanilla's should be dark brown, as the vanilla seeds are) is left out
function cleanStamps(SPK) {
  const kept = SPK.stamps.filter((st) => {
    const { w, h, px } = st, N = w * h, dark = new Float32Array(N);
    for (let i = 0; i < N; i++) dark[i] = 1 - lum([px[i * 3], px[i * 3 + 1], px[i * 3 + 2]]);
    // blobs: 4-connected parts of what is clearly darker (more than 12%), counting those of 3 px or more
    const seen = new Uint8Array(N);
    let blobs = 0, area = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0, dr = 0, db = 0;
    for (let i0 = 0; i0 < N; i0++) {
      if (seen[i0] || dark[i0] < 0.12) continue;
      const q = [i0];
      seen[i0] = 1;
      for (let k = 0; k < q.length; k++) {
        const i = q[k], x = i % w, y = (i / w) | 0;
        for (const [X, Y] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
          const j = Y * w + X;
          if (X < 0 || Y < 0 || X >= w || Y >= h || seen[j] || dark[j] < 0.12) continue;
          seen[j] = 1;
          q.push(j);
        }
      }
      if (q.length >= 3) blobs++;
      for (const i of q) {
        const x = i % w, y = (i / w) | 0, d = dark[i];
        area++; sx += x; sy += y; sxx += x * x; syy += y * y; sxy += x * y;
        dr += d * (1 - px[i * 3]); db += d * (1 - px[i * 3 + 2]);
      }
    }
    if (!area) return false;
    const mx = sx / area, my = sy / area, cxx = sxx / area - mx * mx, cyy = syy / area - my * my, cxy = sxy / area - mx * my;
    const tr = (cxx + cyy) / 2, det = Math.sqrt(Math.max(0, tr * tr - (cxx * cyy - cxy * cxy)));
    const long = Math.sqrt((tr + det) / Math.max(1e-6, tr - det));    // the long axis over the short
    st.stats = { blobs, area, long: Number(long.toFixed(2)), redOverBlue: Number((dr / Math.max(1e-6, db)).toFixed(2)) };
    return blobs === 1 && area <= STAMP.area && long <= STAMP.long && dr / db >= STAMP.redOverBlue;
  });
  if (process.env.DEBUG) for (const st of SPK.stamps) console.log('stamp', JSON.stringify(st.stats), kept.includes(st) ? 'kept' : 'dropped');
  console.log(`speckles: ${kept.length} of ${SPK.stamps.length} stamps kept (one blob, at most ${STAMP.area} px, ${STAMP.long}:1, brown)`);
  return { ...SPK, stamps: kept };
}
const STAMP = { area: 420, long: 2.6, redOverBlue: 0.55, grow: 1.35 };

const SPECKLE_DENSITY = 1.6;
// ---- Speckles over the visible coating: evenly per area of surface (screen points accepted by nz), each laid on its own
// tangent plane, turned and flipped at random; a grid in view x-y to find them
function scatter(SPK, g, seed, keep, style) {
  const rand = rng(seed);
  // the source's density, raised for the clusters and large flecks left out, so they cover about what the box pops' do at this
  // scale (1.1 to 1.3% of the surface, measured at 36 px per cm)
  const perCm2 = (SPECKLE_DENSITY * SPK.density * (style?.more ?? 1)) / (BALL_R * BALL_R);
  const scale = (STAMP.grow * (style?.grow ?? 1) * BALL_R) / SPK.R;   // cm per source pixel: the single flecks drawn a little larger, as the
  // clusters left out were the ones that showed
  const heads = [];
  const n = g.W * g.H * SS * SS;
  for (let i = 0; i < n; i++) if (g.kind[i] === 1) heads.push(i);
  const sampleArea = 1 / (SS * PX_PER_CM) ** 2; // cm^2 of screen per sample
  const NZMIN = 0.08;
  const candidates = Math.round((heads.length * sampleArea * perCm2) / NZMIN);
  const list = [];
  for (let k = 0; k < candidates; k++) {
    const i = heads[Math.floor(rand() * heads.length)];
    const nz = g.Nn[i * 3 + 2], acc = rand(), st = styleStamp(SPK.stamps[Math.floor(rand() * SPK.stamps.length)], style, rand), ang = rand() * 2 * Math.PI, flip = rand() < 0.5;
    const clear = rand();
    if (nz < NZMIN || acc > NZMIN / nz) continue;
    const p = [g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], nn = [g.Nn[i * 3], g.Nn[i * 3 + 1], g.Nn[i * 3 + 2]];
    if (clear > keep(p, nn)) continue;   // no speckles in a highlight (two by the ball's read as a pair of eyes)
    // a tangent basis: any vector not along the normal, made perpendicular, then turned by ang
    let a = Math.abs(nn[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
    const d = a[0] * nn[0] + a[1] * nn[1] + a[2] * nn[2];
    a = [a[0] - d * nn[0], a[1] - d * nn[1], a[2] - d * nn[2]];
    const al = Math.hypot(...a);
    a = a.map((v) => v / al);
    const b = [nn[1] * a[2] - nn[2] * a[1], nn[2] * a[0] - nn[0] * a[2], nn[0] * a[1] - nn[1] * a[0]];
    const c = Math.cos(ang), s = Math.sin(ang);
    const e1 = a.map((v, j) => c * v + s * b[j]), e2 = a.map((v, j) => -s * v + c * b[j]);
    list.push({ p, n: nn, e1, e2, st, flip, ext: (Math.max(st.w, st.h) / 2 + 1) * scale });
  }
  const cell = 0.25, grid = new Map();
  for (const sp of list) {
    const key = `${Math.floor(sp.p[0] / cell)},${Math.floor(sp.p[1] / cell)}`;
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
      let sx = (rx * sp.e1[0] + ry * sp.e1[1] + rz * sp.e1[2]) / sk.scale;
      const sy = (rx * sp.e2[0] + ry * sp.e2[1] + rz * sp.e2[2]) / sk.scale;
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

// ---- The coating's colour for a normal, as scripts/box-pops.mjs works it out for its ball: { c, spec } per channel
function coating(shade, guide, turnLight, nx, ny, nz) {
  const cl = Math.cos(turnLight), sl = Math.sin(turnLight);
  const rho = Math.min(0.999, Math.hypot(nx, ny)), k = rho > 0.96 ? 0.96 / rho : 1;
  const gu = nx * k * cl - ny * k * sl, gv = nx * k * sl + ny * k * cl;
  const ax = Math.cos(guide), ay = Math.sin(guide), dot = gu * ax + gv * ay, mu = 2 * dot * ax - gu, mv = 2 * dot * ay - gv;
  const t = ss(gv - mv, -MIRROR_BLEND, MIRROR_BLEND), c0 = shade(gu, gv), c1 = shade(mu, mv);
  const spec = sheenK * Math.max(0, nx * HL[0] + ny * HL[1] + Math.max(0, nz) * HL[2]) ** SHEEN.p;
  const f = (1 - 0.25 * ss(rho, 0.96, 1)) * (1 - 0.14 * ss(rho, 0.5, 1));
  return [0, 1, 2].map((ch) => ({ c: (c0[ch] + (c1[ch] - c0[ch]) * t) * f, spec }));
}

// ---- The disc under the ball's light. The fit gives a surface its colour by its normal, so on a ball the softbox's reflection
// and the fall of the light come with the curve; a flat face has one normal and would come out one flat colour (a biscuit). So
// the disc is shaded as a flat glossy surface under the same light, from the ball's face-on colour:
//   - the value slopes gently from the top left to the bottom right (DISC.slope either way of the middle);
//   - the softbox shows as one broad feathered sheen over the face's upper-left quarter, white like the ball's highlight;
//   - its rounded edge darkens only on the shadow side (none at all on the upper-left half, which is as bright as the face),
//     over the outer DISC.edge of the radius and gently, keeping the coating's colour (its chroma held, a touch warmer), so it
//     reads as the edge of a coated disc and not as a lid or a bezel; and where the edge turns to the light at 10 to 11 o'clock
//     it catches a narrow glint, as the ball's rim does.
const DISC = { slope: 0.08, edge: 0.11, dark: 0.3, sheen: { x: -0.36, y: -0.42, r: 0.42, k: 0.12 }, glint: { at: -135, spread: 22, k: 0.26 } };
const SUN2 = (() => { const l = Math.hypot(SUN[0], SUN[1]); return [SUN[0] / l, SUN[1] / l]; })();
const discSheen = (R, p) => {
  const { x, y, r } = DISC.sheen, d = Math.hypot(p[0] / R - x, p[1] / R - y) / r;
  return Math.exp(-0.5 * d * d * 2.2);
};
const discGlint = (R, p) => {
  const rs = Math.hypot(p[0], p[1]) / R, az = (Math.atan2(p[1], p[0]) * 180) / Math.PI;
  const da = ((az - DISC.glint.at + 540) % 360) - 180;
  return Math.exp(-(da * da) / (2 * DISC.glint.spread ** 2)) * Math.exp(-((rs - (1 - 0.45 * DISC.edge)) ** 2) / (2 * (0.3 * DISC.edge) ** 2));
};
function discShade(R, p, n, face, speck) {
  const rs = Math.hypot(p[0], p[1]), dx = p[0] / (rs || 1), dy = p[1] / (rs || 1);
  const along = -(p[0] * SUN2[0] + p[1] * SUN2[1]) / R;            // -1 at the top left (towards the sun) .. 1 at the bottom right
  const away = ss(-(dx * SUN2[0] + dy * SUN2[1]), -0.05, 0.75);   // 0 on the upper-left half of the edge, 1 at the bottom right
  const d = DISC.dark * ss(rs / R, 1 - DISC.edge, 1) * away;
  let c = face.map((v) => v * (1 - DISC.slope * along) * (1 - d));
  // the shade keeps its colour: chroma held up and a touch warmer, never greyed (Lemon olive, Strawberry dull, Vanilla khaki)
  // (the warmth scaled by how coloured the coating is: on a near-white one it went pink)
  const Y = lum(c), t = d / DISC.dark, warm = t * Math.min(1, (3 * (Math.max(...face) - Math.min(...face))) / Math.max(...face)) ** 2;
  c = c.map((v, ch) => Math.max(0, Y + (v - Y) * (1 + 0.25 * t)) * (1 + [0.06, -0.16, -0.06][ch] * warm));
  // the coating's own satin sheen by the normal (as on the ball), the softbox's sheen, the glint
  const spec = sheenK * Math.max(0, n[0] * HL[0] + n[1] * HL[1] + n[2] * HL[2]) ** SHEEN.p;
  const add = spec + DISC.sheen.k * discSheen(R, p) + DISC.glint.k * discGlint(R, p);
  return c.map((v, ch) => v * speck[ch] + add);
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

// ---- Under the edge: a transparent pixel keeps the colour of the nearest drawn one, so the encoder's colour (lossy, chroma at
// half size) never pulls a dark or light fringe into the edge from the empty ground round it; then `exact` keeps it
function bleed(out, W, H) {
  let front = [];
  const done = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) if (out[i * 4 + 3]) { done[i] = 1; front.push(i); }
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % W, y = (i / W) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= W || Y >= H || done[Y * W + X]) continue;
        const j = Y * W + X;
        done[j] = 1;
        out[j * 4] = out[i * 4]; out[j * 4 + 1] = out[i * 4 + 1]; out[j * 4 + 2] = out[i * 4 + 2];
        next.push(j);
      }
    }
    front = next;
  }
}

// ---- The disc and the cakesicle in the box pops' colours. Their flat and oval faces, lit and glossed their own way, came out
// lighter and paler than the round pops (Raspberry by 10 points of saturation). So each is brought to its flavour's box pop:
// the head's mean colour (its opaque pixels, as sRGB) to the box pop's mean, a shade lighter (MATCH_LIFT), by a gain per
// channel on the coating only (the stick is left alone), in a few passes as the stick's pixels in the head's box and the
// clipping make it not quite linear.
const MATCH_LIFT = 1.02;
// Funfetti's sprinkles and oreo's crumbs are dark or coloured and cover a lot of the coating, and they are not as dense on the
// disc and the bar (none in a highlight) as on the box pop: their means would darken the coating. There the median, per channel,
// is matched instead (the coating's own colour).
const byMedian = (f) => Boolean(SPECKLE_STYLE[f]?.sprinkles || SPECKLE_STYLE[f]?.crumb);
const median = (a) => Float64Array.from(a).sort()[a.length >> 1];
async function boxPopMean(f) {
  const file = readdirSync('public/img').find((n) => n.startsWith(`box-pop-${f}-0-`));
  const { data } = await sharp(`public/img/${file}`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const s = [0, 0, 0], all = [[], [], []];
  let n = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 250) { for (let c = 0; c < 3; c++) { s[c] += data[i + c]; all[c].push(data[i + c]); } n++; }
  return byMedian(f) ? all.map(median) : s.map((v) => v / n);
}
function matchBox(out, coat, g, box, label, useMedian) {
  const m = g.metrics, P = PX_PER_CM;
  const [t, b, l, r] = [m.headTop, m.headBottom, m.headLeft, m.headRight].map((v) => Math.round(v * P));
  const orig = Buffer.from(out), gain = [1, 1, 1], target = box.map((v) => Math.min(255, v * MATCH_LIFT));
  const apply = () => {
    for (let i = 0; i < g.W * g.H; i++) if (coat[i]) for (let ch = 0; ch < 3; ch++) {
      const v = orig[i * 4 + ch];
      out[i * 4 + ch] = Math.min(255, Math.round(v + (v * gain[ch] - v) * coat[i]));
    }
  };
  const mean = () => {
    const s = [0, 0, 0], all = [[], [], []];
    let n = 0;
    for (let y = t; y < b; y++) for (let x = l; x < r; x++) {
      const j = (y * g.W + x) * 4;
      if (out[j + 3] > 250) { for (let c = 0; c < 3; c++) { s[c] += out[j + c]; all[c].push(out[j + c]); } n++; }
    }
    return useMedian ? all.map(median) : s.map((v) => v / n);
  };
  const first = mean();
  for (let it = 0; it < 5; it++) {
    const now = mean();
    for (let ch = 0; ch < 3; ch++) gain[ch] *= target[ch] / now[ch];
    apply();
  }
  if (process.env.DEBUG) console.log(`  ${label}: head ${first.map(Math.round)} -> ${mean().map(Math.round)} (box ${box.map(Math.round)}), gain ${gain.map((v) => v.toFixed(3))}`);
}

const HI = [0, 0, 1];
// a seed from a name, so a re-run makes the same picture and each flavour's differs
const seedOf = (str) => [...str].reduce((h, ch) => Math.imul(h ^ ch.charCodeAt(0), 16777619), 2166136261) | 0;
async function main() {
  const SPK = cleanStamps(await speckleStamps());
  const outline = await guideOutline();
  const shades = {};
  for (const f of ['vanilla', ...FLAVOURS.filter((f) => f !== 'vanilla' && !BORROW[f])]) shades[f] = await guideShade(f, outline);
  for (const f of FLAVOURS.filter((f) => BORROW[f])) {
    const [a, b] = [await guideMean(f, outline), await guideMean(BORROW[f], outline)], k = a.map((v, c) => v / b[c]), from = shades[BORROW[f]];
    shades[f] = (u, v) => from(u, v).map((c, ch) => c * k[ch]);
  }
  const angles = FLAVOURS.map((f) => lightAngle(shades[f]));
  const guide = Math.atan2(angles.reduce((t, a) => t + Math.sin(a), 0), angles.reduce((t, a) => t + Math.cos(a), 0));
  const turnLight = guide - Math.atan2(SUN[1], SUN[0]);
  // where the ball's highlight is: the normal the fitted light (and sheen) is brightest at, over all six flavours
  let best = -1;
  for (let v = -0.9; v <= 0.9; v += 0.02) for (let u = -0.9; u <= 0.9; u += 0.02) {
    const nz2 = 1 - u * u - v * v;
    if (nz2 < 0.05) continue;
    const nz = Math.sqrt(nz2);
    const L = FLAVOURS.reduce((t, f) => t + lum(coating(shades[f], guide, turnLight, u, v, nz).map((c) => c.c + c.spec)), 0);
    if (L > best) { best = L; HI[0] = u; HI[1] = v; HI[2] = nz; }
  }
  console.log(`the ball's highlight is at the normal ${HI.map((v) => v.toFixed(2))}`);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
  const boxMeans = {};
  for (const f of FLAVOURS) boxMeans[f] = await boxPopMean(f);
  const before = readdirSync(OUT).filter((f) => /^shape-(cakepop|disc|cakesicle)-[a-z]+-[0-9a-f]{8}\.webp$/.test(f));
  const written = new Set();
  const metrics = {}, files = {};
  for (const [name, shape] of Object.entries(SHAPES)) {
    if (only && !only.includes(name)) continue;
    const t0 = Date.now();
    const g = geometry(shape);
    const { toObj } = rot(shape.yaw, shape.pitch);
    console.log(`${name}: ${g.W}x${g.H} px, ${Date.now() - t0} ms`, g.metrics);
    metrics[name] = g.metrics;
    files[name] = {};
    const speck = [0, 0, 0];
    for (const f of FLAVOURS) {
      sheenK = SHEEN_K[f] ?? SHEEN.k;
      // each flavour its own speckles (six in a row don't repeat), none in a highlight: the ball's, the disc's sheen and glint,
      // the bar's streak
      const keep = (p, n) => {
        let hi = ss(n[0] * HI[0] + n[1] * HI[1] + n[2] * HI[2], 0.9, 0.97);
        if (shape.face) hi = Math.max(discSheen(shape.face.R, p) * 1.4, discGlint(shape.face.R, p) * 2);
        if (shape.bar) hi = Math.max(hi, barStreak(shape.bar.streak, toObj(p)) * 1.4);
        return 1 - clamp01(hi);
      };
      const sk = scatter(SPK, g, seedOf(`${name}-${f}`), keep, SPECKLE_STYLE[f]);
      const face = coating(shades[f], guide, turnLight, 0, 0, 1).map((v) => v.c);
      const out = Buffer.alloc(g.W * g.H * 4), coat = new Float32Array(g.W * g.H);
      for (let y = 0; y < g.H; y++) for (let x = 0; x < g.W; x++) {
        let r = 0, gg = 0, b = 0, hits = 0, coated = 0;
        for (let sy = 0; sy < SS; sy++) for (let sx = 0; sx < SS; sx++) {
          const i = (y * SS + sy) * g.W * SS + x * SS + sx;
          const kd = g.kind[i];
          if (!kd) continue;
          const p = [g.P[i * 3], g.P[i * 3 + 1], g.P[i * 3 + 2]], n = [g.Nn[i * 3], g.Nn[i * 3 + 1], g.Nn[i * 3 + 2]];
          let c;
          if (kd === 1) {
            coated++;
            speckleAt(sk, p, speck);
            c = coating(shades[f], guide, turnLight, n[0], n[1], n[2]).map((v, ch) => v.c * speck[ch] + v.spec);
            if (shape.face) {
              // the disc itself; the collar at the stick, below its edge, stays as the cake pop's collar is, shaded by the fit
              const w = 1 - ss(Math.hypot(p[0], p[1]) / shape.face.R, 1.0, 1.08), d = discShade(shape.face.R, p, n, face, speck);
              c = c.map((v, ch) => v + (d[ch] - v) * w);
            }
            {
              if (shape.bar) {
                // The bar's light: the fit is a ball's, and the sun nearly frontal, so across the oval's flatter middle it barely
                // changes (it read as a flat face with a bevel). So it is rolled off across the bar by the normal's turn in the
                // bar's own frame, from a third of the way across (n0) down to the right edge, and the left side, which the fit
                // darkens as it turns away, is held bright (darkened both sides, it read as a capsule). The underside is lifted
                // a little out of the dark band. Then the ball's gloss: one soft streak down the left side a fifth of the way in,
                // carried round the arch (barStreak), and a faint one along the right edge.
                const { roll, n0, streak, back, left, under } = shape.bar, o = toObj(p), on = toObj(n);
                const m = 1 - roll * Math.max(0, on[0] - n0);
                const held = 1 + left * ss(-on[0], 0.25, 0.95);
                const lift = 1 + under * ss(on[1], 0.25, 0.9);
                const along = (s) => ss(o[1], s.y0, s.y0 + 2.2) * (1 - ss(o[1], s.y1 - 2.4, s.y1));
                const sheen = streak.k * barStreak(streak, o) + back.k * Math.exp(-((o[0] - back.x) ** 2) / (2 * back.w * back.w)) * along(back);
                c = c.map((v) => v * m * held * lift + sheen);
              }
            }
          } else {
            c = stickColour(shape.stick, p, n, g.shadow[i], g.ao[i]);
            // the flat wooden stick: a soft shade down its right side, away from the sun
            if (shape.stick === 'wood') { const k = 1 - 0.26 * ss(toObj(p)[0], 0.0, 0.5); c = c.map((v) => v * k); }
          }
          r += c[0]; gg += c[1]; b += c[2]; hits++;
        }
        if (!hits) continue;
        const j = (y * g.W + x) * 4;
        out[j] = toS(r / hits); out[j + 1] = toS(gg / hits); out[j + 2] = toS(b / hits);
        out[j + 3] = Math.round((255 * hits) / (SS * SS));
        coat[y * g.W + x] = coated / hits;
      }
      if (shape.matchBox) matchBox(out, coat, g, boxMeans[f], `${name} ${f}`, byMedian(f));
      if (process.env.PNG_TO) await sharp(Buffer.from(out), { raw: { width: g.W, height: g.H, channels: 4 } }).png().toFile(`${process.env.PNG_TO}/${name}-${f}.png`);
      bleed(out, g.W, g.H);
      const buf = await sharp(out, { raw: { width: g.W, height: g.H, channels: 4 } }).webp({ ...WEBP, exact: true }).toBuffer();
      const file = `shape-${name}-${f}-${sha(buf)}.webp`;
      writeFileSync(`${OUT}/${file}`, buf);
      written.add(file);
      files[name][f] = `/img/${file}`;
      console.log(`  ${file}: ${(buf.length / 1024).toFixed(1)} KB`);
    }
  }
  if (only || process.env.OUT) {
    console.log(`ONLY/OUT set: wrote the pictures into ${OUT}, not ${LIB}; nothing removed`);
    return;
  }
  for (const old of before) if (!written.has(old)) rmSync(`${OUT}/${old}`);
  writeFileSync(LIB, lib(metrics, files));
}

// ---- lib/shape-art.ts
function lib(metrics, files) {
  const q = (o) => JSON.stringify(o, null, 2).replace(/"([a-zA-Z]+)":/g, '$1:').replace(/"/g, "'");
  return `/* Written by scripts/shape-thumbs.mjs: run it again rather than editing this. The pictures of the three pop shapes in every
   flavour, for the box builder's menu. /img is cached for a year, so every file name carries a hash of the file.

   Every picture is drawn to one scale, SHAPE_PX_PER_CM pixels to the centimetre (a cake pop's head is about 3.8 cm across, a disc
   6.5 cm, a cakesicle 5 x 8 cm), front-on, its stick straight down and centred (axisX), with SHAPE_PAD_CM clear all round and
   the stick's end exactly SHAPE_PAD_CM above the bottom edge. So, to line the three up on one baseline at one scale of s px
   per cm: draw each widthCm * s by heightCm * s and align their bottom edges (or, to sit the stick ends on a line, place each
   stickEnd * s below its top). The head is the coated part (headTop to headBottom, headLeft to headRight); the stick shows
   from headBottom to stickEnd. All in cm from the picture's top left corner. The pictures are 36 px per cm, so a cake pop
   drawn with a 40 px head (10.5 px per cm) is still sharp on a 3x screen. */
import type { FlavourId } from '@/dictionaries';

/** The three pop shapes. Mirrors PopShape (lib/pop-shape.ts); kept local so the art stands on its own. */
type ShapeId = 'cakepop' | 'disc' | 'cakesicle';

/** Where things are in a shape's picture: its size in px, and in cm from its top left corner */
export interface ShapeMetrics {
  /** The picture's intrinsic size, px */
  width: number;
  height: number;
  /** The picture's size, cm: width / SHAPE_PX_PER_CM, height / SHAPE_PX_PER_CM */
  widthCm: number;
  heightCm: number;
  /** The coated head's bounds */
  headTop: number;
  headBottom: number;
  headLeft: number;
  headRight: number;
  /** The bottom of the stick: heightCm - SHAPE_PAD_CM */
  stickEnd: number;
  /** The stick's axis: widthCm / 2 */
  axisX: number;
}

export const SHAPE_PX_PER_CM = ${PX_PER_CM};
export const SHAPE_PAD_CM = ${PAD};

export const shapeMetrics: Record<ShapeId, ShapeMetrics> = ${q(metrics)};

/** Each shape's picture per flavour */
export const shapeSrc: Record<ShapeId, Record<FlavourId, string>> = ${q(files)};

/** The neutral set, for Fill and mix's chips (a shape, not a flavour): the vanilla pictures */
export const neutralShapeSrc: Record<ShapeId, string> = {
  cakepop: shapeSrc.cakepop.vanilla,
  disc: shapeSrc.disc.vanilla,
  cakesicle: shapeSrc.cakesicle.vanilla,
};

/** A shape's picture in a flavour (or the neutral one): its file and intrinsic size, for an <img> or next/image */
export function shapeArt(shape: ShapeId, flavour: FlavourId | 'neutral'): { src: string; width: number; height: number } {
  const { width, height } = shapeMetrics[shape];
  return { src: flavour === 'neutral' ? neutralShapeSrc[shape] : shapeSrc[shape][flavour], width, height };
}
`;
}

await main();
