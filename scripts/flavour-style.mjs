// What the flavours' drawn pops share (scripts/box-pops.mjs and scripts/shape-thumbs.mjs both import this, so the two cannot
// drift apart): how each flavour's speckles differ from the source photo's, the brownie's borrowed light, per-flavour sheen and
// colour corrections. The guide's photographs (scripts/flavour-pops.mjs) are made the same way, in their own terms.
import sharp from 'sharp';

const LUT = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const ss = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const lin = (c) => c.map((v) => LUT[v]);

/** Sprinkle colours for funfetti, sRGB: pink, yellow, sky blue, mint, orange (twice as likely), and a violet */
export const SPRINKLES = [[244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [244, 92, 150], [252, 206, 48], [72, 170, 236], [160, 112, 226]];

/**
 * How a flavour's speckles differ from the photo's, as on the guide's pops: funfetti's are sprinkles (each stamp tinted as a whole
 * one colour of SPRINKLES), drawn larger and more of them; oreo's are cookie crumbs, a dark cocoa brown (not black: the ball's own
 * light still falls on them), crisp-edged, varied in size and depth, larger and more (paler cream crumbs, tried, read as stains);
 * on the brown coatings (grey) the speckles are only darker coating, as the photo's red-brown reads as rust there; on red velvet
 * (lift) they are only a shade darker, as the photo's dark specks read as blemishes on red.
 *   grow   drawn that much larger;  vary  each stamp's size that much either way, at random;  more  that many times as many
 *   sprinkles / crumb  what a speck's darkest part becomes, as a colour over the coating's (linear ratios)
 *   lift   a speck no darker than this share below the coating (soft), and grey
 */
const OREO_COAT = lin([214, 214, 210]);
export const SPECKLE_STYLE = {
  funfetti: { grow: 1.35, vary: 0.2, more: 1.5, sprinkles: true },
  oreo: { grow: 1.4, vary: 0.4, more: 1.45, crumb: lin([58, 42, 36]).map((v, c) => v / OREO_COAT[c]) },
  redvelvet: { lift: 0.08 },
  cocoa: { grey: 0.7 },
  brownie: { grey: 1 },
};

const blur3 = (a, w, h) => Float32Array.from(a, (_, i) => {
  const x = i % w, y = (i / w) | 0;
  let t = 0, n = 0;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const X = x + dx, Y = y + dy;
    if (X >= 0 && Y >= 0 && X < w && Y < h) { t += a[Y * w + X]; n++; }
  }
  return t / n;
});

/** A stamp (its colour over the coating, per channel, 1 = coating) restyled for a flavour; `k` is its size, times the usual */
export function styleStamp(st, style, rand) {
  if (!style) return st;
  const N = st.w * st.h, px = new Float32Array(N * 3);
  const tint = style.sprinkles ? SPRINKLES[Math.floor(rand() * SPRINKLES.length)].map((v) => Math.min(1.04, LUT[v] / 0.9)) : null;
  const crumb = style.crumb ? style.crumb.map((v) => v * (0.8 + 0.45 * rand())) : null;
  // a crumb's outline from its depth smoothed a little (the photo's speck is grainy at its edge, which read as dithered noise),
  // then cut crisply
  const D = Float32Array.from({ length: N }, (_, i) => 1 - lum([st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2]]));
  const Ds = crumb ? blur3(blur3(D, st.w, st.h), st.w, st.h) : D;
  for (let i = 0; i < N; i++) {
    const c = [st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2]], d = D[i];
    for (let ch = 0; ch < 3; ch++) {
      if (tint) px[i * 3 + ch] = 1 + (tint[ch] - 1) * ss(d, 0.03, 0.22);
      // a crumb: its middle a shade darker than its rim, which catches the light
      else if (crumb) px[i * 3 + ch] = 1 + (crumb[ch] * (1.25 - 0.4 * ss(Ds[i], 0.2, 0.6)) - 1) * ss(Ds[i], 0.07, 0.13);
      else if (style.lift) px[i * 3 + ch] = 1 - style.lift * (1 - Math.exp(-d / style.lift));
      else px[i * 3 + ch] = c[ch] + (1 - d - c[ch]) * style.grey;
    }
  }
  return { w: st.w, h: st.h, px, k: 1 + (style.vary ?? 0) * (2 * rand() - 1) };
}

/** The satin sheen's strength, where a flavour's differs from the renderer's: on the dark brownie the usual reads as a grey bloom */
export const SHEEN_K = { brownie: 0.05 };

/**
 * The brownie's coating is dark, its grain a wide share of it in linear light, and its guide pop carries a drawn gloss: a fit of its
 * own wandered (blotches, a black crescent on the shaded side). It takes the cocoa's fitted light instead, scaled per channel by the
 * two guide pops' mean coating colours.
 */
export const BORROW = { brownie: 'cocoa' };

/**
 * A last correction of each flavour's fitted colour, linear gains per channel: the fitted cocoa came out terracotta beside the
 * guide's milk chocolate, and the brownie a little light and taupe.
 */
export const COLOUR_FIX = { cocoa: [0.9, 0.9, 0.86], brownie: [0.92, 0.8, 0.66] };

/** The mean coating colour (linear) of a guide pop, over the middle of its ball, leaving out the pixels in `dark` */
export async function guideMean(file, page, { cx, cy, R }, dark) {
  const { data, info } = await sharp(file).flatten({ background: page }).raw().toBuffer({ resolveWithObject: true });
  const m = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const u = (x + 0.5 - cx) / R, v = (y + 0.5 - cy) / R;
    if (Math.hypot(u, v) > 0.8 || dark.has(y * info.width + x)) continue;
    const i = (y * info.width + x) * 3;
    for (let c = 0; c < 3; c++) m[c] += LUT[data[i + c]];
    n++;
  }
  return m.map((v) => v / n);
}

/** Every flavour's fitted light: the vanilla first (its dark marks are left out of the others' fits, see the renderers' guideShade),
 *  then the rest; the borrowers' from their lender; COLOUR_FIX on all */
export async function flavourShades(flavours, guideShade, file, page, outline, dark) {
  const shades = {};
  for (const f of ['vanilla', ...flavours.filter((f) => f !== 'vanilla' && !BORROW[f])]) shades[f] = await guideShade(f, outline);
  for (const f of flavours.filter((f) => BORROW[f])) {
    const [a, b] = [await guideMean(file(f), page, outline, dark), await guideMean(file(BORROW[f]), page, outline, dark)];
    const k = a.map((v, c) => v / b[c]), from = shades[BORROW[f]];
    shades[f] = (u, v) => from(u, v).map((c, ch) => c * k[ch]);
  }
  for (const f of Object.keys(COLOUR_FIX)) if (shades[f]) { const g = COLOUR_FIX[f], s = shades[f]; shades[f] = (u, v) => s(u, v).map((c, ch) => c * g[ch]); }
  return shades;
}
