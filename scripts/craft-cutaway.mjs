// Craft section cut-away: one large funfetti cake pop in a pale pink coating, whole and with the front of its left half
// cut away to show the inside: a pale vanilla crumb with small, colourful bits of sprinkle baked through it.
//
//   node scripts/craft-cutaway.mjs            build the four WebP files in public/img/ (run from the repo root)
//   PREVIEW_DIR=/some/dir node scripts/...    also write PNG previews on the page colour, zooms and the cut mask
//   CRAFT_EXACT=1 node scripts/...            pixel-identical pair (lossless "open", about 4x heavier; see EXACT_MATCH)
// It prints the file sizes, how far the two pictures differ outside the cut region, and the measured
// geometry (ball centre, radius, seam, neck, label anchors, and where the labels' lines cross the outline) for lib/craft.ts.
//
// Outputs (transparent, straight alpha, made to sit on the page colour #1F0D17). Their names are fixed and /img is cached for a
// year: whenever the output changes, bump the pop-NN number (here and in components/Home.tsx, lib/craft.ts and the tests).
//   public/img/pop-23-craft-whole-1000.webp  1000x1600   the whole pop
//   public/img/pop-23-craft-whole-500.webp    500x800
//   public/img/pop-23-craft-open-1000.webp   1000x1600   the same pop, cut face on the left of the seam
//   public/img/pop-23-craft-open-500.webp     500x800
// Geometry, as fractions of the canvas: ball centre (50%, 31.25%), radius 40.2% of the width, stick vertical
// with its axis near x 46%, seam x = 54.5%. Mirrored against the flavour guide's pops (drizzle to the right).
// The two pictures are the same picture outside the cut region (left of the seam, inside the ball's outline),
// so the page can stack them and slide the left part of "whole" away.
//
// Inputs (both committed, so this reruns without anything else):
//   design/assets/img/pop-flavour-source-crop.jpg   crop of Pexels 29130415 (the photo all six flavour
//                                                   pops come from), see --make-crop below
//   design/assets/img/pop-craft-truffle-face.jpg    a real halved, coated truffle (Pexels 10281285): its cut face
//                                                   is the cut face of the pop, see --make-truffle
// One-off helpers that made those two files from the full-size downloads:
//   node scripts/craft-cutaway.mjs --make-crop    <pexels-29130415-original.jpg>
//   node scripts/craft-cutaway.mjs --make-truffle <pexels-10281285-original.jpg>
//
// 1. The exterior is a port of the step that made the flavour guide's pops (now scripts/flavour-pops.mjs: colour key,
//    28.8 degree rotation so the stick is vertical, multiplicative recolour, relight for a dark set, stick extension),
//    mirrored and rendered at the photo's native scale, in the pale pink the site's first pop had (pop-09: its colour and
//    its light, the photo's own dark specks left in).
// 2. The cut face is a graft: the photographed interior of the truffle (dense kneaded crumb, and its real
//    coating seen in section, with the real ragged contact between the two) is warped from the truffle's outline
//    onto the pop's circle, recoloured (crumb to a pale vanilla sponge, coating to the pop's pink), given funfetti's bits of
//    sprinkle (section 2d, after the graft) and relit with the same
//    falloff as the exterior. The truffle is a nut-and-caramel one and the pop has no nuts: every piece of nut
//    and pocket of caramel is cloned out of it first (section 2a; this matters, it is an allergen question).
//    Drawn on top: the stick (the photographed stick's own colour and shading across, straight-edged) with a small
//    plug of set coating over its tip and its shadow, the shade of the standing half along the seam, the broken edge of the neck coating,
//    the drizzle seen in section.
// 3. Output, checks, previews.

import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SPRINKLES } from './flavour-style.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_CROP = path.join(ROOT, 'design/assets/img/pop-flavour-source-crop.jpg');
const TRUFFLE = path.join(ROOT, 'design/assets/img/pop-craft-truffle-face.jpg');
const OUT_DIR = path.join(ROOT, 'public/img');
const PREVIEW_DIR = process.env.PREVIEW_DIR || '';

// ───────────────────────────── things you are likely to change ─────────────────────────────
const PAGE = [0x1f, 0x0d, 0x17]; // page colour the cut-outs sit on
// Flavour colour of the coating and how it takes the light: the pale pink of the site's first pop (pop-09). For the flavour
// guide's coatings and their light see the FLAVOURS table in scripts/flavour-pops.mjs (red velvet was COATING [172, 26, 42],
// COAT_HI 0.26, COAT_POW 0.1, LIMB 0.66, LIFT 0.6, SPECK_LIFT on). COAT_HI is how far the brightest light drifts to white,
// COAT_POW the power of the photo's light over its coating (0.2 + gamma - 1 in that script), LIMB the light at the outline,
// LIFT how much of the page colour goes into the shadows, SPECK_LIFT whether the photo's dark specks are lifted towards the
// coating (needed on a deep colour, where they read as blemishes; on this pink they stay, as on pop-09).
// Change SHELL_SEC, CRUMB, BLUSH and SEED with it.
const COATING = [247, 186, 198];
const COAT_HI = 0.4, COAT_POW = 0.2, LIMB = 0.62, LIFT = 1, SPECK_LIFT = false;
const SHELL_SEC = [240, 187, 199]; // the same coating seen in section, before lighting: the exterior's hue, a touch paler and chalkier
const CRUMB = [250, 224, 182]; // funfetti: a vanilla birthday-cake sponge kneaded with buttercream, mid-tone before lighting: paler and creamier than plain vanilla
const BLUSH = 0.1; // 0..1: how far the crumb's warmer patches lean to pink
const SEED = [112, 58, 70], SEED_N = 22; // the coating's dark specks, seen in section (as many as pop-09 had through its band)
const W = 1000, H = 1600; // output canvas
const CX = 500, CY = 500; // ball centre on the canvas (50%, 31.25%)
// Pixel columns x < SEAM inside the ball show the cut face; x >= SEAM is untouched. The page reads the same value
// (as a fraction, SEAM / W) from lib/craft.ts. The stick (x 419..500) must stay left of it. To cut the other half
// instead, the face code in section 2 needs its box and its "X < SEAM" tests flipped, not only this number.
const SEAM = 545;
const STICK_TIP_Y = 436; // how far up the embedded stick reaches (a little past the centre)
const FADE_FROM = 0.80, FADE_TO = 0.992; // the stick dissolves to transparent between these fractions of H
// Lossy WebP at the encoder's thorough setting (effort 6: about a quarter smaller than effort 1 at the same quality, with
// nothing to see between them, PSNR 45 to 46 dB). The page no longer needs the two files to match outside the cut region:
// it shows only the piece that comes away from "whole", over "open" (components/effects/craft/), so the mismatch the
// script prints (about 1.5 levels of 255 on average) is never seen side by side.
const WEBP_1000 = { quality: 87, alphaQuality: 100, effort: 6, preset: 'icon' };
const WEBP_500 = { quality: 87, alphaQuality: 100, effort: 6, preset: 'icon' };
// false (default): both files lossy and small; outside the cut region they differ by a level or two on
// average (the script prints the numbers). CRAFT_EXACT=1: "whole" lossy, "open" lossless and built from what the
// whole file decodes to, so the two decode to exactly the same pixels there, at about four times the weight.
const EXACT_MATCH = process.env.CRAFT_EXACT === '1';

// ───────────────────────────── source geometry (Pexels 29130415) ─────────────────────────────
// All numbers below are in pixels of the ORIGINAL 4594x5742 photo unless noted.
const CROP = { left: 580, top: 1170, width: 1080, height: 1400 }; // what pop-flavour-source-crop.jpg holds
const SRC_CX = 1074, SRC_CY = 1665; // ball centre
const TILT = 28.8 * Math.PI / 180; // the stick leans this far from vertical in the photo
const R = 430; // ball radius
const V_GEO = 640; // below this distance along the stick the matte is geometric (two straight edges)
const V_REAL_END = 880; // the real stick ends here (cup rim); beyond it the stick is extruded from its profile
const STICK_L = -0.5, STICK_R = 87; // stick edges, across the stick, relative to the ball centre
const S2 = 0.936; // canvas px per source px  ->  ball radius 402.5 px = 40.2% of the canvas width
const BASE = [233, 232, 225]; // the photographed (white) coating colour the recolour divides out

// ───────────────────────────── the truffle (Pexels 10281285, 4480x6720) ─────────────────────────────
const TRUFFLE_CROP = { left: 1060, top: 2420, width: 2060, height: 2100 }; // of the original
const TRUFFLE_SCALE = 0.55; // the committed crop is this much of the original: its cut face is then about the pop's size
const TC = [532, 632]; // middle of the truffle's cut face in the committed crop

// ───────────────────────────── small helpers ─────────────────────────────
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp8 = (x) => (x < 0 ? 0 : x > 255 ? 255 : Math.round(x));
const toU8 = (f, scale = 255) => { const b = Buffer.alloc(f.length); for (let i = 0; i < f.length; i++) b[i] = clamp8(f[i] * scale); return b; };
// 8-bit gaussian blur through sharp (fast, any radius)
const blurU8 = (buf, w, h, sigma) => sharp(buf, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).toColourspace('b-w').raw().toBuffer();
// float gaussian blur, separable, edges clamped; sx/sy may differ. Slow for large radii: keep sigma small.
function blurF(src, w, h, sx, sy = sx) {
  const pass = (inp, sigma, horizontal) => {
    if (sigma < 0.05) return inp;
    const rad = Math.max(1, Math.ceil(sigma * 3)); const k = new Float32Array(rad * 2 + 1); let sum = 0;
    for (let i = -rad; i <= rad; i++) { k[i + rad] = Math.exp(-(i * i) / (2 * sigma * sigma)); sum += k[i + rad]; }
    for (let i = 0; i < k.length; i++) k[i] /= sum;
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0;
      for (let i = -rad; i <= rad; i++) { const xx = horizontal ? Math.min(w - 1, Math.max(0, x + i)) : x; const yy = horizontal ? y : Math.min(h - 1, Math.max(0, y + i)); s += inp[yy * w + xx] * k[i + rad]; }
      out[y * w + x] = s; }
    return out;
  };
  return pass(pass(src, sx, true), sy, false);
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// smooth random field with zero mean and unit variance
function noiseField(w, h, sigma, seed, sy = sigma) {
  const r = rng(seed); const f = new Float32Array(w * h); for (let i = 0; i < f.length; i++) f[i] = r() + r() + r() - 1.5;
  const b = blurF(f, w, h, sigma, sy); let m = 0, v = 0; for (let i = 0; i < b.length; i++) m += b[i]; m /= b.length;
  for (let i = 0; i < b.length; i++) { b[i] -= m; v += b[i] * b[i]; } v = Math.sqrt(v / b.length) || 1; for (let i = 0; i < b.length; i++) b[i] /= v; return b;
}
// the same along a line (circular = it joins up, for things indexed by angle)
function noise1D(n, sigma, seed, circular = false) {
  const r = rng(seed); const f = new Float32Array(n); for (let i = 0; i < n; i++) f[i] = r() + r() + r() - 1.5;
  const rad = Math.ceil(sigma * 3), out = new Float32Array(n); let m = 0, v = 0;
  for (let i = 0; i < n; i++) { let s = 0, ws = 0; for (let k = -rad; k <= rad; k++) { const j = circular ? (i + k + n * 8) % n : Math.min(n - 1, Math.max(0, i + k)); const g = Math.exp(-k * k / (2 * sigma * sigma)); s += f[j] * g; ws += g; } out[i] = s / ws; m += out[i]; }
  m /= n; for (let i = 0; i < n; i++) { out[i] -= m; v += out[i] * out[i]; } v = Math.sqrt(v / n) || 1; for (let i = 0; i < n; i++) out[i] /= v; return out;
}
const smoothCirc = (arr, sig) => { const n = arr.length, out = new Float32Array(n), rad = Math.ceil(sig * 3); for (let a = 0; a < n; a++) { let s = 0, ws = 0; for (let k = -rad; k <= rad; k++) { const g = Math.exp(-k * k / (2 * sig * sig)); s += arr[(a + k + n * 8) % n] * g; ws += g; } out[a] = s / ws; } return out; };

// ───────────────────────────── one-off: make the committed inputs ─────────────────────────────
const arg = process.argv[2];
if (arg === '--make-crop') {
  await sharp(process.argv[3]).extract(CROP).jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(SRC_CROP);
  console.log('wrote', SRC_CROP, Math.round(fs.statSync(SRC_CROP).size / 1024) + ' KB'); process.exit(0);
}
if (arg === '--make-truffle') {
  const c = TRUFFLE_CROP;
  await sharp(process.argv[3]).extract(c).resize(Math.round(c.width * TRUFFLE_SCALE), Math.round(c.height * TRUFFLE_SCALE), { kernel: 'lanczos3' })
    .jpeg({ quality: 93, chromaSubsampling: '4:4:4', mozjpeg: true }).toFile(TRUFFLE);
  console.log('wrote', TRUFFLE, Math.round(fs.statSync(TRUFFLE).size / 1024) + ' KB'); process.exit(0);
}

// ═════════════════════════════ 1. THE EXTERIOR (port of the flavour script, mirrored) ═════════════════════════════
const N = W * H;
const { data: src, info: srcInfo } = await sharp(SRC_CROP).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = srcInfo.width, SH = srcInfo.height;
const cx = SRC_CX - CROP.left, cy = SRC_CY - CROP.top;
// rotated frame "r": ball centre (0,0), y runs down the stick, 1 unit = 1 source px.
// ax = direction of the stick in the photo, px = the direction across it.
const ax = [Math.sin(TILT), Math.cos(TILT)], pxv = [Math.cos(TILT), -Math.sin(TILT)];
// canvas -> rotated frame. The minus sign is the MIRROR: remove it and the drizzle is back on the left.
const rxA = new Float32Array(W), ryA = new Float32Array(H);
for (let u = 0; u < W; u++) rxA[u] = -(u - CX) / S2;
for (let v = 0; v < H; v++) ryA[v] = (v - CY) / S2;

const rgb = new Float32Array(N * 3), lumA = new Float32Array(N), keyd = new Float32Array(N), warm = new Float32Array(N);
{
  // Catmull-Rom resampling of the source (the rotation is done here, once, at native scale)
  const cr = (t) => { const t2 = t * t, t3 = t2 * t; return [-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2]; };
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const q = v * W + u, o = q * 3; const dx = rxA[u], dy = ryA[v];
    const sx = cx + dx * pxv[0] + dy * ax[0], sy = cy + dx * pxv[1] + dy * ax[1];
    const x0 = Math.floor(sx), y0 = Math.floor(sy);
    if (x0 < 1 || y0 < 1 || x0 >= SW - 2 || y0 >= SH - 2) { keyd[q] = 30; continue; } // outside the crop = backdrop
    const wx = cr(sx - x0), wy = cr(sy - y0); let r = 0, g = 0, b = 0;
    for (let j = 0; j < 4; j++) { const row = (y0 - 1 + j) * SW; let rr = 0, rg = 0, rb = 0;
      for (let i = 0; i < 4; i++) { const p = (row + x0 - 1 + i) * 3; rr += src[p] * wx[i]; rg += src[p + 1] * wx[i]; rb += src[p + 2] * wx[i]; }
      r += rr * wy[j]; g += rg * wy[j]; b += rb * wy[j]; }
    rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b;
    keyd[q] = b - r; warm[q] = r - b; lumA[q] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
}
// colour key: the pale-blue backdrop has B-R about +16, the pop and stick are <= +5
const kbl = await blurU8(toU8(keyd.map((d) => (d + 40) * 3), 1), W, H, 1.1);
const keyAt = (q) => kbl[q] / 3 - 40;
// ball silhouette as a smoothed polar curve (robust to the drizzle stripes that confuse the key at the limb).
// Angles are in the rotated, UNMIRRORED frame: 0 = +x, 90 = straight down the stick.
const pol = new Float32Array(360);
{
  const rad = new Float32Array(360);
  for (let a = 0; a < 360; a++) { const ca = Math.cos(a * Math.PI / 180), sa = Math.sin(a * Math.PI / 180); let re = R;
    for (let r = R + 40; r > R - 60; r -= 0.5) { const u = Math.round(CX - ca * r * S2), v = Math.round(CY + sa * r * S2); if (keyAt(v * W + u) < 9.5) { re = r; break; } }
    rad[a] = re; }
  for (let a = 59; a < 122; a++) rad[a] = lerp(rad[58], rad[122], (a - 58) / 64); // bridge the neck
  const med = new Float32Array(360);
  for (let a = 0; a < 360; a++) { const w = []; for (let k = -8; k <= 8; k++) w.push(rad[(a + k + 360) % 360]); w.sort((p, q) => p - q); med[a] = w[8]; }
  for (let a = 0; a < 360; a++) { let s = 0; for (let k = -5; k <= 5; k++) s += med[(a + k + 360) % 360]; pol[a] = s / 11 - 1.6; } // pulled in 1.6 px: no backdrop fringe
}
const polAt = (ang) => { let a = ang * 180 / Math.PI; if (a < 0) a += 360; const a0 = Math.floor(a) % 360, f = a - Math.floor(a); return pol[a0] * (1 - f) + pol[(a0 + 1) % 360] * f; };

// matte. ballA is the ball alone (the polar curve); alpha adds the neck and the stick.
let alpha = new Float32Array(N), ballA = new Float32Array(N);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const x = rxA[u], y = ryA[v]; let a;
  if (y >= V_GEO) { const l = STICK_L - 7.5 * (1 - ss(0, 40, y - V_GEO)); const rr = STICK_R + 11 * (1 - ss(40, 85, y - V_GEO));
    a = Math.min(ss(l - 1.1, l + 1.1, x), 1 - ss(rr - 1.1, rr + 1.1, x)); }
  else { const r = Math.hypot(x, y); const pr = polAt(Math.atan2(y, x)); a = 1 - ss(pr - 1.1, pr + 1.1, r); ballA[q] = a;
    if (y > 300 && x > -100 && x < 150 && r > pr - 30) a = Math.max(a, 1 - ss(6.5, 12.5, keyAt(q))); }
  alpha[q] = a; }
{ const abl = await blurU8(toU8(alpha), W, H, 1.4); for (let q = 0; q < N; q++) alpha[q] = Math.min(alpha[q], ss(0.5, 0.95, abl[q] / 255)); }
// The neck's outline comes from the colour key and is a little scalloped: smooth each side along the neck
// (never outwards, where the pixels still hold backdrop).
{
  const v0 = Math.round(CY + 0.93 * R * S2), v1 = Math.round(CY + V_GEO * S2) + 6, uc = Math.round(CX - (STICK_L + STICK_R) / 2 * S2), n = v1 - v0 + 1;
  for (const dir of [-1, 1]) {
    const e = new Float32Array(n);
    for (let v = v0; v <= v1; v++) { let u = uc; while (u > 1 && u < W - 2 && alpha[v * W + u] > 0.5) u += dir; const a0 = alpha[v * W + u - dir], a1 = alpha[v * W + u]; e[v - v0] = (u - dir) + dir * (a0 - 0.5) / Math.max(1e-3, a0 - a1); }
    // on the right, from a little above where the neck starts to narrow, the outline may only come in: this shaves the
    // 2 px bulge that sat just above the taper and read as a kink
    const e2 = Float32Array.from(e); if (dir > 0) for (let i = Math.max(1, 1030 - v0); i < n; i++) e2[i] = Math.min(e2[i - 1], e[i]);
    const sm = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0, ws = 0; for (let k = -18; k <= 18; k++) { const j = Math.min(n - 1, Math.max(0, i + k)); const g = Math.exp(-k * k / 72); s += e2[j] * g; ws += g; } sm[i] = s / ws; }
    for (let i = 0; i < n; i++) { const v = v0 + i; if (Math.abs(e[i] - uc) > 105) continue; // up in the ball's own curve: leave it
      const steep = Math.abs(e[Math.min(n - 1, i + 4)] - e[Math.max(0, i - 4)]) / 8; const wgt = 1 - ss(0.9, 1.8, steep); if (wgt <= 0) continue;
      const target = lerp(e[i], dir > 0 ? Math.min(sm[i], e[i] + 0.4) : Math.max(sm[i], e[i] - 0.4), wgt) - dir * 0.5;
      for (let k = -7; k <= 7; k++) { const u = Math.round(e[i]) + k; if (u < 0 || u >= W) continue; const q = v * W + u; const a = 1 - ss(-1.1, 1.1, dir * (u - target)); alpha[q] = Math.max(ballA[q], Math.min(Math.max(alpha[q], k * dir < 0 ? a : 0), a)); } }
  }
}
// Soften the matte: the photo's own detail is about 3 px soft, so a 1 px cut edge looks cut with scissors.
// About 2 to 2.5 px from clear to solid, pulled in a hair.
{ const soften = (m) => { const b = blurF(m, W, H, 1.15); for (let q = 0; q < N; q++) b[q] = ss(0.1, 1.0, b[q]); return b; }; alpha = soften(alpha); ballA = soften(ballA); }
const edge = await blurU8(toU8(alpha), W, H, 15); // distance-to-edge proxy for limb darkening
// stick vs coating (coating is warm cream, the paper stick is neutral), decided by colour only near the neck end
const wbl = await blurU8(toU8(warm.map((d) => (d + 40) * 2), 1), W, H, 1.6);
const wCoatA = new Float32Array(N);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const y = ryA[v]; wCoatA[q] = y < 600 ? 1 : y > 740 ? 0 : ss(1, 7, wbl[q] / 2 - 40); }
// The drip of coating down the stick, by colour alone, is ragged and full of holes (its lit bits are as pale and cool as the
// paper): closed (grown, then shrunk back) so its holes fill and its edge runs smooth, then softened over a few pixels, so the
// drip is coating throughout and fades into the paper instead of stopping in a jagged line (as in scripts/flavour-pops.mjs)
{
  const m1 = blurF(wCoatA, W, H, 3).map((v) => (v > 0.25 ? 1 : 0));
  const m2 = blurF(m1, W, H, 3).map((v) => (v > 0.75 ? 1 : 0));
  const soft = blurF(m2, W, H, 1.2);
  for (let v = 0; v < H; v++) { const y = ryA[v]; if (y < 560 || y > 760) continue; const k = ss(560, 600, y);
    for (let u = 0; u < W; u++) { const q = v * W + u; wCoatA[q] = lerp(wCoatA[q], Math.max(soft[q], y < 600 ? 1 : 0), k); } }
}
// chocolate drizzle: genuinely dark pixels that form a band, not a speck
const wChocA = new Float32Array(N);
{
  const dark = new Float32Array(N); for (let q = 0; q < N; q++) dark[q] = ss(104, 80, lumA[q]);
  const dB = await blurU8(toU8(dark), W, H, 7); const reg0 = new Float32Array(N); for (let q = 0; q < N; q++) reg0[q] = ss(0.42, 0.7, dB[q] / 255);
  const regB = await blurU8(toU8(reg0), W, H, 7);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const r = Math.hypot(rxA[u], ryA[v]); wChocA[q] = r < R + 8 ? ss(0.05, 0.3, regB[q] / 255) * ss(132, 90, lumA[q]) : 0; }
}
// extruded stick profile: per canvas column, averaged over clean real stick rows
const prof = new Float32Array(W * 3);
{ const cnt = new Float32Array(W);
  for (let v = 0; v < H; v++) { if (ryA[v] < 770 || ryA[v] > 875) continue; for (let u = 0; u < W; u++) { const o = (v * W + u) * 3; prof[u * 3] += rgb[o]; prof[u * 3 + 1] += rgb[o + 1]; prof[u * 3 + 2] += rgb[o + 2]; cnt[u]++; } }
  for (let u = 0; u < W; u++) if (cnt[u]) { prof[u * 3] /= cnt[u]; prof[u * 3 + 1] /= cnt[u]; prof[u * 3 + 2] /= cnt[u]; } }
const grain = new Float32Array(N); { const r = rng(12345); for (let q = 0; q < N; q++) grain[q] = (r() + r() + r() - 1.5) * 0.016; }

// The falloff away from the key light. After the mirror the key is at the UPPER LEFT. The cut face uses the
// same function, which is most of what makes it sit in the same light as the shell.
const keyFall = (x, y) => 1 - 0.24 * ss(-0.15, 1.0, (-0.62 * x + 0.78 * Math.min(y, R)) / R);

// The paper stick: warm paper white. STICK_GAIN lifts it from the flavour pops' cooler grey (asked for with the
// cut-away, where the stick is seen against cream crumb); STICK_TINT is paper, not coating.
const STICK_GAIN = 1.145, STICK_TINT = [1, 0.966, 0.908];
// With SPECK_LIFT, the photo's dark specks (which read as blemishes on a deep red) are each lifted to within SPECK_KEEP of the coating round it. relC is the
// coating's own light there: its brightness blurred (SPECK_SIGMA) over the coating, the drizzle and the specks themselves left out
// (blurs that leave out what is darker than the last find them), so a pixel's brightness over it is its speck alone; that is compressed softly, never below
// 1 - SPECK_KEEP. The drizzle and the stick are not touched.
const SPECK_KEEP = 0.06, SPECK_SIGMA = 16;
const relC = new Float32Array(N); // (all 0 when SPECK_LIFT is off: the coating then takes the photo's light pixel by pixel, specks and all)
if (SPECK_LIFT) { const rlA = new Float32Array(N), m0 = new Float32Array(N);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; if (alpha[q] <= 0 || wCoatA[q] < 0.5 || wChocA[q] > 0.05) continue; const o = q * 3;
    rlA[q] = (rgb[o] / BASE[0] + rgb[o + 1] / BASE[1] + rgb[o + 2] / BASE[2]) / 3; m0[q] = 1; }
  const norm = (a, m) => { const b = blurF(a, W, H, SPECK_SIGMA), bm = blurF(m, W, H, SPECK_SIGMA); for (let q = 0; q < N; q++) b[q] = bm[q] > 0.05 ? b[q] / bm[q] : 0; return b; };
  const first = norm(rlA, m0); let sm = first;
  for (const cut of [0.93, 0.965]) { const m1 = new Float32Array(N), rl1 = new Float32Array(N); // (twice: a large blotch pulls the first blur down)
    for (let q = 0; q < N; q++) if (m0[q] && rlA[q] > cut * sm[q]) { m1[q] = 1; rl1[q] = rlA[q]; }
    sm = norm(rl1, m1); }
  for (let q = 0; q < N; q++) relC[q] = sm[q] > 0 ? sm[q] : first[q];
}
const liftSpeck = (rel) => (rel >= 1 ? 1 : (1 - SPECK_KEEP * (1 - Math.exp(-(1 - rel) / SPECK_KEEP))) / rel);
// ext = the finished exterior, straight colour (not multiplied by alpha), before the page-colour lift
const ext = new Float32Array(N * 3);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; if (alpha[q] <= 0) continue; const x = rxA[u], y = ryA[v], o = q * 3;
  let r = rgb[o], g = rgb[o + 1], b = rgb[o + 2];
  if (y > V_REAL_END) { const m = ss(V_REAL_END, V_REAL_END + 60, y); const n = 1 + grain[q] * m; r = lerp(r, prof[u * 3], m) * n; g = lerp(g, prof[u * 3 + 1], m) * n; b = lerp(b, prof[u * 3 + 2], m) * n; }
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b; const wCoat = wCoatA[q], wChoc = wChocA[q] * wCoat;
  // coating: multiplicative recolour so every bit of real shading and texture survives
  let rr = r / BASE[0], rg = g / BASE[1], rb = b / BASE[2]; let rl = (rr + rg + rb) / 3;
  // (and the photo's colour taken out of the coating altogether: its specks and stains are red-brown, which on the red shows as
  // blotches of a deeper, more saturated red even where they are hardly darker)
  if (relC[q] > 0) { const kl = liftSpeck(rl / relC[q]); rr = rg = rb = rl * kl; rl *= kl; }
  // the neck's right side carries a warm reflection of the cup it rested on, which reads as an orange stain once
  // it is coloured: take the warmth out there, keep the light and shade
  { const stain = ss(0.74 * R, 0.96 * R, y) * ss(0.03, 0.12, (rr - rb) / Math.max(rl, 1e-3)); const l2 = 0.2126 * rr + 0.7152 * rg + 0.0722 * rb; rr = lerp(rr, l2, stain); rg = lerp(rg, l2, stain); rb = lerp(rb, l2, stain); rl = (rr + rg + rb) / 3; }
  const k = Math.pow(Math.max(rl, 1e-3), COAT_POW); rr *= k; rg *= k; rb *= k;
  // (the drift to white follows the coating's smooth light, with only a little of the pixel's own: taken pixel by pixel, the
  // photo's soft mottling in the lit part became blotches of paler and deeper red)
  const hi = ss(0.94, 1.08, relC[q] > 0 ? lerp(relC[q], rl, 0.25) : rl) * COAT_HI;
  const cr = lerp(COATING[0], 255, hi) * rr, cg = lerp(COATING[1], 255, hi) * rg, cb = lerp(COATING[2], 255, hi) * rb;
  // paper stick: never tinted by the flavour
  const sl = lum * STICK_GAIN; const sr = sl * STICK_TINT[0], sg = sl * STICK_TINT[1], sb = sl * STICK_TINT[2];
  // drizzle: real chocolate, slightly warmed (the source backdrop was cool)
  const hk = Math.min(1, 82 / Math.max(lum, 1)); const hr = r * hk, hg = g * hk * 0.84, hb = b * hk * 0.68;
  const R_ = lerp(sr, lerp(cr, hr, wChoc), wCoat), G_ = lerp(sg, lerp(cg, hg, wChoc), wCoat), B_ = lerp(sb, lerp(cb, hb, wChoc), wCoat);
  // relight for a dark set: limb darkening + the falloff away from the key light
  const f = lerp(LIMB, 1, ss(0.5, 0.96, edge[q] / 255)) * keyFall(x, y);
  ext[o] = R_ * f; ext[o + 1] = G_ * f; ext[o + 2] = B_ * f; }
// A little unsharp mask: the photo is soft at this scale and the page shows it 1:1 on dense screens.
// (Blur weighted by the matte, so the edge does not pick up a bright line from the nothing outside it.)
{
  const USM_AMOUNT = 0.55, USM_SIGMA = 1.1; const m = new Float32Array(N); for (let q = 0; q < N; q++) m[q] = alpha[q] > 0 ? 1 : 0; const mb = blurF(m, W, H, USM_SIGMA);
  for (let c = 0; c < 3; c++) { const ch = new Float32Array(N); for (let q = 0; q < N; q++) ch[q] = ext[q * 3 + c]; const b = blurF(ch, W, H, USM_SIGMA);
    for (let q = 0; q < N; q++) if (m[q]) ext[q * 3 + c] = Math.max(0, ch[q] + USM_AMOUNT * (ch[q] - b[q] / Math.max(mb[q], 1e-3))); }
}
// the finished paper stick as a profile across its width (colour with the key falloff divided out, and its
// matte): the part of the stick embedded in the ball is drawn from this, so it is the same stick
const stickP = new Float32Array(W * 3), stickA = new Float32Array(W);
{ let cnt = 0;
  for (let v = 0; v < H; v++) { if (ryA[v] < 772 || ryA[v] > 868) continue; cnt++;
    for (let u = 0; u < W; u++) { const q = v * W + u, kf = keyFall(rxA[u], ryA[v]); stickA[u] += alpha[q]; for (let c = 0; c < 3; c++) stickP[u * 3 + c] += ext[q * 3 + c] / kf; } }
  for (let u = 0; u < W; u++) { stickA[u] /= cnt; for (let c = 0; c < 3; c++) stickP[u * 3 + c] /= cnt; } }
// Paper: a fine tooth and the faint helical seam of a rolled paper stick, the same inside the ball and below it.
const STICK_XC = CX - (STICK_L + STICK_R) / 2 * S2, STICK_HW = (STICK_R - STICK_L) / 2 * S2; // axis and half width on the canvas
const tooth = (() => { const r = rng(909); const f = new Float32Array(N); for (let q = 0; q < N; q++) f[q] = r() + r() + r() - 1.5; const b = blurF(f, W, H, 0.55); for (let q = 0; q < N; q++) b[q] *= 0.0095; return b; })();
const paperMark = (X, Y) => { const t = Math.max(-1, Math.min(1, (X - STICK_XC) / STICK_HW)); const PITCH = 150; let ph = ((Y - PITCH * Math.asin(t) / (2 * Math.PI)) / PITCH) % 1; if (ph < 0) ph += 1; const d = Math.min(ph, 1 - ph) * PITCH;
  return 1 + tooth[Y * W + X] - 0.04 * Math.exp(-d * d / 1.6); };
for (let v = 0; v < H; v++) { if (ryA[v] < 600) continue; for (let u = Math.floor(STICK_XC - STICK_HW - 14); u <= Math.ceil(STICK_XC + STICK_HW + 14); u++) { const q = v * W + u, wp = 1 - wCoatA[q]; if (wp <= 0 || alpha[q] <= 0) continue; const m = lerp(1, paperMark(u, v), wp); ext[q * 3] *= m; ext[q * 3 + 1] *= m; ext[q * 3 + 2] *= m; } }
const matte = Float32Array.from(alpha); // before the dissolve
// the stick dissolves into the page: pure alpha, so it works on any dark colour
for (let v = 0; v < H; v++) { const fa = 1 - ss(FADE_FROM * H, FADE_TO * H, v); if (fa < 1) for (let u = 0; u < W; u++) alpha[v * W + u] *= fa; }

// ═════════════════════════════ 2. THE CUT FACE ═════════════════════════════
// A flat plane through the ball's centre, facing the camera, left of the seam. Everything here works in a
// bounding box of the cut part of the ball; (X, Y) are canvas pixels, angles are screen angles (0 = right,
// 90 degrees = down), NA samples round the circle.
const opn = Float32Array.from(ext);
const alphaOpen = Float32Array.from(alpha); // the open picture's alpha: the same, less a few chips in the cut rim
const cutMask = new Uint8Array(N); // 1 where "open" differs from "whole" by design
const anchors = {}; // label anchors, filled in below and printed at the end
{
  const BX0 = 70, BY0 = 70, BW = SEAM - BX0, BH = 870, BN = BW * BH, NA = 720;
  // Light on the cut face. It is a flat plane facing the camera, so it takes the light the way the exterior does where
  // IT faces the camera, at the middle of the ball: about 0.8 of the lit left flank (the key is well round to the left).
  const FACE_EXPO = 0.95, FACE_TILT = 0.13, FACE_RIM = 0.09;
  // A plane, but not flatly lit: brightest towards the upper left, falling off to the lower right and, a little, towards the rim
  // (FACE_TILT is the +- swing along the key's direction, FACE_RIM how much darker it is at the rim than in the middle).
  const faceLight = (X, Y) => { const nx = (X - 330) / (R * S2), ny = (Y - CY) / (R * S2), rn = Math.hypot(X - CX, Y - CY) / (R * S2);
    return FACE_EXPO * (1 - FACE_TILT * Math.max(-1, Math.min(1, (0.62 * nx + 0.78 * ny) / 0.85))) * (1 - FACE_RIM * ss(0.4, 1.0, rn)); };
  const CRUMB_PATCH = 0.27, CRUMB_RELIEF = 0.66, CRUMB_HOLLOWS = 0.72, CRUMB_LIGHTS = 0.6, CRUMB_CHROMA = 0.18; // of the truffle's own: its broad patchiness, its fine relief, the depth of its crevices, the lift of its pale bits (nut), its swings of colour
  const BAND = 29, BAND_POOL = 22; // coating thickness in px on the sides and top, and what the pooled bottom adds (radius is 402)
  const SOFT = 1.45, GRAIN = 0.012, CRUMB_SHARP = 1.1, CRUMB_DRIFT = 0.042, STICK_TOOTH = 2.7; // the paper's tooth inside the ball, against what the stick has below the neck (where the photo's own grain adds to it) // blur and noise that match the pop photo at this scale
  const angIdx = (th) => { let a = th / (2 * Math.PI) * NA; a %= NA; if (a < 0) a += NA; return a; };
  const atA = (arr, a) => { const a0 = Math.floor(a) % NA, f = a - Math.floor(a); return arr[a0] * (1 - f) + arr[(a0 + 1) % NA] * f; };

  // ---- 2a. the truffle: its cut face, and the inner and outer edge of its coating traced round it
  const tImg = sharp(TRUFFLE).removeAlpha();
  const { data: tr, info: ti } = await tImg.clone().raw().toBuffer({ resolveWithObject: true }); const tw = ti.width, th_ = ti.height, TN = tw * th_;
  const trB = await tImg.clone().blur(0.8).raw().toBuffer();
  // its coating is white chocolate: light, and far less warm than the crumb (R-B about 25 against 60 and more)
  const isShell = (x, y) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= tw || y >= th_) return 0; const p = (y * tw + x) * 3; const r = trB[p], g = trB[p + 1], b = trB[p + 2]; return (0.2126 * r + 0.7152 * g + 0.0722 * b > 165 && r - b > 10 && r - b < 52 && r - g > 6) ? 1 : 0; };
  let riT = new Float32Array(NA).fill(NaN), roT = new Float32Array(NA).fill(NaN);
  for (let a = 0; a < NA; a++) { const th = a / NA * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th); let run = 0, start = 0, gap = 0, best = null;
    for (let r = 330; r < 462; r += 0.5) { const v = isShell(TC[0] + c * r, TC[1] + s * r); // the outermost run of coating along the ray
      if (v) { if (!run) start = r; run += 0.5; gap = 0; } else if (run) { gap += 0.5; if (gap > 3) { if (run >= 4) best = [start, r - gap]; run = 0; } } }
    if (run >= 4) best = [start, 462];
    if (best) { riT[a] = best[0]; roT[a] = best[1]; } }
  const fixGaps = (arr, tol) => { const out = Float32Array.from(arr); // drop outliers against the local median, bridge the gaps
    for (let a = 0; a < NA; a++) { const win = []; for (let k = -40; k <= 40; k++) { const v = arr[(a + k + NA) % NA]; if (!isNaN(v)) win.push(v); } win.sort((p, q) => p - q); const med = win.length ? win[win.length >> 1] : NaN; if (isNaN(arr[a]) || Math.abs(arr[a] - med) > tol) out[a] = NaN; }
    for (let a = 0; a < NA; a++) if (isNaN(out[a])) { let l = 1, r = 1; while (isNaN(out[(a - l + NA) % NA]) && l < NA) l++; while (isNaN(out[(a + r) % NA]) && r < NA) r++; out[a] = (out[(a - l + NA) % NA] * r + out[(a + r) % NA] * l) / (l + r); }
    return out; };
  roT = smoothCirc(fixGaps(roT, 14), 3); riT = smoothCirc(fixGaps(riT, 14), 8);
  for (let a = 0; a < NA; a++) { roT[a] -= 2; riT[a] = Math.min(riT[a], roT[a] - 7); } // stay inside the coating's outer edge; never thinner than 7 px
  // the truffle coating's own brightness round the rim (median along each ray), for the part of our thicker coating that is drawn
  let rayLum = new Float32Array(NA);
  for (let a = 0; a < NA; a++) { const th = a / NA * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th), v = [];
    for (let r = riT[a] + 2; r <= roT[a] - 2; r += 1) { const x = Math.round(TC[0] + c * r), y = Math.round(TC[1] + s * r), p = (y * tw + x) * 3; if (trB[p] - trB[p + 2] < 52) v.push(0.2126 * trB[p] + 0.7152 * trB[p + 1] + 0.0722 * trB[p + 2]); }
    v.sort((p, q) => p - q); rayLum[a] = v.length ? v[v.length >> 1] : 208; }
  rayLum = smoothCirc(rayLum, 7);
  const shellTone = (lum) => Math.pow(Math.max(0.74, Math.min(1.1, lum / 208)), 0.9);
  // ---- NO NUTS. The truffle is a nut-and-caramel one: pale flat flakes of nut and dark pockets of caramel sit in its crumb.
  // The pop is sponge and buttercream, and a picture that hints at nuts is an allergen problem, so every such piece is
  // cloned out with the truffle's own plain crumb from nearby, the way a retoucher would with a clone stamp:
  //   nut     = clearly lighter than the crumb round it and much less coloured;   caramel = clearly darker, or darker and redder
  // found as blobs (single sugar glints and specks are left alone), grown by a few pixels, and each blob replaced by the
  // same shape of crumb taken from the nearest place that is clean, its brightness matched, its edge feathered.
  // (measured on a copy blurred by 2.5 px, so the crumb's own grain and sugar glints do not count. In the truffle, by redness
  // (R-G)/R: nut is under 0.16, crumb 0.19 to 0.3, caramel over 0.39.)
  { const NUT_RED = 0.178, NUT_SAT = 0.4, NUT_LIGHT = 1.03, POCKET_DARK = 0.72, POCKET_RED = [0.9, 0.47]; const trS = await tImg.clone().blur(2.5).raw().toBuffer();
    const zone = new Uint8Array(TN), deep = new Uint8Array(TN), lumT = new Float32Array(TN), mk = Buffer.alloc(TN), lm = Buffer.alloc(TN);
    for (let y = 0; y < th_; y++) for (let x = 0; x < tw; x++) { const p = y * tw + x, r = tr[p * 3], g = tr[p * 3 + 1], b = tr[p * 3 + 2], dx = x - TC[0], dy = y - TC[1], rr = Math.hypot(dx, dy), ri = atA(riT, angIdx(Math.atan2(dy, dx)));
      zone[p] = rr < ri - 2 ? 1 : 0; deep[p] = rr < ri - 9 ? 1 : 0; lumT[p] = 0.2126 * r + 0.7152 * g + 0.0722 * b; if (zone[p] && r - b > 58) { mk[p] = 255; lm[p] = clamp8(lumT[p]); } }
    const mB = await blurU8(mk, tw, th_, 40), lB = await blurU8(lm, tw, th_, 40); const ill = new Float32Array(TN); for (let p = 0; p < TN; p++) ill[p] = mB[p] > 12 ? lB[p] / mB[p] * 255 : 130;
    const m0 = new Float32Array(TN);
    for (let p = 0; p < TN; p++) { if (!zone[p]) continue; const r = trS[p * 3], g = trS[p * 3 + 1], b = trS[p * 3 + 2], n = (0.2126 * r + 0.7152 * g + 0.0722 * b) / ill[p], red = (r - g) / Math.max(r, 1);
      if ((red < NUT_RED && (r - b) / Math.max(r, 1) < NUT_SAT && n > NUT_LIGHT) || n < POCKET_DARK || (n < POCKET_RED[0] && red > POCKET_RED[1])) m0[p] = 1; }
    const core = blurF(m0, tw, th_, 1.5); for (let p = 0; p < TN; p++) core[p] = core[p] > 0.5 ? 1 : 0;
    const grown = blurF(core, tw, th_, 4), near = blurF(core, tw, th_, 2.4); const dirty = new Uint8Array(TN); let todo = new Uint8Array(TN);
    for (let p = 0; p < TN; p++) { todo[p] = grown[p] > 0.09 && zone[p] ? 1 : 0; dirty[p] = near[p] > 0.12 ? 1 : 0; }
    const offsets = []; for (const d of [26, 36, 48, 62, 80, 100, 124, 150, 180]) for (const a of [0, 180, 20, 160, 200, 340, 45, 135, 225, 315, 70, 110, 250, 290, 90, 270]) offsets.push([Math.round(d * Math.cos(a * Math.PI / 180)), Math.round(d * Math.sin(a * Math.PI / 180))]); // nearest first, along the crumb's own (horizontal) lie first
    let blobs = 0, cloned = 0, left = 0;
    for (let pass = 0; pass < 4; pass++) { const seen = new Uint8Array(TN); const fth = blurF(Float32Array.from(todo), tw, th_, 2.2); const next = new Uint8Array(TN); left = 0;
      for (let p0 = 0; p0 < TN; p0++) { if (!todo[p0] || seen[p0]) continue; const px_ = [p0]; seen[p0] = 1; // one blob, by flood fill
        for (let i = 0; i < px_.length; i++) { const p = px_[i], x = p % tw; for (const q of [p - 1, p + 1, p - tw, p + tw]) { if (q < 0 || q >= TN || seen[q] || !todo[q]) continue; if (Math.abs((q % tw) - x) > 1) continue; seen[q] = 1; px_.push(q); } }
        if (!pass) { blobs++; cloned += px_.length; }
        let best = null, bestBad = Infinity; for (const [ox, oy] of offsets) { let bad = 0; const o = oy * tw + ox; for (let i = 0; i < px_.length && bad < bestBad; i += 2) { const q = px_[i] + o; if (q < 0 || q >= TN || !deep[q] || dirty[q] || Math.abs((q % tw) - (px_[i] % tw)) !== Math.abs(ox)) bad++; } if (bad < bestBad) { bestBad = bad; best = o; if (!bad) break; } }
        for (const p of px_) { const q = p + best; if (q < 0 || q >= TN) continue; const w = ss(0.1, 0.55, fth[p]), k = ill[p] / ill[q];
          for (let c = 0; c < 3; c++) tr[p * 3 + c] = clamp8(lerp(tr[p * 3 + c], tr[q * 3 + c] * k, w)); if (dirty[q] || !deep[q]) { next[p] = 1; left++; } }
        for (const p of px_) if (!next[p]) dirty[p] = 0; }
      if (!left) break; const g2 = blurF(Float32Array.from(next), tw, th_, 2.5); todo = new Uint8Array(TN); for (let p = 0; p < TN; p++) todo[p] = g2[p] > 0.1 && zone[p] ? 1 : 0; }
    let zoneN = 0; for (let p = 0; p < TN; p++) zoneN += zone[p];
    console.log(`truffle: ${blobs} pieces of nut or caramel cloned out, ${(100 * cloned / zoneN).toFixed(1)}% of its crumb; ${left} pixels could not be given clean crumb`);
    if (PREVIEW_DIR) { fs.mkdirSync(PREVIEW_DIR, { recursive: true }); await sharp(tr, { raw: { width: tw, height: th_, channels: 3 } }).png().toFile(path.join(PREVIEW_DIR, 'truffle-cleaned.png'));
      const ov = Buffer.from(await tImg.clone().raw().toBuffer()); for (let p = 0; p < TN; p++) if (grown[p] > 0.09 && zone[p]) { ov[p * 3] = clamp8(ov[p * 3] * 0.5); ov[p * 3 + 1] = clamp8(ov[p * 3 + 1] * 0.5 + 120); ov[p * 3 + 2] = clamp8(ov[p * 3 + 2] * 0.5 + 120); }
      await sharp(ov, { raw: { width: tw, height: th_, channels: 3 } }).png().toFile(path.join(PREVIEW_DIR, 'truffle-nut-mask.png')); } }

  // ---- the crumb, re-toned at the truffle's own resolution: caramel-tan to vanilla, by a colour TRANSFER (each channel
  // scaled from the truffle's mean to ours), so the photograph's own variation of hue and its moist, sugary sparkle
  // survive. Three things are turned down on the way: the truffle's large-scale light and shade (ours is put on later),
  // its patchiness (broad differences count for CRUMB_PATCH, fine relief for CRUMB_RELIEF) and the depth of its crevices.
  const tCr = [0, 1, 2].map(() => new Float32Array(TN)), tSrc = [0, 1, 2].map(() => new Float32Array(TN));
  { const mk = Buffer.alloc(TN), lm = Buffer.alloc(TN); let n = 0, meanIll = 0; const mean = [0, 0, 0];
    for (let y = 0; y < th_; y++) for (let x = 0; x < tw; x++) { const p = y * tw + x, r = tr[p * 3], g = tr[p * 3 + 1], b = tr[p * 3 + 2]; const dx = x - TC[0], dy = y - TC[1];
      if (Math.hypot(dx, dy) < atA(riT, angIdx(Math.atan2(dy, dx))) - 4 && r - b > 58) { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b; mk[p] = 255; lm[p] = clamp8(l); meanIll += l; mean[0] += r; mean[1] += g; mean[2] += b; n++; } }
    meanIll /= n; for (let c = 0; c < 3; c++) mean[c] /= n; const mB = await blurU8(mk, tw, th_, 55), lB = await blurU8(lm, tw, th_, 55);
    const lg = [0, 1, 2].map(() => new Float32Array(TN));
    for (let p = 0; p < TN; p++) { const ill = mB[p] > 12 ? lB[p] / mB[p] * 255 : meanIll, k = Math.pow(ill / meanIll, 0.75); const lL = Math.log(Math.max(4, 0.2126 * tr[p * 3] + 0.7152 * tr[p * 3 + 1] + 0.0722 * tr[p * 3 + 2]) / (meanIll * k));
      for (let c = 0; c < 3; c++) lg[c][p] = lerp(lL, Math.log(Math.max(4, tr[p * 3 + c]) / (mean[c] * k)), CRUMB_CHROMA); } // light and shade in full, the swings of colour in part
    for (let c = 0; c < 3; c++) { const lo = blurF(lg[c], tw, th_, 5.5), gam = [1, 0.92, 0.82][c]; // a little less contrast in green and blue: paler, creamier lights
      for (let p = 0; p < TN; p++) { let d = lg[c][p] - lo[p]; d *= d < 0 ? CRUMB_HOLLOWS : CRUMB_LIGHTS; const v = CRUMB[c] * Math.exp(gam * (CRUMB_PATCH * lo[p] + CRUMB_RELIEF * d));
        tCr[c][p] = v > 222 ? 222 + 32 * (1 - Math.exp(-(v - 222) / 32)) : v; } }
    // the truffle's redder patches lean a little to pink (BLUSH)
    for (let p = 0; p < TN; p++) { const r = tr[p * 3], g = tr[p * 3 + 1]; const wb = ss(0.05, 0.2, (r - g) / Math.max(r, 1) - 0.33) * BLUSH; tCr[1][p] *= lerp(1, 0.93, wb); tCr[2][p] *= lerp(1, 0.975, wb); }
    for (let c = 0; c < 3; c++) for (let p = 0; p < TN; p++) tSrc[c][p] = tr[p * 3 + c]; }
  // bilinear samples: out[0..2] the truffle as photographed, out[3..5] its crumb re-toned
  const sampT = (xs, ys, out) => { const x0 = Math.max(0, Math.min(tw - 2, Math.floor(xs))), y0 = Math.max(0, Math.min(th_ - 2, Math.floor(ys))); const fx = Math.max(0, Math.min(1, xs - x0)), fy = Math.max(0, Math.min(1, ys - y0)); const p = y0 * tw + x0, p2 = p + tw;
    for (let c = 0; c < 3; c++) { const A = tSrc[c], B = tCr[c]; out[c] = (A[p] * (1 - fx) + A[p + 1] * fx) * (1 - fy) + (A[p2] * (1 - fx) + A[p2 + 1] * fx) * fy; out[3 + c] = (B[p] * (1 - fx) + B[p + 1] * fx) * (1 - fy) + (B[p2] * (1 - fx) + B[p2 + 1] * fx) * fy; }
    return out; };

  // ---- 2b. things indexed by angle round the pop
  const nBand = noise1D(NA, 14, 21, true), nNeck = noise1D(NA, 2.2, 22, true), nNeck2 = noise1D(NA, 7, 23, true);
  const prA = new Float32Array(NA), neckA = new Float32Array(NA), chocA = new Float32Array(NA), chipA = new Float32Array(NA);
  for (let a = 0; a < NA; a++) { const th = a / NA * 2 * Math.PI, c = Math.cos(th), s = Math.sin(th); const pr = polAt(Math.atan2(s, -c)) * S2; prA[a] = pr;
    const at = (rr, arr) => { const u = Math.round(CX + c * rr), v = Math.round(CY + s * rr); return u >= 0 && u < W && v >= 0 && v < H ? arr[v * W + u] : 0; };
    neckA[a] = at(pr + 5, matte); // 1 where the neck's coating carries on below the ball
    chocA[a] = Math.max(at(pr - 7, wChocA), at(pr - 11, wChocA)); } // 1 where a drizzle stroke runs over the limb
  const neckS = smoothCirc(neckA, 2), chocS = smoothCirc(chocA, 4); // (smoothed: the cap of chocolate tapers out at both ends)
  { const r = rng(55); for (let n = 0; n < 4; n++) { const a0 = (0.36 + 0.34 * (n + r() * 0.8) / 4) * NA, dep = 1.6 + r() * 1.4, wd = 0.9 + r() * 0.9; for (let a = 0; a < NA; a++) { const d = a - a0; chipA[a] = Math.max(chipA[a], dep * Math.exp(-d * d / (2 * wd * wd))); } } } // micro-chips in the cut rim, lower left to upper left
  // the coating's thickness: BAND on the sides and top, pooled at the bottom, and a fillet where it ran down the stick
  const xSL = STICK_XC - STICK_HW, xSR = STICK_XC + STICK_HW, RC = 8; // the stick's edges on the canvas; corner radius of its end
  const bandT = (a, X, sd) => BAND + 2.4 * nBand[Math.floor(a) % NA] + BAND_POOL * ss(0.4, 1, sd) + 15 * ss(0.75, 0.97, sd) * Math.exp(-Math.max(0, xSL - X, X - xSR) / 20);
  // the seam: where the standing half begins. A hair left of SEAM, wavy, with two or three chips (never right of SEAM).
  const eY = new Float32Array(H), nSeam = noise1D(H, 7, 31), nSeam2 = noise1D(H, 1.6, 32);
  { for (let y = 0; y < H; y++) eY[y] = 3.2 + 1.5 * nSeam[y] + 0.2 * nSeam2[y]; const r = rng(66);
    for (const [y0, len, to] of [[232, 9, 0], [611, 6, 0.2], [768, 11, 0], [352, 7, 6.2], [690, 5, 5.6], [152, 5, 0], [189, 4, 7.6], [276, 6, 8.2]]) for (let y = y0 - 14; y <= y0 + 14; y++) { const k = 1 - ss(len / 2, len / 2 + 2.2 + r() * 0.6, Math.abs(y - y0)); eY[y] = lerp(eY[y], to, k); }
    for (let y = 0; y < H; y++) eY[y] = Math.max(0, Math.min(8.5, eY[y])); }
  const seamX = (Y) => SEAM - eY[Y];

  // ---- 2c. random fields over the box (zero mean, unit variance; the number is the size of the feature)
  const nClumpA = noiseField(BW, BH, 7, 12), nClumpB = noiseField(BW, BH, 24, 13), nFine = noiseField(BW, BH, 0.7, 15), nRag = noiseField(BW, BH, 2.2, 16);
  const nWob = noiseField(BW, BH, 16, 17);
  // the real coating's speckle and grain, from a clean patch of the exterior (shading divided out), for the drawn
  // pieces of coating (the plug round the stick's tip)
  const shellD = new Float32Array(BN * 3);
  { const P = { x: 250, y: 560, w: 230, h: 210 }; const tri = (n, w) => { const m = n % (2 * w - 2); return m < w ? m : 2 * w - 2 - m; };
    for (let c = 0; c < 3; c++) { const ch = new Float32Array(P.w * P.h); for (let j = 0; j < P.h; j++) for (let i = 0; i < P.w; i++) ch[j * P.w + i] = ext[((P.y + j) * W + P.x + i) * 3 + c];
      const lo = blurF(ch, P.w, P.h, 9);
      for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const p = tri(j + 23, P.h) * P.w + tri(i + 61, P.w); shellD[(j * BW + i) * 3 + c] = ch[p] / Math.max(1, lo[p]); } } }
  const sP = new Float32Array(W * 3); // the stick's profile, smoothed across so no column streaks
  for (let u = 2; u < W - 2; u++) for (let c = 0; c < 3; c++) sP[u * 3 + c] = (stickP[(u - 2) * 3 + c] + 4 * stickP[(u - 1) * 3 + c] + 6 * stickP[u * 3 + c] + 4 * stickP[(u + 1) * 3 + c] + stickP[(u + 2) * 3 + c]) / 16;
  // Inside the ball the stick lies against crumb, not against the dark page, standing proud of the face: the photographed
  // stick's own paper colour (its brightest column), a flat, warm paper white.
  const paper = [0, 0, 0]; { let pk = 0; for (let u = Math.round(xSL); u <= Math.round(xSR); u++) if (sP[u * 3] > pk) { pk = sP[u * 3]; for (let c = 0; c < 3; c++) paper[c] = sP[u * 3 + c] * keyFall(rxA[u], R); } }
  // Shaded as pop-09's was: flat paper, no highlight, a touch darker at its left edge and rolling off gently over its right
  // half to about three quarters at the right edge (measured on pop-09: about 219 in the middle, 150 at the right edge). A fuller
  // cylinder's light, with a highlight and a deep far edge, read as grey plastic or metal beside the pale crumb.
  const stickShade = (X) => { const t = Math.max(-1, Math.min(1, (X - STICK_XC) / STICK_HW));
    return 0.965 * (1 - 0.05 * ss(0.6, 1, -t) - 0.27 * ss(-0.1, 1.05, t)); };

  // ---- 2d. layer 1: the graft. Crumb and coating from the truffle, warped from its outline to the pop's.
  const fc = new Float32Array(BN * 3), Wsh = new Float32Array(BN), inFace = new Uint8Array(BN), smp = new Float32Array(6);
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) {
    const X = i + BX0, Y = j + BY0, q = j * BW + i; const dx = X - CX, dy = Y - CY, r = Math.hypot(dx, dy), th = Math.atan2(dy, dx), a = angIdx(th), pr = atA(prA, a); if (r > pr + 4) continue;
    inFace[q] = 1; const sd = dy / Math.max(r, 1), T = bandT(a, X, sd), rb = pr - T, ri = atA(riT, a), ro = atA(roT, a), ts = ro - ri, d = r - rb;
    // radius in the truffle. Crumb: scaled to fit. Coating: a truffle's is about half as thick as a cake pop's, so its inner
    // part, with the real ragged contact against the crumb, is taken 1:1 and the rest of our band carries on from it:
    // the same brightness as the truffle's coating has on that ray, with the grain of the pop's own coating.
    let rt, kSyn = 0; const tsr = Math.max(4, Math.min(ts - 2, T)); if (d < 0) rt = r * ri / rb; else { rt = ri + Math.min(d, tsr); kSyn = ss(tsr * 0.4, tsr * 0.9, d); }
    sampT(TC[0] + Math.cos(th) * rt, TC[1] + Math.sin(th) * rt, smp); const sr = smp[0], sg = smp[1], sb = smp[2], lum = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
    // coating or crumb? the truffle's coating is white chocolate: light and barely coloured (a smear of crumb on it still counts), and only near the rim
    let ws = (1 - ss(0.2, 0.36, (sr - sb) / Math.max(sr, 1))) * ss(135, 165, lum) * ss(ri - 18, ri - 7, rt); if (d > 0) { const rg = X > xSR ? 2.1 : 1, t0 = tsr * 0.5 + (X > xSR ? 3 : 0) - rg * (2.2 * nRag[q] + 3 * nClumpA[q]) - 2.5 * nWob[q]; ws = Math.max(ws, ss(t0, t0 + 2.4, d)); } // (right of the stick the truffle's contact is plain: more of our own raggedness there) // (where the truffle gives no clear contact, ours is still ragged)
    // (the real coating's light and shade is clamped: a crumb or a fleck of cocoa on it stays a mark, not a hole)
    // (the band is one smooth set coating: mostly our own even tone with a little of the pop's grain; the truffle's own
    // light and shade, which carried smears of crumb and read as blotches, only in a fifth of it next to the contact)
    const lf = 1 + 0.012 * nClumpB[q] + 0.008 * nClumpA[q], real = shellTone(lum) * lf, syn = shellTone(atA(rayLum, a)) * lf * (1 + 0.008 * nFine[q] + 0.006 * nWob[q]) * (1 + 0.02 * (d / T - 0.5));
    const kS = Math.max(kSyn, 0.8); for (let c = 0; c < 3; c++) fc[q * 3 + c] = lerp(smp[3 + c], SHELL_SEC[c] * lerp(real, syn, kS) * Math.pow(shellD[q * 3 + c], 0.45), ws); Wsh[q] = ws;
  }

  // ---- 2d+. funfetti: the sprinkles baked through the crumb. Funfetti is vanilla cake with sprinkles in the batter; crumbled
  // and kneaded for a cake pop they are broken up and scattered, so they show as sparse small flecks and short rods in the
  // guide's funfetti colours (SPRINKLES, scripts/flavour-style.mjs), turned every which way, some a little bled into the crumb
  // round them (the colour runs in the oven), some lying deeper and paler. They go in here, before the face is lit, softened and
  // grained, so they take the same light, blur and moisture as the crumb, and keep the crumb's own relief across them. Only on
  // crumb: never on the coating band, the plug or the stick (all drawn over this, and the sprinkles are kept clear of them).
  //   n how many;  rod the share that are rods (the rest flecks);  len a rod's length, wid its width (px);  gap the least
  //   distance between two;  bled the share with a soft halo of colour, bleed how strong that is;  chroma how much of the
  //   sprinkle's own colour shows (the rest is the crumb's; baked and seen through crumb they are a little muted). Here and there a
  //   grain of crumb lies over a sprinkle and breaks it (nOcc), so they are not all whole, clean-edged shapes laid on top.
  //   bold the share drawn bolder, so the colour still carries on a phone (about 300 px): longer (boldLen), a little wider,
  //   fully coloured and more saturated (boldSat), never lying deep; yellow then a deeper gold (BOLD_YELLOW), which separates
  //   from cream where the pale one hardly does. The rest stay as they are, fainter, for depth.
  const SPR = { n: 210, rod: 0.55, len: [5, 13], wid: [3.2, 4.6], gap: 8, bled: 0.45, bleed: 0.4, chroma: [0.85, 1], bold: 0.34, boldLen: 1.3, boldWid: 1.12, boldSat: 1.3, seed: 1712 };
  const BOLD_YELLOW = [246, 178, 18];
  { const r = rng(SPR.seed), lumF = new Float32Array(BN), nOcc = noiseField(BW, BH, 1.8, 19);
    for (let q = 0; q < BN; q++) lumF[q] = 0.2126 * fc[q * 3] + 0.7152 * fc[q * 3 + 1] + 0.0722 * fc[q * 3 + 2];
    const lumLo = blurF(lumF, BW, BH, 3.5); const placed = []; let tries = 0;
    while (placed.length < SPR.n && tries++ < SPR.n * 60) {
      const X = BX0 + r() * BW, Y = BY0 + r() * BH, i0 = Math.round(X) - BX0, j0 = Math.round(Y) - BY0; if (i0 < 0 || j0 < 0 || i0 >= BW || j0 >= BH || !inFace[j0 * BW + i0]) continue;
      const dx = X - CX, dy = Y - CY, rr = Math.hypot(dx, dy), a = angIdx(Math.atan2(dy, dx)); if (rr > atA(prA, a) - bandT(a, X, dy / Math.max(rr, 1)) - 9) continue; // clear of the band
      if (X > xSL - 12 && X < xSR + 12 && Y > STICK_TIP_Y - 28) continue; // and of the stick and its plug
      if (X > seamX(Math.round(Y)) - 3) continue;
      if (placed.some(([x, y]) => (x - X) ** 2 + (y - Y) ** 2 < SPR.gap * SPR.gap)) continue;
      const rod = r() < SPR.rod, len = rod ? lerp(SPR.len[0], SPR.len[1], r()) : r() * 1.6, wid = lerp(SPR.wid[0], SPR.wid[1], r()) * (rod ? 1 : 1.12), th = r() * Math.PI;
      const col = SPRINKLES[Math.floor(r() * SPRINKLES.length)], chroma = lerp(SPR.chroma[0], SPR.chroma[1], r()), deep = r() < 0.25 ? 0.55 + 0.25 * r() : 0.9 + 0.1 * r(), bleed = r() < SPR.bled ? SPR.bleed * (0.5 + 0.5 * r()) : 0;
      if (r() < SPR.bold) { // (a separate draw, so the others keep their places and looks)
        const c0 = col[1] > 190 && col[2] < 80 ? BOLD_YELLOW : col, l = (c0[0] + c0[1] + c0[2]) / 3;
        placed.push([X, Y, len * SPR.boldLen, wid * SPR.boldWid, th, c0.map((v) => Math.max(0, Math.min(255, l + (v - l) * SPR.boldSat))), 1, 1, bleed]); }
      else placed.push([X, Y, len, wid, th, col, chroma, deep, bleed]); }
    for (const [X0, Y0, len, wid, th, col, chroma, deep, bleed] of placed) { const c = Math.cos(th), s = Math.sin(th), ext_ = len / 2 + wid + 7;
      for (let Y = Math.floor(Y0 - ext_); Y <= Y0 + ext_; Y++) for (let X = Math.floor(X0 - ext_); X <= X0 + ext_; X++) { const i = X - BX0, j = Y - BY0; if (i < 0 || j < 0 || i >= BW || j >= BH) continue; const q = j * BW + i; if (!inFace[q]) continue;
        const cw = (1 - Wsh[q]); if (cw <= 0) continue;
        const u = (X - X0) * c + (Y - Y0) * s, v = -(X - X0) * s + (Y - Y0) * c, du = Math.max(0, Math.abs(u) - len / 2), d = Math.hypot(du, v) - wid / 2 + 0.35 * nRag[q]; // distance outside the rod, its edge a little uneven
        const cov = (1 - ss(-0.6, 0.6, d)) * deep * (1 - ss(1.0, 1.6, nOcc[q])), halo = bleed * Math.exp(-(Math.max(0, d) ** 2) / 11) * (1 - cov);
        const k = Math.min(1, cov + halo) * cw; if (k <= 0.002) continue;
        const rel = Math.max(0.8, Math.min(1.2, lumF[q] / Math.max(1, lumLo[q]))), tone = Math.pow(rel, 0.9) * (1 + 0.04 * nFine[q]); // the crumb's relief, across the sprinkle too
        for (let ch = 0; ch < 3; ch++) { const crumbC = fc[q * 3 + ch], sprC = lerp(lumLo[q] / 200 * CRUMB[ch], col[ch], chroma) * tone; fc[q * 3 + ch] = lerp(crumbC, sprC, k); } } }
    console.log(`funfetti: ${placed.length} bits of sprinkle in the crumb`); }

  // ---- 2e. layer 2: the plug of set coating round the stick's tip (the stick is dipped in coating before it goes
  // in)
  const plug = new Float32Array(BN);
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const X = i + BX0, Y = j + BY0, q = j * BW + i; if (!inFace[q] || X < xSL - 30 || X > xSR + 30 || Y < STICK_TIP_Y - 50 || Y > STICK_TIP_Y + 130) continue;
    const down = Y - STICK_TIP_Y, rag = nRag[q] + 0.6 * nClumpA[q];
    // (small and neat: a low dome just over the end of the stick, a few px wider than it, and a short even run down each side)
    const ea = STICK_HW + 6, eb = 17, ex = (X - STICK_XC) / ea, ey = (Y - (STICK_TIP_Y + 2)) / (Y < STICK_TIP_Y + 2 ? eb : 8);
    const cap = 1 - ss(0.9, 1.04, ex * ex + ey * ey + 0.02 * rag);
    const wl = 5.5 * Math.pow(Math.max(0, 1 - down / 26), 0.8), wr = 5 * Math.pow(Math.max(0, 1 - down / 22), 0.8);
    const sideL = down > -4 && X < xSL + 3 ? ss(-0.8, 0.8, wl - (xSL - X) + 0.3 * rag) * ss(0.2, 1.4, wl) : 0, sideR = down > -4 && X > xSR - 3 ? ss(-0.8, 0.8, wr - (X - xSR) + 0.3 * rag) * ss(0.2, 1.4, wr) : 0;
    const k = Math.max(cap, sideL, sideR); if (k <= 0) continue; plug[q] = k;
    // set coating, shaded as a dome lit from the upper left (its top-left brighter, its lower right in shade)
    const m = (1 + 0.008 * nFine[q]) * (1 + 0.16 * Math.max(-1, Math.min(1, -(0.62 * ex + 0.78 * ey) * 0.9))) * (1 - 0.2 * ss(0.35, 1, ex * ex + ey * ey)) * 0.94;
    for (let c = 0; c < 3; c++) fc[q * 3 + c] = lerp(fc[q * 3 + c], SHELL_SEC[c] * m * Math.pow(shellD[q * 3 + c], 0.45), k); Wsh[q] = Math.max(Wsh[q] * (1 - k), k); }

  // ---- 2f. where crumb meets coating: the crumb is pressed denser there and sits a hair lower, so a thin darker
  // line follows the real, ragged contact. Then the drizzle in section, a few loose crumbs, the outer arris.
  { const wb1 = blurF(Wsh, BW, BH, 1.3), wb2 = blurF(Wsh, BW, BH, 3.2); const r = rng(88);
    for (let q = 0; q < BN; q++) { if (!inFace[q]) continue; const cr_ = 1 - Wsh[q]; const k = 1 - cr_ * (0.13 * ss(0.03, 0.45, wb1[q]) + 0.105 * ss(0.015, 0.4, wb2[q])); fc[q * 3] *= k; fc[q * 3 + 1] *= k * (1 - 0.02 * cr_ * ss(0.02, 0.4, wb2[q])); fc[q * 3 + 2] *= k * (1 - 0.06 * cr_ * ss(0.02, 0.4, wb2[q]));
      const kc = 1 - 0.07 * Wsh[q] * ss(0.96, 0.62, wb1[q]); fc[q * 3] *= kc; fc[q * 3 + 1] *= kc; fc[q * 3 + 2] *= kc; } // and a faint darker line on the coating's side of the contact
    // the coating is full of small dark specks (seeds), outside and so also in section: a handful through the band, one or two in the plug
    { const rs = rng(303), spk = new Float32Array(BN); const put = (x0, y0, sz, amp) => { for (let Y = Math.floor(y0 - 8); Y <= y0 + 8; Y++) for (let X = Math.floor(x0 - 8); X <= x0 + 8; X++) { const i = X - BX0, j = Y - BY0; if (i < 0 || j < 0 || i >= BW || j >= BH) continue; const dd = ((X - x0) * (X - x0) + (Y - y0) * (Y - y0)) / (sz * sz); spk[j * BW + i] += amp * Math.exp(-dd / 2); } };
      for (let n = 0; n < SEED_N; n++) { const a = (0.262 + 0.48 * (n + rs()) / SEED_N) * NA, th = a / NA * 2 * Math.PI, pr = atA(prA, a), T = bandT(a, 0, Math.sin(th)), rr = pr - 5 - rs() * (T - 11); put(CX + Math.cos(th) * rr, CY + Math.sin(th) * rr, 0.9 + rs() * 1.3, 0.75 + rs() * 0.5); }
      put(STICK_XC - 14, STICK_TIP_Y - 5, 1.0, 0.9);
      for (let q = 0; q < BN; q++) { if (spk[q] < 0.05 || !inFace[q]) continue; const k = Math.min(0.82, ss(0.25, 0.9, spk[q] * (1 + 0.3 * nRag[q]))) * ss(0.5, 0.9, Wsh[q]), halo = 1 - 0.06 * Math.min(1, spk[q] * 2) * Wsh[q];
        fc[q * 3] = lerp(fc[q * 3] * halo, SEED[0], k); fc[q * 3 + 1] = lerp(fc[q * 3 + 1] * halo, SEED[1], k); fc[q * 3 + 2] = lerp(fc[q * 3 + 2] * halo, SEED[2], k); } }
    // loose crumbs the knife left on the coating: small, each with a breath of shadow on its lower right
    const crumbs = []; for (let n = 0; n < 9; n++) { const a = (0.27 + 0.47 * r()) * NA, pr = atA(prA, a), th = a / NA * 2 * Math.PI, rr = pr - 5 - r() * 17; crumbs.push([CX + Math.cos(th) * rr, CY + Math.sin(th) * rr, 1.1 + r() * 1.5, r() * Math.PI, 1 + r() * 0.9]); }
    for (const [x0, y0, sz, th, el] of crumbs) { const c = Math.cos(th), s = Math.sin(th);
      for (let Y = Math.floor(y0 - 9); Y <= y0 + 10; Y++) for (let X = Math.floor(x0 - 9); X <= x0 + 10; X++) { const i = X - BX0, j = Y - BY0; if (i < 0 || j < 0 || i >= BW || j >= BH) continue; const q = j * BW + i; if (!inFace[q]) continue;
        const f = (dx, dy) => { const u = (dx * c + dy * s) / (sz * el), v = (-dx * s + dy * c) / sz; return Math.exp(-(u * u + v * v) / 2); };
        const sh = 0.2 * ss(0.3, 0.8, f(X - x0 - 1.4, Y - y0 - 1.6)), k = ss(0.45, 0.75, f(X - x0, Y - y0) * (1 + 0.3 * nRag[q])), tone = 1 + 0.07 * nFine[q];
        for (let ch = 0; ch < 3; ch++) fc[q * 3 + ch] = lerp(fc[q * 3 + ch] * (1 - sh), CRUMB[ch] * tone * (ch === 2 ? 0.97 : 1.01), k); } }
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const q = j * BW + i; if (!inFace[q]) continue; const X = i + BX0, Y = j + BY0, dx = X - CX, dy = Y - CY, r_ = Math.hypot(dx, dy), a = angIdx(Math.atan2(dy, dx)), prE = atA(prA, a) - atA(chipA, a);
      // drizzle seen in section: a cap of dark chocolate on the coating where a stroke runs over the limb, 5 to 7 px
      // thick, its lower edge soft where it set into the coating
      const capT = (6.8 + 0.9 * nWob[q]) * ss(0.12, 0.8, atA(chocS, a)); if (capT > 0.4) { const k = ss(-2.4, 1.0, r_ - (prE - capT) + 0.7 * nRag[q]); const m = (1 + 0.06 * nClumpA[q]) * (1 + 0.1 * ss(prE - capT, prE - capT + 3, r_) - 0.1); fc[q * 3] = lerp(fc[q * 3], 96 * m, k); fc[q * 3 + 1] = lerp(fc[q * 3 + 1], 60 * m, k); fc[q * 3 + 2] = lerp(fc[q * 3 + 2], 44 * m, k); }
      const arris = 1 + 0.055 * ss(prE - 3.2, prE - 1, r_); fc[q * 3] *= arris; fc[q * 3 + 1] *= arris; fc[q * 3 + 2] *= arris; } }

  // ---- 2g. layer 3: the stick. A paper cylinder lying half in its channel, standing proud of the face by its own
  // radius: a faint contact shadow and butter-darkened crumb along both sides, a faint cast shadow (kept light: darker, it read as a grey smudge) on the side away from
  // the key, then the paper itself, from the photographed stick's own profile.
  const stickCov = new Float32Array(BN), wandL = noise1D(H, 22, 41), wandR = noise1D(H, 26, 42);
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const X = i + BX0, Y = j + BY0, q = j * BW + i; if (!inFace[q] || X < xSL - 40 || X > xSR + 40 || Y < STICK_TIP_Y - 30) continue;
    const down = Y - STICK_TIP_Y, px_ = Math.max(xSL + 0.25 * wandL[Y] - X, X - xSR - 0.25 * wandR[Y]), py_ = -down; // distance outside the stick: a rectangle with a slightly rounded end, its two edges wandering by a pixel
    const dOut = (px_ <= -RC || py_ <= -RC) ? Math.max(px_, py_) : Math.hypot(px_ + RC, py_ + RC) - RC;
    // crumb laps over the paper's edge here and there, and in three places on the left by 4 to 8 px: the edge is not ruled
    const lap = 0; // (straight, clean edges: crumb lapping over the paper read as a ragged, torn bar)
    const dd = Math.max(0, dOut + lap);
    const dR = X - xSR, cast = dR > 0 ? 0.07 * (1 - ss(0.5, 6, dR + 0.6 * nWob[q])) * ss(-4, 7, down - 1.26 * dR) : 0; // the key is upper left: the shadow falls right and down
    // (no dark line where the plug of coating meets the paper's end: the plug laps over it; and crumb lying ON the paper is not in the paper's shadow)
    const onTop = dOut < 0 ? 0.35 : 1, noLine = 1 - 0.92 * plug[q] * ss(34, 14, down);
    const occ = (1 - 0.14 * onTop * noLine * Math.exp(-dd / 1.6)) * (1 - 0.03 * onTop * noLine * Math.exp(-dd / 5)) * (1 - cast), grease = 0.055 * Math.exp(-dd / 8) * (1 - Wsh[q]);
    const c0 = fc[q * 3], c1 = fc[q * 3 + 1], c2 = fc[q * 3 + 2]; // what lies here under the stick: real crumb (or the plug), kept for the bits that cling to the paper
    fc[q * 3] *= occ; fc[q * 3 + 1] *= occ * (1 - 0.3 * grease); fc[q * 3 + 2] *= occ * (1 - grease);
    // the plug laps a few uneven pixels over the paper's end, and throws a soft shadow on the paper below its edge
    // (its lower edge is not a line: below the solid lap it thins into a translucent film, a few pixels to a dozen long)
    const lapP = Math.max(3, Math.min(7, 5 + 0.8 * nWob[q])), dn = down + 0.3 * nRag[q];
    const over = (1 - ss(lapP - 1.1, lapP + 1.1, dn)) * ss(0.2, 0.6, plug[q]);
    const cov = ss(-0.8, 0.8, -(dOut + lap)) * (1 - over); if (cov <= 0) continue; stickCov[q] = cov;
    const ks = stickShade(X) * (1.0 - 0.05 * Math.min(1, down / 460)) * (1 + 0.006 * nClumpB[q]) * (1 - 0.07 * Math.exp(-Math.max(0, down - lapP) / 3.6) * ss(0.1, 0.5, plug[q] + over)), fl = faceLight(X, Y); // as bright as the stick below the neck, a touch less towards the bottom; the plug's shadow under its edge
    const rim = 1 - 0.07 * Math.exp(-Math.max(0, -dOut) / 1.1) * (1 - plug[q]); // a thin darker edge where the paper turns into its channel
    let pr_ = paper[0] * ks * rim, pg_ = paper[1] * ks * rim, pb_ = paper[2] * ks * rim;
    // butter has soaked into the paper where crumb lies against it, in patches: a touch darker and warmer near both edges
    const eIn = Math.min(X - xSL, xSR - X), soak = ss(-0.3, 1.1, nClumpB[q] + 0.5 * nWob[q]) * Math.exp(-Math.max(0, eIn) / 10) * ss(0, 30, down);
    pr_ *= 1 - 0.035 * soak; pg_ *= 1 - 0.06 * soak; pb_ *= 1 - 0.13 * soak;
    // and a few crumbs still cling to it along the channel: the real crumb underneath showing through
    const cl = 0.25 * ss(1.55 - 1.1 * Math.exp(-Math.max(0, eIn) / 5), 2.2, nClumpA[q] + 0.7 * nRag[q]) * (1 - ss(7, 16, eIn)) * ss(4, 20, down) * (1 - plug[q]);
    pr_ = lerp(pr_, c0 * 0.96 * fl, cl); pg_ = lerp(pg_, c1 * 0.96 * fl, cl); pb_ = lerp(pb_, c2 * 0.96 * fl, cl);
    // (stored divided by the face's light, which the whole face is multiplied by further down)
    fc[q * 3] = lerp(fc[q * 3], pr_ / fl, cov); fc[q * 3 + 1] = lerp(fc[q * 3 + 1], pg_ / fl, cov); fc[q * 3 + 2] = lerp(fc[q * 3 + 2], pb_ / fl, cov); }

  // ---- 2h. light. The face sits a full radius behind the front of the standing half, so next to the seam it is in that
  // half's shade: about 16% darker at the seam, a soft falloff over 40 to 80 px (no bright edge: that made the face look
  // raised; no short dark one: that read as a hard line). The crumb is also a little shaded where the coating band rises round it.
  const bandOcc = new Float32Array(BN); { const wbB = blurF(Float32Array.from(Wsh, (v, q) => (inFace[q] ? v : 1)), BW, BH, 11);
    for (let q = 0; q < BN; q++) bandOcc[q] = 1 - 0.1 * (1 - Wsh[q]) * (1 - stickCov[q]) * ss(0.03, 0.45, wbB[q]); }
  // And a trace of the standing half's pink thrown back onto the face beside it.
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const q = j * BW + i; if (!inFace[q]) continue; const X = i + BX0, Y = j + BY0; const ds = Math.max(0, seamX(Y) - X);
    const light = faceLight(X, Y) * (1 - 0.1 * Math.exp(-ds / 12) - 0.06 * Math.exp(-ds / 40)) * bandOcc[q], bounce = 0.03 * Math.exp(-ds / 30);
    fc[q * 3] *= light * (1 + 0.2 * bounce); fc[q * 3 + 1] *= light * (1 - 0.75 * bounce); fc[q * 3 + 2] *= light * (1 - 0.3 * bounce); }

  // ---- 2j. match the photograph: its softness, then its grain
  for (let c = 0; c < 3; c++) { const ch = new Float32Array(BN); for (let q = 0; q < BN; q++) ch[q] = fc[q * 3 + c]; const b = blurF(ch, BW, BH, SOFT); for (let q = 0; q < BN; q++) fc[q * 3 + c] = b[q]; }
  // Moisture. A kneaded crumb is damp: (1) a light sharpen brings its grain back up after the blur; (2) it is not one even
  // tone but drifts a few percent over 60 to 120 px; (3) sparse pin-points of light sit on the grains that face the key.
  // All three are tone only, the same in every channel: nothing here can turn into a fleck of nut or a pocket of caramel.
  { const crumbW = blurF(Float32Array.from(Wsh, (v, q) => (inFace[q] ? (1 - v) * (1 - stickCov[q]) * (1 - plug[q]) : 0)), BW, BH, SOFT);
    const lum = new Float32Array(BN); for (let q = 0; q < BN; q++) lum[q] = 0.2126 * fc[q * 3] + 0.7152 * fc[q * 3 + 1] + 0.0722 * fc[q * 3 + 2];
    const l06 = blurF(lum, BW, BH, 0.6), l25 = blurF(lum, BW, BH, 2.5);
    const DS = 8, w8 = Math.ceil(BW / DS) + 2, h8 = Math.ceil(BH / DS) + 2, n8 = noiseField(w8, h8, 4.2, 517); // the slow drift, made at an eighth of the size and enlarged
    const slow = (i, j) => { const x = i / DS, y = j / DS, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, p = y0 * w8 + x0; return (n8[p] * (1 - fx) + n8[p + 1] * fx) * (1 - fy) + (n8[p + w8] * (1 - fx) + n8[p + w8 + 1] * fx) * fy; };
    const rs = rng(616);
    for (let q = 0; q < BN; q++) { if (!inFace[q]) { rs(); rs(); continue; } const w = crumbW[q], L = Math.max(1, lum[q]);
      let k = 1 + CRUMB_SHARP * (lum[q] - l06[q]) / L * (0.35 + 0.65 * w); // (1), lighter on the band and the paper
      k *= 1 + w * CRUMB_DRIFT * Math.max(-2, Math.min(2, slow(q % BW, (q / BW) | 0))); // (2)
      const u1 = rs(), u2 = rs(); if (u1 < 0.02 && w > 0.5) k *= 1 + (0.055 + 0.04 * u2) * ss(0.004, 0.03, (lum[q] - l25[q]) / L) * w; // (3): one pixel in fifty, only on a grain that already catches the light
      fc[q * 3] *= k; fc[q * 3 + 1] *= k; fc[q * 3 + 2] *= k; } }
  // the paper's tooth and wrap line go on after the blur, as crisp as they are on the stick below the neck
  { const sc = blurF(stickCov, BW, BH, SOFT); for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const q = j * BW + i; if (sc[q] < 0.02) continue; const X = i + BX0, Y = j + BY0, t = tooth[Y * W + X], m = 1 + sc[q] * (paperMark(X, Y) - 1 + (STICK_TOOTH - 1) * t + 0.007 * nFine[q]); fc[q * 3] *= m; fc[q * 3 + 1] *= m; fc[q * 3 + 2] *= m; } }

  // ---- 2k. into the picture. The face replaces the exterior left of the (wavy) seam, inside the ball's outline. Along
  // the neck the cut stops on a broken edge of the coating that carries on down the stick: uneven, a few pixels above
  // the ball's outline, with a light arris and the stick and crumb dipping into shadow behind it.
  const gr = rng(4242);
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const q = j * BW + i; if (!inFace[q]) continue; const X = i + BX0, Y = j + BY0, Q = Y * W + X; const dx = X - CX, dy = Y - CY, r_ = Math.hypot(dx, dy), a = angIdx(Math.atan2(dy, dx)), pr = atA(prA, a), nk = atA(neckS, a);
    let cover = ss(-1.2, 1.2, seamX(Y) - 1 - X); let R_ = fc[q * 3], G_ = fc[q * 3 + 1], B_ = fc[q * 3 + 2];
    if (nk > 0.02) { const a0 = Math.floor(a) % NA, re = pr - nk * Math.max(1.2, 3.4 + 2.4 * nNeck[a0] + 2.2 * nNeck2[a0]); // the broken edge
      const dE = re - r_; cover *= ss(-0.7, 0.7, dE);
      const dip = 1 - nk * 0.3 * Math.exp(-Math.max(0, dE - 1.5) / 2.2); R_ *= dip; G_ *= dip; B_ *= dip; // 1 to 2 px of shadow behind the edge
      const ar = nk * ss(2.6, 1.2, dE) * 0.85; if (ar > 0) { const ux = dx / r_, uy = dy / r_, e = (Math.round(Y + uy * (dE + 3.5)) * W + Math.round(X + ux * (dE + 3.5))) * 3; // the arris: the coating just below, lit
        R_ = lerp(R_, Math.min(255, ext[e] * 1.1), ar); G_ = lerp(G_, Math.min(255, ext[e + 1] * 1.1), ar); B_ = lerp(B_, Math.min(255, ext[e + 2] * 1.1), ar); } }
    if (cover <= 0.003) continue;
    const g = 1 + (gr() + gr() + gr() - 1.5) * GRAIN;
    opn[Q * 3] = lerp(ext[Q * 3], R_ * g, cover); opn[Q * 3 + 1] = lerp(ext[Q * 3 + 1], G_ * g, cover); opn[Q * 3 + 2] = lerp(ext[Q * 3 + 2], B_ * g, cover);
    const chip = atA(chipA, a); if (chip > 0.3) alphaOpen[Q] *= 1 - ss(-0.9, 0.9, r_ - (pr - chip));
    cutMask[Q] = 1; }

  // ---- label anchors (canvas pixels): clean crumb clear of the stick; the middle of the coating on the lower left; a drizzle stroke on the intact half
  anchors.core = [300, 480];
  { const a = angIdx(155 * Math.PI / 180), pr = atA(prA, a), T = bandT(a, 0, Math.sin(155 * Math.PI / 180)), rr = pr - T / 2; anchors.shell = [CX + Math.cos(155 * Math.PI / 180) * rr, CY + Math.sin(155 * Math.PI / 180) * rr]; anchors.shellThickness = [bandT(angIdx(Math.PI), 0, 0), bandT(angIdx(Math.PI * 0.62), 0, Math.sin(Math.PI * 0.62))]; }
  anchors.stick = [xSL, xSR];
}

// ═════════════════════════════ 3. OUTPUT ═════════════════════════════
// Bake the page colour into the shadows: c + page * (1 - max(c)/255) * LIFT, as scripts/flavour-pops.mjs does for the guide's
// pops (the hand-made ones carried max(r,g,b) as alpha, which on #1F0D17 is LIFT 1). The pop stays OPAQUE inside its
// outline, which the cut-away needs: "whole" must fully cover the cut face underneath it.
function finish(f32, al) {
  const out = Buffer.alloc(N * 4);
  for (let q = 0; q < N; q++) { const a = al[q]; if (a <= 0.004) continue; const o = q * 3; const r = f32[o], g = f32[o + 1], b = f32[o + 2];
    const k = (1 - Math.min(255, Math.max(r, g, b)) / 255) * LIFT;
    out[q * 4] = clamp8(r + PAGE[0] * k); out[q * 4 + 1] = clamp8(g + PAGE[1] * k); out[q * 4 + 2] = clamp8(b + PAGE[2] * k); out[q * 4 + 3] = clamp8(a * 255); }
  return out;
}
const HW = W / 2, HH = H / 2;
const raw = { raw: { width: W, height: H, channels: 4 } }, rawHalf = { raw: { width: HW, height: HH, channels: 4 } };
const wholeBuf = finish(ext, alpha), openBuf = finish(opn, alphaOpen);
// half-size copies. cutHalf = the half-size pixels a cut pixel can reach through the resize kernel; everywhere
// else the open picture is the whole picture, sample for sample.
const half = async (buf) => sharp(buf, raw).resize(HW, HH, { kernel: 'lanczos3' }).raw().toBuffer();
const wholeHalf = await half(wholeBuf), openHalfRaw = await half(openBuf);
const cutHalf = new Uint8Array(HW * HH);
for (let v = 0; v < HH; v++) for (let u = 0; u <= SEAM / 2 + 4 && u < HW; u++) { let hit = 0;
  for (let y = Math.max(0, 2 * v - 6); y <= Math.min(H - 1, 2 * v + 7) && !hit; y++) for (let x = Math.max(0, 2 * u - 6); x <= Math.min(W - 1, 2 * u + 7); x++) if (cutMask[y * W + x]) { hit = 1; break; }
  cutHalf[v * HW + u] = hit; }
const openHalf = Buffer.from(wholeHalf);
for (let p = 0; p < HW * HH; p++) if (cutHalf[p]) openHalfRaw.copy(openHalf, p * 4, p * 4, p * 4 + 4);
{ let pre = 0; for (let q = 0; q < N; q++) if (!cutMask[q]) for (let c = 0; c < 4; c++) if (wholeBuf[q * 4 + c] !== openBuf[q * 4 + c]) pre++;
  if (pre) throw new Error(`whole and open differ outside the cut region before encoding (${pre} samples)`); }

// Lossy WebP cannot keep two different pictures identical where they should be: every block is predicted
// from its neighbours, so the cut face changes the encoding of what lies to its right and below by a level
// or so. The default accepts that (the page swaps the two in one frame). With EXACT_MATCH, "open" is stored
// lossless, built from what the whole file actually decodes to plus the (equally compressed) cut face.
const dec = async (input) => sharp(input).ensureAlpha().raw().toBuffer();
const kb = (f) => Math.round(fs.statSync(f).size / 102.4) / 10 + ' KB';
async function writePair(size, whole, open, r, mask, lossy) {
  const fw = path.join(OUT_DIR, `pop-23-craft-whole-${size}.webp`), fo = path.join(OUT_DIR, `pop-23-craft-open-${size}.webp`);
  await sharp(whole, r).webp(lossy).toFile(fw);
  if (EXACT_MATCH) { const wd = await dec(fw), od = await dec(await sharp(open, r).webp(lossy).toBuffer());
    for (let p = 0; p < mask.length; p++) if (mask[p]) od.copy(wd, p * 4, p * 4, p * 4 + 4);
    await sharp(wd, r).webp({ lossless: true, quality: 100, effort: 6 }).toFile(fo);
  } else await sharp(open, r).webp(lossy).toFile(fo);
  // check what the two files decode to, as seen on the page (colour x alpha)
  const A = await dec(fw), B = await dec(fo); let max = 0, sum = 0, cnt = 0, off = 0, off2 = 0, aDiff = 0;
  for (let p = 0; p < mask.length; p++) { if (mask[p]) continue; if (A[p * 4 + 3] !== B[p * 4 + 3]) aDiff++; if (A[p * 4 + 3] === 0 && B[p * 4 + 3] === 0) continue; cnt++;
    let dm = 0; for (let c = 0; c < 3; c++) dm = Math.max(dm, Math.abs(A[p * 4 + c] * A[p * 4 + 3] - B[p * 4 + c] * B[p * 4 + 3]) / 255); max = Math.max(max, dm); sum += dm; if (dm > 0) off++; if (dm > 2.5) off2++; }
  console.log(`${size}: whole ${kb(fw)}, open ${kb(fo)}; outside the cut region ${off} of ${cnt} visible pixels differ (mean ${(sum / cnt).toFixed(3)}/255, max ${max.toFixed(1)}, ${off2} by more than 2 levels); alpha differs at ${aDiff}`);
  if (EXACT_MATCH && (off || aDiff)) throw new Error('EXACT_MATCH is on but the two files do not decode identically outside the cut region');
}
await writePair(1000, wholeBuf, openBuf, raw, cutMask, WEBP_1000);
await writePair(500, wholeHalf, openHalf, rawHalf, cutHalf, WEBP_500);

// ───────────────────────────── measured geometry, for whoever places labels on the picture ─────────────────────────────
{
  // least-squares circle through the silhouette (neck sector left out), in canvas pixels
  const P = []; for (let a = 0; a < 360; a++) if (a < 50 || a > 130) P.push([CX - Math.cos(a * Math.PI / 180) * pol[a] * S2, CY + Math.sin(a * Math.PI / 180) * pol[a] * S2]);
  let Sx = 0, Sy = 0, Sxx = 0, Syy = 0, Sxy = 0, Sxz = 0, Syz = 0, Sz = 0; const n = P.length;
  for (const [x0, y0] of P) { const x = x0 - CX, y = y0 - CY, z = x * x + y * y; Sx += x; Sy += y; Sxx += x * x; Syy += y * y; Sxy += x * y; Sxz += x * z; Syz += y * z; Sz += z; }
  const M = [[Sxx, Sxy, Sx, Sxz], [Sxy, Syy, Sy, Syz], [Sx, Sy, n, Sz]];
  for (let i = 0; i < 3; i++) { const piv = M[i][i]; for (let j = i; j < 4; j++) M[i][j] /= piv; for (let k = 0; k < 3; k++) if (k !== i) { const f = M[k][i]; for (let j = i; j < 4; j++) M[k][j] -= f * M[i][j]; } }
  const ox = M[0][3] / 2, oy = M[1][3] / 2, rad = Math.sqrt(M[2][3] + ox * ox + oy * oy);
  const pc = (x, y) => `(${(100 * x / W).toFixed(1)}%, ${(100 * y / H).toFixed(1)}%)`;
  let top = H, bottomAtSeam = 0, left = W, right = 0;
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) if (ballA[v * W + u] > 0.5) { if (v < top) top = v; if (u < left) left = u; if (u > right) right = u; if (u === SEAM - 1 && v > bottomAtSeam) bottomAtSeam = v; }
  // a point on the first drizzle stroke right of the seam, on the row a quarter of the way down the ball
  let dz = null; { const v = Math.round(CY - 0.5 * R * S2); let a = -1; for (let u = SEAM + 10; u < W; u++) { const on = wChocA[v * W + u] > 0.6; if (on && a < 0) a = u; if (!on && a >= 0) { dz = [(a + u - 1) / 2, v]; break; } } }
  console.log(`ball: centre ${pc(CX + ox, CY + oy)} = (${(CX + ox).toFixed(1)}, ${(CY + oy).toFixed(1)}) px, radius ${rad.toFixed(1)} px = ${(100 * rad / W).toFixed(1)}% of the width; silhouette x ${left}..${right}, top y ${top}`);
  console.log(`seam: x = ${SEAM} px (${100 * SEAM / W}%); the ball ends and the neck begins at y = ${bottomAtSeam + 1} px (${(100 * (bottomAtSeam + 1) / H).toFixed(1)}%) on the seam`);
  console.log(`stick inside the ball: x ${anchors.stick[0].toFixed(0)}..${anchors.stick[1].toFixed(0)} px (${(100 * anchors.stick[0] / W).toFixed(1)}%..${(100 * anchors.stick[1] / W).toFixed(1)}%), tip at y ${STICK_TIP_Y} px (${(100 * STICK_TIP_Y / H).toFixed(1)}%)`);
  console.log(`anchors: core ${pc(...anchors.core)}, shell ${pc(...anchors.shell)}${dz ? `, drizzle ${pc(dz[0], dz[1])}` : ''}; coating ${anchors.shellThickness[0].toFixed(0)} px thick at the left, ${anchors.shellThickness[1].toFixed(0)} px towards the bottom`);
  anchors.drizzle = dz;
  // Where each callout's line comes onto the pop (`outline` in lib/craft.ts), read from the 1000px file as it was written: the
  // pop's left edge on core's row and on shell's, its top edge on drizzle's column, each where the alpha crosses one half.
  if (dz) {
    const { data } = await sharp(path.join(OUT_DIR, 'pop-23-craft-open-1000.webp')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const alpha = (u, v) => data[(v * W + u) * 4 + 3];
    const cross = (at, a0, a1) => at - 1 + (127.5 - a0) / (a1 - a0) + 0.5; // between two pixel centres
    const leftEdge = (row) => { const v = Math.round(row); let u = 1; while (u < W - 1 && alpha(u, v) < 128) u++; return cross(u, alpha(u - 1, v), alpha(u, v)) / W; };
    const topEdge = (col) => { const u = Math.round(col); let v = 1; while (v < H - 1 && alpha(u, v) < 128) v++; return cross(v, alpha(u, v - 1), alpha(u, v)) / H; };
    console.log(`outline: core ${leftEdge(anchors.core[1]).toFixed(4)}, shell ${leftEdge(anchors.shell[1]).toFixed(4)}, drizzle ${topEdge(dz[0]).toFixed(4)}`);
  }
}

// ───────────────────────────── previews (only with PREVIEW_DIR) ─────────────────────────────
if (PREVIEW_DIR) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const bg = { r: PAGE[0], g: PAGE[1], b: PAGE[2] }; const out = (n) => path.join(PREVIEW_DIR, n);
  const zoom = async (flat, name, l, t, w, h, k) => sharp(await sharp(flat).extract({ left: l, top: t, width: w, height: h }).png().toBuffer()).resize(w * k, h * k, { kernel: k > 3 ? 'nearest' : 'cubic' }).png().toFile(out(name));
  const flats = {};
  for (const n of ['whole', 'open']) {
    const flat = flats[n] = await sharp(path.join(OUT_DIR, `pop-23-craft-${n}-1000.webp`)).flatten({ background: bg }).png().toBuffer();
    await sharp(flat).toFile(out(`${n}-1000-on-page.png`));
    await sharp(path.join(OUT_DIR, `pop-23-craft-${n}-500.webp`)).flatten({ background: bg }).png().toFile(out(`${n}-500-on-page.png`));
    await sharp(flat).resize(250).png().toFile(out(`${n}-250-on-page.png`));
    await sharp(flat).resize(597).png().toFile(out(`${n}-ball480-on-page.png`)); // the ball about 480 px across, as on a desktop
    await sharp(flat).resize(261).png().toFile(out(`${n}-ball210-on-page.png`)); // and about 210 px, as on a phone
    await sharp(flat).extract({ left: 60, top: 60, width: 560, height: 900 }).png().toFile(out(`${n}-face-crop.png`));
    await zoom(flat, `${n}-neck-2x.png`, 330, 780, 300, 300, 2);
    await zoom(flat, `${n}-collar-3x.png`, 380, 1030, 180, 170, 3);
    // silhouette edges at 4x, to look for halos and to see the matte's softness
    const tiles = []; let i = 0; for (const [l, t] of [[70, 440], [150, 150], [840, 420], [370, 880], [500, 960], [400, 1400]]) tiles.push({ input: await sharp(await sharp(flat).extract({ left: l, top: t, width: 80, height: 80 }).png().toBuffer()).resize(320, 320, { kernel: 'nearest' }).png().toBuffer(), left: 330 * (i++), top: 0 });
    await sharp({ create: { width: 330 * 6 - 10, height: 320, channels: 3, background: '#808080' } }).composite(tiles).png().toFile(out(`${n}-edges-4x.png`));
  }
  const f = flats.open;
  await zoom(f, 'open-rim-left-3x.png', 60, 380, 120, 240, 3); await zoom(f, 'open-rim-low-3x.png', 180, 760, 240, 140, 3); await zoom(f, 'open-seam-low-3x.png', 480, 600, 120, 200, 3);
  await zoom(f, 'open-crumb-2x.png', 150, 380, 300, 280, 2); await zoom(f, 'open-crumb-3x.png', 190, 300, 220, 200, 3); await zoom(f, 'open-crumb-low-3x.png', 200, 600, 220, 200, 3); await zoom(f, 'open-top-cap-3x.png', 400, 92, 180, 70, 3); await zoom(f, 'open-strip-right-3x.png', 490, 700, 70, 180, 3); await zoom(f, 'open-plug-3x.png', 390, 390, 150, 110, 3); await zoom(f, 'open-band-left-2x.png', 80, 330, 300, 300, 2); await zoom(f, 'open-band-bottom-2x.png', 180, 660, 340, 260, 2);
  await zoom(f, 'open-stick-tip-2x.png', 350, 370, 240, 240, 2); await zoom(f, 'open-stick-mid-2x.png', 350, 580, 240, 240, 2); await zoom(f, 'open-seam-top-2x.png', 400, 80, 280, 260, 2); await zoom(f, 'open-seam-mid-2x.png', 440, 420, 220, 240, 2);
  // whole and open side by side at 500 wide
  await sharp({ create: { width: 1000, height: 800, channels: 3, background: bg } }).composite([{ input: out('whole-500-on-page.png'), left: 0, top: 0 }, { input: out('open-500-on-page.png'), left: 500, top: 0 }]).png().toFile(out('pair-500-on-page.png'));
  // the anchors, the seam, the neck line and the nominal circle drawn on the open picture
  const pts = [anchors.core, anchors.shell, anchors.drizzle].filter(Boolean);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">` + pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="none" stroke="#00e5ff" stroke-width="2"/><circle cx="${x}" cy="${y}" r="1.5" fill="#00e5ff"/>`).join('') +
    `<line x1="${SEAM}" y1="60" x2="${SEAM}" y2="92" stroke="#00e5ff"/><line x1="${SEAM}" y1="912" x2="${SEAM}" y2="940" stroke="#00e5ff"/><circle cx="${CX}" cy="${CY}" r="${R * S2}" fill="none" stroke="#00e5ff" stroke-dasharray="4 8"/></svg>`;
  await sharp(await sharp(f).composite([{ input: await sharp(Buffer.from(svg)).resize(W, H).png().toBuffer() }]).png().toBuffer()).extract({ left: 40, top: 40, width: 920, height: 960 }).png().toFile(out('anchors-check.png'));
  // the cut region itself, white on black, to see exactly where the two files are allowed to differ
  await sharp(Buffer.from(cutMask.map((v) => v * 255)), { raw: { width: W, height: H, channels: 1 } }).png().toFile(out('cut-region-mask.png'));
}
