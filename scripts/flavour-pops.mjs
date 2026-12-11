// The flavour guide's six pops: COLOURWAYS of one photograph (Pexels 29130415, the white pop resting on the cup rim), not six
// different pops. Each is the photo's pop cut out by colour key, turned 28.8 degrees so the stick is vertical, its coating
// recoloured multiplicatively (the photo's own shading, speckles, grain and chocolate drizzle kept; the drizzle and the stick
// not tinted), relit for the dark page, the stick carried on past the cup rim and dissolved.
//
//   node scripts/flavour-pops.mjs                 writes, per flavour, public/img/pop-19-flavour-<id>-cut.webp/.avif (700x900) and
//                                                 public/img/pop-19-flavour-<id>-400.webp/.avif (400x514)
//
// The names are fixed and /img is cached for a year: whenever the output changes, bump the pop-NN number (here, in the scripts
// that read these pops, components/Home.tsx, StatusPage.tsx, JsonLd.tsx and the jsonld test snapshots).
//   ONLY=oreo,funfetti node scripts/...           just those flavours
//   PREVIEW_DIR=/some/dir node scripts/...        also PNG previews on the page colour (each pop, and all six side by side)
//
// It reads design/assets/img/pop-flavour-source-crop.jpg and nothing else (and design/assets/img/pop-flavour-vanilla.jpg, the
// hand-made vanilla of the design phase, only to print how far this script's vanilla is from it).
//
// Until December 2026 these pops were made by hand in the design phase (no script); the exterior of scripts/craft-cutaway.mjs is a
// port of that hand-made step, and this script is that port again, unmirrored and at the guide's scale, with the flavours'
// colours as data (FLAVOURS below). Rendered at twice the size and made smaller at the end (Lanczos), like the photo's own
// softness at that scale.
//
// The picture: transparent WebP, OPAQUE inside the pop's outline with the page colour #1F0D17 baked into its shadows (the colour
// plus the page times one less its brightest channel). On the page that is exactly how the hand-made pops rendered (they carried
// max(r,g,b) as alpha, "black to alpha"), but a dark coating does not let the page through, so the brownie is not tinted plum, and
// a pop lifted over its neighbour on hover hides it. The geometry is the hand-made pops' (canvas, ball and stick in the same
// place, so app/globals.css's numbers for .pops stand): ball centre (342.5, 285.5) px, radius about 201 px, stick x 343..383.
//
// Two flavours change the speckles, not only their colour (all from the photo's own speckles, found as connected dark specks on
// the coating, never drawn):
//   funfetti  every speck is tinted, as a whole, a sprinkle colour from FUNFETTI_PALETTE (chosen per speck by a seeded random),
//             grown (FUNFETTI.grow), lifted, and more of them (FUNFETTI.extra, placed as oreo's are), so it reads as coloured
//             sprinkles on a clean white coating, even small.
//   oreo      every speck is a cookie crumb: dark cocoa brown under the ball's light (each a little darker or lighter), grown (OREO.grow, varied), and more of them (OREO.extra copies of the photo's own
//             specks placed afresh on the ball, squeezed towards the outline as the surface turns away).
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC_CROP = path.join(ROOT, 'design/assets/img/pop-flavour-source-crop.jpg');
const OLD_VANILLA = path.join(ROOT, 'design/assets/img/pop-flavour-vanilla.jpg');
const OUT_DIR = path.join(ROOT, 'public/img');
const PREVIEW_DIR = process.env.PREVIEW_DIR || '';

// ───────────────────────────── the flavours ─────────────────────────────
// coat      the coating's colour, before light: the photo's (white) coating divided out and this multiplied in, so the pop's midtones
//           come out at about 0.75 of it (they are in shade: the key light is on the right)
// hiFrom    where (the photo's light over its coating's) that drift begins, 0.94 if not given
// speckGrey how far the speckles lose the photo's red-brown and are only darker coating (on a brown coating they read as rust;
//           on oreo's grey-white the photo's faint tan stains read as beige blotches)
// speckLift the speckles lifted to within this share of the coating (soft): on red velvet the photo's dark specks read as blemishes
// spec      a glossy highlight up on the right, for the dark coatings (strength)
// hi        how far the coating's brightest light drifts to white (a sheen; the photo's white coating had it for free)
// gamma     the photo's light and shade, as a power of its ratio to the coating: under 1 flattens it (a dark coating would sink
//           into the page in its shade otherwise)
// limb      what the light falls to at the outline (1: none); the hand-made pops used 0.62
// rim       a faint cool rim light along the outline on the shaded side, so a dark pop keeps its silhouette on the dark page
// shade     a tint of the coating's shade (the hand-made vanilla, lemon and caramel had a warm one), by how deep the shade is
// drizzle   the chocolate drizzle's brightness (1: the photo's dark chocolate); lighter on the brownie (a milk-chocolate drizzle), where
//           dark chocolate on dark fudge did not show
// lift      how much of the page colour is baked into the shadows (1: as the hand-made pops; see the header)
// The guide's order, as dictionaries/types.ts lists the ids.
const FLAVOURS = {
  cocoa: { coat: [164, 104, 68], hi: 0.16, spec: 0.12, speckGrey: 0.7, gamma: 1, limb: 0.68, rim: 0.04, lift: 0.4 },
  vanilla: { coat: [248, 237, 212], hi: 0.4, gamma: 1, limb: 0.62, rim: 0, shade: [1.0, 0.985, 0.94], lift: 1 },
  brownie: { coat: [86, 49, 28], hi: 0.3, hiFrom: 0.97, spec: 0.3, gamma: 0.8, limb: 0.78, rim: 0.09, lift: 0.15, drizzle: 1.5, drizzleTint: [1, 0.84, 0.64], speckGrey: 1 },
  redvelvet: { coat: [172, 26, 42], hi: 0.26, speckGrey: 1, speckLift: 0.08, gamma: 0.9, limb: 0.66, rim: 0.03, lift: 0.6 },
  funfetti: { coat: [255, 253, 248], hi: 0.45, gamma: 0.95, limb: 0.64, rim: 0, lift: 1, speck: 'funfetti' },
  oreo: { coat: [208, 211, 210], hi: 0.35, gamma: 1, limb: 0.64, rim: 0, lift: 1, speck: 'oreo', speckGrey: 1 },
};
// Sprinkle colours for funfetti, sRGB: pink, yellow, sky blue, mint, orange (and a violet, rarer)
const FUNFETTI_PALETTE = [[244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [244, 92, 150], [252, 206, 48], [72, 170, 236], [160, 112, 226]];
const FUNFETTI = { grow: 1.6, extra: 0.6, lift: 1.12, seed: 77 };
// The cookie crumbs of oreo: their colour (cocoa-black), how much bigger than the photo's specks, how many more
// colour: a dark cocoa brown, not black, under the ball's own light (paler cream crumbs, tried, read as stains); the crumbs'
// sizes vary by `vary` either way
const OREO = { colour: [58, 42, 36], grow: 1.6, vary: 0.45, extra: 1.1, seed: 31 };

const PAGE = [0x1f, 0x0d, 0x17];
const SS = 2; // rendered at twice the output size
const STICK_GAIN = 0.84; // the paper stick, a cool grey as on the hand-made pops
const W = 700 * SS, H = 900 * SS; // the canvas, at render size
const CX = 342.5 * SS, CY = 285.5 * SS; // ball centre on the canvas (fitted to the hand-made vanilla)
const FADE_FROM = 0.76, FADE_TO = 0.975; // the stick dissolves to transparent between these fractions of H
const WEBP_700 = { quality: 84, alphaQuality: 90, effort: 6, smartSubsample: true };
const WEBP_400 = { quality: 84, alphaQuality: 90, effort: 6, smartSubsample: true };
const AVIF_700 = { quality: 70, effort: 9, chromaSubsampling: '4:4:4' };
const AVIF_400 = { quality: 60, effort: 9, chromaSubsampling: '4:4:4' };

// ───────────────────────────── source geometry (Pexels 29130415), as scripts/craft-cutaway.mjs ─────────────────────────────
const CROP = { left: 580, top: 1170 }; // where pop-flavour-source-crop.jpg sits in the original
const SRC_CX = 1074, SRC_CY = 1665; // ball centre, px of the original
const TILT = 28.8 * Math.PI / 180;
const R = 430; // ball radius, px of the source
const V_GEO = 640, V_REAL_END = 880; // along the stick: below V_GEO the matte is geometric; the real stick ends at V_REAL_END
const STICK_L = -0.5, STICK_R = 87;
const S2 = (200.8 / R) * SS; // canvas px per source px: ball radius about 201 px at 700 wide
const EDGE_IN = 5; // source px: see the recolour
const BASE = [233, 232, 225]; // the photographed (white) coating colour the recolour divides out

// ───────────────────────────── helpers ─────────────────────────────
const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const clamp8 = (x) => (x < 0 ? 0 : x > 255 ? 255 : Math.round(x));
const toU8 = (f, scale = 255) => { const b = Buffer.alloc(f.length); for (let i = 0; i < f.length; i++) b[i] = clamp8(f[i] * scale); return b; };
const blurU8 = (buf, w, h, sigma) => sharp(buf, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).toColourspace('b-w').raw().toBuffer();
// float gaussian blur, approximated by three box blurs each way (edges clamped): any radius at the same cost
function boxes(sigma) { const n = 3, wI = Math.floor(Math.sqrt(12 * sigma * sigma / n + 1)), wl = wI % 2 ? wI : wI - 1, wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - n * wl * wl - 4 * n * wl - 3 * n) / (-4 * wl - 4)); return [0, 1, 2].map((i) => ((i < m ? wl : wu) - 1) / 2); }
function boxPass(a, out, w, h, r, horizontal) {
  const len = horizontal ? w : h, lines = horizontal ? h : w, step = horizontal ? 1 : w, k = 1 / (2 * r + 1);
  for (let l = 0; l < lines; l++) { const o0 = horizontal ? l * w : l; let acc = 0;
    for (let i = -r - 1; i < r; i++) acc += a[o0 + Math.min(len - 1, Math.max(0, i)) * step];
    for (let i = 0; i < len; i++) { acc += a[o0 + Math.min(len - 1, i + r) * step] - a[o0 + Math.max(0, i - r - 1) * step]; out[o0 + i * step] = acc * k; } }
}
function gaussF(src, w, h, sigma) {
  const rad = Math.max(1, Math.ceil(sigma * 3)), k = new Float32Array(2 * rad + 1); let sum = 0;
  for (let i = -rad; i <= rad; i++) sum += k[i + rad] = Math.exp(-(i * i) / (2 * sigma * sigma)); for (let i = 0; i < k.length; i++) k[i] /= sum;
  const t = new Float32Array(w * h), o = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += src[y * w + Math.min(w - 1, Math.max(0, x + i))] * k[i + rad]; t[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let i = -rad; i <= rad; i++) s += t[Math.min(h - 1, Math.max(0, y + i)) * w + x] * k[i + rad]; o[y * w + x] = s; }
  return o;
}
async function blurF(f, w, h, sigma) {
  if (sigma < 3) return gaussF(f, w, h, sigma);
  let a = Float32Array.from(f), b = new Float32Array(f.length);
  for (const r of boxes(sigma)) { if (r < 1) continue; boxPass(a, b, w, h, Math.round(r), true); boxPass(b, a, w, h, Math.round(r), false); }
  return a;
}
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ═════════════════════════════ 1. The photo, turned, and its matte (the same for every flavour) ═════════════════════════════
const N = W * H;
const { data: src, info: srcInfo } = await sharp(SRC_CROP).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const SW = srcInfo.width, SH = srcInfo.height;
const cx = SRC_CX - CROP.left, cy = SRC_CY - CROP.top;
const ax = [Math.sin(TILT), Math.cos(TILT)], pxv = [Math.cos(TILT), -Math.sin(TILT)];
const rxA = new Float32Array(W), ryA = new Float32Array(H);
for (let u = 0; u < W; u++) rxA[u] = (u - CX) / S2;
for (let v = 0; v < H; v++) ryA[v] = (v - CY) / S2;

const rgb = new Float32Array(N * 3), lumA = new Float32Array(N), keyd = new Float32Array(N), warm = new Float32Array(N);
{
  const cr = (t) => { const t2 = t * t, t3 = t2 * t; return [-0.5 * t3 + t2 - 0.5 * t, 1.5 * t3 - 2.5 * t2 + 1, -1.5 * t3 + 2 * t2 + 0.5 * t, 0.5 * t3 - 0.5 * t2]; };
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) {
    const q = v * W + u, o = q * 3; const dx = rxA[u], dy = ryA[v];
    const sx = cx + dx * pxv[0] + dy * ax[0], sy = cy + dx * pxv[1] + dy * ax[1];
    const x0 = Math.floor(sx), y0 = Math.floor(sy);
    if (x0 < 1 || y0 < 1 || x0 >= SW - 2 || y0 >= SH - 2) { keyd[q] = 30; continue; }
    const wx = cr(sx - x0), wy = cr(sy - y0); let r = 0, g = 0, b = 0;
    for (let j = 0; j < 4; j++) { const row = (y0 - 1 + j) * SW; let rr = 0, rg = 0, rb = 0;
      for (let i = 0; i < 4; i++) { const p = (row + x0 - 1 + i) * 3; rr += src[p] * wx[i]; rg += src[p + 1] * wx[i]; rb += src[p + 2] * wx[i]; }
      r += rr * wy[j]; g += rg * wy[j]; b += rb * wy[j]; }
    rgb[o] = r; rgb[o + 1] = g; rgb[o + 2] = b;
    keyd[q] = b - r; warm[q] = r - b; lumA[q] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
}
const kbl = await blurU8(toU8(keyd.map((d) => (d + 40) * 3), 1), W, H, 1.1 * S2);
const keyAt = (q) => kbl[q] / 3 - 40;
const pol = new Float32Array(360);
{
  const rad = new Float32Array(360);
  for (let a = 0; a < 360; a++) { const ca = Math.cos(a * Math.PI / 180), sa = Math.sin(a * Math.PI / 180); let re = R;
    for (let r = R + 40; r > R - 60; r -= 0.5) { const u = Math.round(CX + ca * r * S2), v = Math.round(CY + sa * r * S2); if (keyAt(v * W + u) < 9.5) { re = r; break; } }
    rad[a] = re; }
  for (let a = 59; a < 122; a++) rad[a] = lerp(rad[58], rad[122], (a - 58) / 64);
  const med = new Float32Array(360);
  for (let a = 0; a < 360; a++) { const w = []; for (let k = -8; k <= 8; k++) w.push(rad[(a + k + 360) % 360]); w.sort((p, q) => p - q); med[a] = w[8]; }
  for (let a = 0; a < 360; a++) { let s = 0; for (let k = -5; k <= 5; k++) s += med[(a + k + 360) % 360]; pol[a] = s / 11 - 1.6; }
}
const polAt = (ang) => { let a = ang * 180 / Math.PI; if (a < 0) a += 360; const a0 = Math.floor(a) % 360, f = a - Math.floor(a); return pol[a0] * (1 - f) + pol[(a0 + 1) % 360] * f; };

let alpha = new Float32Array(N);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const x = rxA[u], y = ryA[v]; let a;
  if (y >= V_GEO) { const l = STICK_L - 7.5 * (1 - ss(0, 40, y - V_GEO)); const rr = STICK_R + 11 * (1 - ss(40, 85, y - V_GEO));
    a = Math.min(ss(l - 1.1, l + 1.1, x), 1 - ss(rr - 1.1, rr + 1.1, x)); }
  else { const r = Math.hypot(x, y); const pr = polAt(Math.atan2(y, x)); a = 1 - ss(pr - 1.1, pr + 1.1, r);
    if (y > 300 && x > -100 && x < 150 && r > pr - 30) a = Math.max(a, 1 - ss(6.5, 12.5, keyAt(q))); }
  alpha[q] = a; }
{ const abl = await blurU8(toU8(alpha), W, H, 1.4); for (let q = 0; q < N; q++) alpha[q] = Math.min(alpha[q], ss(0.5, 0.95, abl[q] / 255)); }
// the neck's outline comes from the colour key and is a little scalloped: smooth each side along it (never outwards)
{
  const v0 = Math.round(CY + 0.93 * R * S2), v1 = Math.round(CY + V_GEO * S2) + 3, uc = Math.round(CX + (STICK_L + STICK_R) / 2 * S2), n = v1 - v0 + 1;
  const sig = 18 * S2 / 0.936;
  for (const dir of [-1, 1]) {
    const e = new Float32Array(n);
    for (let v = v0; v <= v1; v++) { let u = uc; while (u > 1 && u < W - 2 && alpha[v * W + u] > 0.5) u += dir; const a0 = alpha[v * W + u - dir], a1 = alpha[v * W + u]; e[v - v0] = (u - dir) + dir * (a0 - 0.5) / Math.max(1e-3, a0 - a1); }
    const sm = new Float32Array(n);
    for (let i = 0; i < n; i++) { let s = 0, ws = 0; for (let k = -Math.ceil(sig); k <= Math.ceil(sig); k++) { const j = Math.min(n - 1, Math.max(0, i + k)); const g = Math.exp(-k * k / (sig * sig / 4.5)); s += e[j] * g; ws += g; } sm[i] = s / ws; }
    for (let i = 0; i < n; i++) { const v = v0 + i; if (Math.abs(e[i] - uc) > 105 * S2) continue;
      const steep = Math.abs(e[Math.min(n - 1, i + 4)] - e[Math.max(0, i - 4)]) / 8; const wgt = 1 - ss(0.9, 1.8, steep); if (wgt <= 0) continue;
      const target = lerp(e[i], dir > 0 ? Math.min(sm[i], e[i] + 0.4) : Math.max(sm[i], e[i] - 0.4), wgt) - dir * 0.5;
      for (let k = -5; k <= 5; k++) { const u = Math.round(e[i]) + k; if (u < 0 || u >= W) continue; const q = v * W + u; const a = 1 - ss(-1.1, 1.1, dir * (u - target)); alpha[q] = Math.min(Math.max(alpha[q], k * dir < 0 ? a : 0), a); } }
  }
}
{ const b = await blurF(alpha, W, H, 1.15); for (let q = 0; q < N; q++) alpha[q] = ss(0.1, 1.0, b[q]); }
const edge = await blurU8(toU8(alpha), W, H, 15 * S2 / 0.936);
// stick against coating (the coating is warm cream, the paper stick neutral), by colour only near the neck's end
const wbl = await blurU8(toU8(warm.map((d) => (d + 40) * 2), 1), W, H, 1.6);
const wCoatA = new Float32Array(N);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const y = ryA[v]; wCoatA[q] = y < 600 ? 1 : y > 740 ? 0 : ss(1, 7, wbl[q] / 2 - 40); }
// The drip of coating down the stick, by colour alone, is ragged and full of holes (its lit bits are as pale and cool as the
// paper): closed (grown, then shrunk back) so its holes fill and its edge runs smooth, then softened over a few pixels, so the
// drip is coating throughout and fades into the paper instead of stopping in a jagged line
{
  const grow = await blurF(wCoatA, W, H, 3 * SS); const m1 = grow.map((v) => (v > 0.25 ? 1 : 0));
  const shrink = await blurF(m1, W, H, 3 * SS); const m2 = shrink.map((v) => (v > 0.75 ? 1 : 0));
  const soft = await blurF(m2, W, H, 1.2 * SS);
  for (let v = 0; v < H; v++) { const y = ryA[v]; if (y < 560 || y > 760) continue; const k = ss(560, 600, y);
    for (let u = 0; u < W; u++) { const q = v * W + u; wCoatA[q] = lerp(wCoatA[q], Math.max(soft[q], y < 600 ? 1 : 0), k); } }
}
// the chocolate drizzle: genuinely dark pixels that form a band, not a speck
const wChocA = new Float32Array(N);
{
  const dark = new Float32Array(N); for (let q = 0; q < N; q++) dark[q] = ss(104, 80, lumA[q]);
  const dB = await blurU8(toU8(dark), W, H, 7 * S2 / 0.936); const reg0 = new Float32Array(N); for (let q = 0; q < N; q++) reg0[q] = ss(0.42, 0.7, dB[q] / 255);
  const regB = await blurU8(toU8(reg0), W, H, 7 * S2 / 0.936);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; const r = Math.hypot(rxA[u], ryA[v]); wChocA[q] = r < R + 8 ? ss(0.05, 0.3, regB[q] / 255) * ss(132, 90, lumA[q]) : 0; }
}
// the stick carried on past the cup rim: its profile across, averaged over clean rows of the real stick
const prof = new Float32Array(W * 3);
{ const cnt = new Float32Array(W);
  for (let v = 0; v < H; v++) { if (ryA[v] < 770 || ryA[v] > 875) continue; for (let u = 0; u < W; u++) { const o = (v * W + u) * 3; prof[u * 3] += rgb[o]; prof[u * 3 + 1] += rgb[o + 1]; prof[u * 3 + 2] += rgb[o + 2]; cnt[u]++; } }
  for (let u = 0; u < W; u++) if (cnt[u]) { prof[u * 3] /= cnt[u]; prof[u * 3 + 1] /= cnt[u]; prof[u * 3 + 2] /= cnt[u]; } }
const grain = new Float32Array(N); { const r = rng(12345); for (let q = 0; q < N; q++) grain[q] = (r() + r() + r() - 1.5) * 0.016; }
const keyFall = (x, y) => 1 - 0.24 * ss(-0.15, 1.0, (-0.62 * x + 0.78 * Math.min(y, R)) / R);
// the photo with the stick carried on (straight sRGB-ish values, as the photo)
for (let v = 0; v < H; v++) { const y = ryA[v]; if (y <= V_REAL_END) continue; const m = ss(V_REAL_END, V_REAL_END + 60, y);
  for (let u = 0; u < W; u++) { const q = v * W + u, o = q * 3; if (alpha[q] <= 0) continue; const n = 1 + grain[q] * m;
    for (let c = 0; c < 3; c++) rgb[o + c] = lerp(rgb[o + c], prof[u * 3 + c], m) * n; lumA[q] = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2]; } }

// ═════════════════════════════ 2. The speckles: the coating's own, as connected dark specks ═════════════════════════════
// inside: on the ball's coating, clear of the outline, the neck, and the drizzle (with a margin round it)
const ballIn = new Float32Array(N), rhoA = new Float32Array(N);
for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u, x = rxA[u], y = ryA[v], r = Math.hypot(x, y), pr = polAt(Math.atan2(y, x));
  rhoA[q] = r / R; ballIn[q] = y < V_GEO && r < pr - 5 ? 1 : 0; }
const chocNear = await blurF(wChocA, W, H, 4 * SS);
// the drizzle's ends taper to a drip too thin to be found as a band: specks touching this wider zone are left alone
const chocZone = await blurF(wChocA.map((v) => (v > 0.3 ? 1 : 0)), W, H, 7 * SS);
// the coating's smooth light: the luminance blurred over the coating, skipping dark pixels (two passes)
const smooth = new Float32Array(N), detail = new Float32Array(N);
{
  const okM = new Float32Array(N), lv = new Float32Array(N);
  for (let q = 0; q < N; q++) { okM[q] = ballIn[q] * (1 - Math.min(1, chocNear[q] * 4)); lv[q] = lumA[q] / 255 * okM[q]; }
  let num = await blurF(lv, W, H, 12 * SS), den = await blurF(okM, W, H, 12 * SS);
  for (let q = 0; q < N; q++) { const L = den[q] > 1e-3 ? num[q] / den[q] : 0; const lit = okM[q] && lumA[q] / 255 > 0.85 * L ? 1 : 0; okM[q] = lit; lv[q] = lumA[q] / 255 * lit; }
  num = await blurF(lv, W, H, 6 * SS); den = await blurF(okM, W, H, 6 * SS);
  for (let q = 0; q < N; q++) { smooth[q] = den[q] > 1e-3 ? num[q] / den[q] * 255 : lumA[q]; detail[q] = ballIn[q] ? Math.min(1.1, lumA[q] / Math.max(1, smooth[q])) : 1; }
}
// specks: connected components of pixels clearly darker than the coating round them (seed under 0.8, grown down to 0.9)
const specks = [];
const speckOf = new Int32Array(N).fill(-1);
{
  const okS = (q) => ballIn[q] && chocNear[q] < 0.02 && wCoatA[q] > 0.99;
  for (let q0 = 0; q0 < N; q0++) {
    if (speckOf[q0] >= 0 || !okS(q0) || detail[q0] > 0.8) continue;
    const comp = [q0]; speckOf[q0] = specks.length;
    for (let k = 0; k < comp.length; k++) { const q = comp[k]; for (const j of [q - 1, q + 1, q - W, q + W]) { if (j < 0 || j >= N || speckOf[j] >= 0 || !okS(j) || detail[j] > 0.92) continue; speckOf[j] = specks.length; comp.push(j); } }
    if (comp.length > 2500 * SS * SS || comp.some((q) => chocZone[q] > 0.01)) { for (const q of comp) speckOf[q] = -2; continue; } // a stain, or a drip of the drizzle, not a speck
    let sx = 0, sy = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const q of comp) { const x = q % W, y = (q / W) | 0; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    specks.push({ comp, cx: sx / comp.length, cy: sy / comp.length, x0, x1, y0, y1 });
  }
}
console.log(`speckles: ${specks.length} specks found on the photo's coating`);
// A speck as a soft mask: its darkness against the coating round it, 0..1, over its box with a margin
function speckMask(s, pad) {
  const w = s.x1 - s.x0 + 1 + 2 * pad, h = s.y1 - s.y0 + 1 + 2 * pad, m = new Float32Array(w * h);
  for (const q of s.comp) { const x = q % W - s.x0 + pad, y = ((q / W) | 0) - s.y0 + pad; m[y * w + x] = ss(0.02, 0.3, 1 - detail[q]); }
  // one pixel of its soft skirt
  const m2 = Float32Array.from(m);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (m[i]) continue; const q = (y + s.y0 - pad) * W + x + s.x0 - pad; if (q < 0 || q >= N || !ballIn[q]) continue; m2[i] = ss(0.02, 0.3, 1 - detail[q]) * 0.8; }
  return { w, h, m: m2, ox: s.x0 - pad, oy: s.y0 - pad };
}
// Lays a speck's mask on a layer at (px, py), scaled by k, squeezed by nz along the direction (ex, ey); the layer keeps the max
function stamp(layer, idLayer, id, sm, px, py, k, nz = 1, ex = 1, ey = 0) {
  const ext = Math.max(sm.w, sm.h) * k * 0.75 + 2, scx = (sm.w - 1) / 2, scy = (sm.h - 1) / 2;
  for (let y = Math.floor(py - ext); y <= Math.ceil(py + ext); y++) for (let x = Math.floor(px - ext); x <= Math.ceil(px + ext); x++) {
    if (x < 0 || y < 0 || x >= W || y >= H) continue; const q = y * W + x; if (!ballIn[q] || chocNear[q] > 0.05) continue;
    const dx = x - px, dy = y - py, a = (dx * ex + dy * ey) / nz, t = -dx * ey + dy * ex;
    const fx = (a * ex - t * ey) / k + scx, fy = (a * ey + t * ex) / k + scy;
    if (fx < 0 || fy < 0 || fx > sm.w - 1 || fy > sm.h - 1) continue;
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, g = (X, Y) => sm.m[Math.min(sm.h - 1, Y) * sm.w + Math.min(sm.w - 1, X)];
    const val = (1 - ty) * ((1 - tx) * g(ix, iy) + tx * g(ix + 1, iy)) + ty * ((1 - tx) * g(ix, iy + 1) + tx * g(ix + 1, iy + 1));
    if (val > layer[q]) { layer[q] = val; if (idLayer) idLayer[q] = id; }
  }
}
// The coating with its specks taken out: each speck's pixels set to the smooth coating round it (per channel, from the clean
// coating's colour ratio), for the flavours whose specks are redrawn
let cleanRGB = null;
async function cleanCoating() {
  if (cleanRGB) return cleanRGB;
  cleanRGB = Float32Array.from(rgb);
  const ok = new Float32Array(N), ch = [0, 1, 2].map(() => new Float32Array(N));
  for (let q = 0; q < N; q++) { ok[q] = ballIn[q] && speckOf[q] === -1 && detail[q] > 0.94 && chocNear[q] < 0.02 ? 1 : 0; for (let c = 0; c < 3; c++) ch[c][q] = rgb[q * 3 + c] / 255 * ok[q]; }
  const den = await blurF(ok, W, H, 3 * SS); const loc = [];
  for (let c = 0; c < 3; c++) loc.push(await blurF(ch[c], W, H, 3 * SS));
  const grow = await blurF(Float32Array.from(speckOf, (v) => (v >= 0 ? 1 : 0)), W, H, 0.9 * SS);
  for (let q = 0; q < N; q++) { const w = Math.min(1, grow[q] * 3); if (w <= 0 || den[q] < 1e-3 || !ballIn[q]) continue;
    for (let c = 0; c < 3; c++) cleanRGB[q * 3 + c] = lerp(rgb[q * 3 + c], loc[c][q] / den[q] * 255, w); }
  return cleanRGB;
}

// ═════════════════════════════ 3. One flavour ═════════════════════════════
async function render(id) {
  const F = FLAVOURS[id];
  let base = rgb, speckLayer = null, speckId = null;
  if (F.speck) {
    base = await cleanCoating();
    speckLayer = new Float32Array(N); speckId = new Int32Array(N).fill(-1);
    const r = rng(F.speck === 'oreo' ? OREO.seed : FUNFETTI.seed), masks = specks.map((s) => speckMask(s, 2));
    const grow = F.speck === 'oreo' ? OREO.grow : FUNFETTI.grow;
    specks.forEach((s, i) => stamp(speckLayer, speckId, i, masks[i], s.cx, s.cy, grow * (F.speck === 'oreo' ? 1 - OREO.vary + 2 * OREO.vary * r() : 1)));
    const S_ = F.speck === 'oreo' ? OREO : FUNFETTI;
    {
      // more crumbs (or sprinkles): the photo's own specks again, each placed afresh on the ball's face (even over the visible half-sphere),
      // squeezed towards the outline as the surface turns away
      const extra = Math.round(specks.length * S_.extra);
      for (let k = 0; k < extra; k++) {
        const i = Math.floor(r() * specks.length), nz = 0.25 + 0.75 * r(), az = r() * 2 * Math.PI, rho = Math.sqrt(1 - nz * nz);
        const x = Math.cos(az) * rho * 0.93, y = Math.sin(az) * rho * 0.93, px = CX + x * R * S2, py = CY + y * R * S2;
        const ex = rho > 1e-3 ? Math.cos(az) : 1, ey = rho > 1e-3 ? Math.sin(az) : 0;
        stamp(speckLayer, speckId, specks.length + k, masks[i], px, py, S_.grow * (F.speck === 'oreo' ? 1 - OREO.vary + 2 * OREO.vary * r() : 0.75 + 0.5 * r()), Math.max(0.35, nz), ex, ey);
      }
    }
  }
  const palette = F.speck === 'funfetti' ? (() => { const r = rng(FUNFETTI.seed + 1); return Array.from({ length: specks.length * 3 }, () => FUNFETTI_PALETTE[Math.floor(r() * FUNFETTI_PALETTE.length)]); })() : null;
  const ext = new Float32Array(N * 3);
  for (let v = 0; v < H; v++) for (let u = 0; u < W; u++) { const q = v * W + u; if (alpha[q] <= 0) continue; const x = rxA[u], y = ryA[v], o = q * 3;
    // at the outline the photo's pixels are part backdrop (pale blue-grey): within EDGE_IN source px of it, the coating's colour
    // is read a little further in along the radius, so a dark coating gets no pale line round it
    let o2 = o;
    if (y < V_GEO * 0.9) { const rs = Math.hypot(x, y), ang = Math.atan2(y, x), pr = polAt(ang); const neck = ang > 0.85 && ang < 2.3; // (the neck's outline is its own, not the ball's)
      if (!neck && rs > pr - EDGE_IN && rs < pr + 3 && rs > 1) { const k = (pr - EDGE_IN) / rs; o2 = (Math.round(CY + y * k * S2) * W + Math.round(CX + x * k * S2)) * 3; } }
    const r = base[o2], g = base[o2 + 1], b = base[o2 + 2];
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b; const wCoat = wCoatA[q], wChoc = wChocA[q] * wCoat;
    let rr = r / BASE[0], rg = g / BASE[1], rb = b / BASE[2]; let rl = (rr + rg + rb) / 3;
    // the neck's right side carries a warm reflection of the cup it rested on: take the warmth out, keep the light and shade
    { const stain = ss(0.74 * R, 0.96 * R, y) * ss(0.03, 0.12, (rr - rb) / Math.max(rl, 1e-3)); const l2 = 0.2126 * rr + 0.7152 * rg + 0.0722 * rb; rr = lerp(rr, l2, stain); rg = lerp(rg, l2, stain); rb = lerp(rb, l2, stain); rl = (rr + rg + rb) / 3; }
    const kpow = Math.pow(Math.max(rl, 1e-3), 0.2 + (F.gamma - 1)); rr *= kpow; rg *= kpow; rb *= kpow;
    if (F.speckGrey) { const t = F.speckGrey * ss(0.97, 0.8, rl / Math.max(0.05, smooth[q] / BASE[1])); const m = (rr + rg + rb) / 3; rr = lerp(rr, m, t); rg = lerp(rg, m, t); rb = lerp(rb, m, t); }
    if (F.speckLift) { // a speck's depth below the smooth light, softly capped at speckLift
      const rel = detail[q];
      if (rel < 1) { const k = (1 - F.speckLift * (1 - Math.exp(-(1 - rel) / F.speckLift))) / rel; rr *= k; rg *= k; rb *= k; } }
    // (with speckLift the drift follows the smooth light: on the lit side it turned the photo's faint mottling into pale and deep patches)
    const hi = ss(F.hiFrom ?? 0.94, (F.hiFrom ?? 0.94) + 0.14, F.speckLift ? rl / Math.max(0.3, detail[q]) : rl) * F.hi;
    let coat = F.coat;
    if (F.shade) { const d = ss(0.95, 0.45, rl); coat = coat.map((c, i) => c * lerp(1, F.shade[i], d)); }
    let cr = lerp(coat[0], 255, hi) * rr, cg = lerp(coat[1], 255, hi) * rg, cb = lerp(coat[2], 255, hi) * rb;
    if (speckLayer && speckLayer[q] > 0) {
      const m = F.speck === 'oreo' ? ss(0.08, 0.45, speckLayer[q]) : speckLayer[q], sh = Math.min(1.05, Math.pow(Math.max(rl, 1e-3), 0.85));
      let col;
      if (F.speck === 'oreo') {
        // a crumb: its rim a little lighter than its middle (it catches the light), grainy (the photo's own grain, made stronger),
        // each a little darker or lighter than the next
        const id = speckId[q], h = ((Math.imul(id + 1, 2654435761) >>> 0) % 1000) / 1000;
        const t = (1.3 - 0.45 * speckLayer[q]) * (1 + 9 * grain[q]) * (0.85 + 0.3 * ((h * 7.31) % 1));
        col = OREO.colour.map((c) => c * sh * t);
      }
      else { const sid = speckId[q] % palette.length; col = palette[sid].map((c) => Math.min(255, c * sh * FUNFETTI.lift)); }
      cr = lerp(cr, col[0], m); cg = lerp(cg, col[1], m); cb = lerp(cb, col[2], m);
    }
    // the paper stick: never tinted by the flavour (neutral, as the hand-made pops)
    const sr = lum * STICK_GAIN, sg = lum * STICK_GAIN, sb = lum * STICK_GAIN * 0.975;
    // the drizzle: real chocolate, slightly warmed (the source backdrop was cool)
    const hk = Math.min(1, 82 / Math.max(lum, 1)) * (F.drizzle ?? 1); const dt = F.drizzleTint ?? [1, 0.88, 0.74], hr = r * hk * dt[0], hg = g * hk * dt[1], hb = b * hk * dt[2];
    let R_ = lerp(sr, lerp(cr, hr, wChoc), wCoat), G_ = lerp(sg, lerp(cg, hg, wChoc), wCoat), B_ = lerp(sb, lerp(cb, hb, wChoc), wCoat);
    // relight for a dark set: limb darkening, the falloff away from the key light (upper right), and a faint rim on the shaded side
    const e = edge[q] / 255, f = lerp(F.limb, 1, ss(0.5, 0.96, e)) * keyFall(x, y);
    R_ *= f; G_ *= f; B_ *= f;
    // a glossy highlight up on the right, where the key light is, for the dark coatings (the photo's white coating has its own)
    if (F.spec && wCoat > 0.5) { const dx = x / R - 0.4, dy = y / R + 0.36, g = Math.exp(-(dx * dx + dy * dy) / (2 * 0.16 * 0.16)) + 0.35 * Math.exp(-(dx * dx + dy * dy) / (2 * 0.34 * 0.34));
      const sp = F.spec * g * (1 - wChoc) * Math.min(1, Math.max(0, detail[q])) * ss(0.5, 0.7, e) * 255 * (speckLayer ? 1 - speckLayer[q] : 1); R_ += sp; G_ += sp * 0.93; B_ += sp * 0.86; }
    if (F.rim && wCoat > 0.5) { const rimW = F.rim * ss(1.0, 0.7, e) * ss(0.5, 0.72, e) * ss(0.2, -0.6, x / R) * (1 - wChoc) * 255; R_ += rimW * 0.92; G_ += rimW * 0.9; B_ += rimW * 1.0; }
    ext[o] = R_; ext[o + 1] = G_; ext[o + 2] = B_; }
  // a light unsharp mask, the photo being soft (weighted by the matte, so the edge picks up no bright line)
  {
    const m = new Float32Array(N); for (let q = 0; q < N; q++) m[q] = alpha[q] > 0 ? 1 : 0; const mb = await blurF(m, W, H, 1.1);
    for (let c = 0; c < 3; c++) { const ch = new Float32Array(N); for (let q = 0; q < N; q++) ch[q] = ext[q * 3 + c] / 512; const bl = await blurF(ch, W, H, 1.1);
      for (let q = 0; q < N; q++) if (m[q]) ext[q * 3 + c] = Math.max(0, (ch[q] + 0.45 * (ch[q] - bl[q] / Math.max(mb[q], 1e-3))) * 512); }
  }
  // out: the colour with the page baked into its shadows, opaque inside the outline; the stick dissolves
  const crumbA = new Float32Array(N); if (F.speck === 'oreo') for (let q = 0; q < N; q++) crumbA[q] = ss(0.08, 0.45, speckLayer[q]); // the crumbs are not lifted by the page
  const out = Buffer.alloc(N * 4), onBlack = Buffer.alloc(N * 3);
  for (let v = 0; v < H; v++) { const fa = 1 - ss(FADE_FROM * H, FADE_TO * H, v);
    for (let u = 0; u < W; u++) { const q = v * W + u, a = alpha[q] * fa; if (a <= 0.002) continue; const o = q * 3;
      const r = ext[o], g = ext[o + 1], b = ext[o + 2];
      for (let c = 0; c < 3; c++) onBlack[o + c] = clamp8(ext[o + c] * a);
      const k = (1 - Math.min(255, Math.max(r, g, b)) / 255) * F.lift * (1 - 0.8 * crumbA[q]) * (1 - 0.75 * wChocA[q] * wCoatA[q]); // (the drizzle is chocolate: the page lift turned it maroon)
      out[q * 4] = clamp8(r + PAGE[0] * k); out[q * 4 + 1] = clamp8(g + PAGE[1] * k); out[q * 4 + 2] = clamp8(b + PAGE[2] * k); out[q * 4 + 3] = clamp8(a * 255); } }
  return { out, onBlack };
}

// ═════════════════════════════ 4. Files ═════════════════════════════
const only = process.env.ONLY ? process.env.ONLY.split(',') : null;
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(1) + ' KB';
const made = [];
for (const id of Object.keys(FLAVOURS)) {
  if (only && !only.includes(id)) continue;
  const { out, onBlack } = await render(id);
  // smaller in linear light, so the bright coating against the clear outside does not darken at the edge
  const big = await sharp(out, { raw: { width: W, height: H, channels: 4 } }).resize(700, 900, { kernel: 'lanczos3' }).raw().toBuffer();
  const raw7 = { raw: { width: 700, height: 900, channels: 4 } };
  const small = await sharp(big, raw7).resize(400, 514, { kernel: 'lanczos3' }).raw().toBuffer();
  const raw4 = { raw: { width: 400, height: 514, channels: 4 } };
  const f7 = path.join(OUT_DIR, `pop-19-flavour-${id}-cut`), f4 = path.join(OUT_DIR, `pop-19-flavour-${id}-400`);
  await sharp(big, raw7).webp(WEBP_700).toFile(f7 + '.webp');
  await sharp(big, raw7).avif(AVIF_700).toFile(f7 + '.avif');
  await sharp(small, raw4).webp(WEBP_400).toFile(f4 + '.webp');
  await sharp(small, raw4).avif(AVIF_400).toFile(f4 + '.avif');
  console.log(`${id}: ${kb(f7 + '.webp')} / ${kb(f7 + '.avif')}, 400: ${kb(f4 + '.webp')} / ${kb(f4 + '.avif')}`);
  made.push(id);
  // how close the vanilla is to the hand-made one (on black, inside the pop)
  if (id === 'vanilla' && fs.existsSync(OLD_VANILLA)) {
    const mine = await sharp(onBlack, { raw: { width: W, height: H, channels: 3 } }).resize(700, 900, { kernel: 'lanczos3' }).raw().toBuffer();
    const old = await sharp(OLD_VANILLA).removeAlpha().raw().toBuffer();
    let sum = 0, n = 0, big5 = 0; const mean = [0, 0, 0], meanO = [0, 0, 0];
    for (let i = 0; i < 700 * 900; i++) { if (old[i * 3] + old[i * 3 + 1] + old[i * 3 + 2] < 60) continue; n++; for (let c = 0; c < 3; c++) { const d = Math.abs(mine[i * 3 + c] - old[i * 3 + c]); sum += d; if (d > 12) big5++; mean[c] += mine[i * 3 + c]; meanO[c] += old[i * 3 + c]; } }
    console.log(`vanilla against the hand-made one (on black): mean difference ${(sum / n / 3).toFixed(2)} levels, ${(100 * big5 / n / 3).toFixed(1)}% of samples off by more than 12; mean colour ${mean.map((v) => (v / n).toFixed(0))} against ${meanO.map((v) => (v / n).toFixed(0))}`);
    if (PREVIEW_DIR) await sharp(mine, { raw: { width: 700, height: 900, channels: 3 } }).png().toFile(path.join(PREVIEW_DIR, 'vanilla-on-black.png'));
  }
}

if (PREVIEW_DIR) {
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  const bg = { r: PAGE[0], g: PAGE[1], b: PAGE[2] };
  for (const id of made) await sharp(path.join(OUT_DIR, `pop-19-flavour-${id}-cut.webp`)).flatten({ background: bg }).png().toFile(path.join(PREVIEW_DIR, `${id}-on-page.png`));
}
