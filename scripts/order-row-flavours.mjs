// Makes the "How to order" row (public/img/pop-22-row-flavours*.webp) from the stock row of prototype 07
// (design/assets/img/pop-06-row-rose*.webp): the same photograph, with the three coatings recoloured to three flavours of the
// guide. The pale pop becomes vanilla, the two rose ones red velvet and cocoa, and the pale pop's lilac pearls white. The other
// pearls, paper cases, sticks, background and the alpha channel are left as they were. (Until December 2026: lemon, raspberry and blueberry, as pop-08-row-flavours*.)
//
//   node scripts/order-row-flavours.mjs --enhance <model.onnx> --ort <dir>   writes the five WebP files, as committed
//   node scripts/order-row-flavours.mjs                                      the same without the sharpening pass (softer)
//   ... --debug    also writes flattened PNG previews and the masks to ./tmp-order-row
//
// The names are fixed and /img is cached for a year: whenever the output changes, bump the pop-NN number (here and in
// components/Home.tsx).
//
// The sharpening pass: the photograph is soft at full size (shallow focus; its 4000x6000 original on Pexels is no sharper), so
// after recolouring, the picture is halved and brought back with a 4x super-resolution model, which redraws the edges of pearls,
// paper and outlines crisply. Model: Real-ESRGAN's realesr-general-x4v3 (BSD-3-Clause) as ONNX, 4.6 MB, e.g.
// https://huggingface.co/jonathanst29/tinier-upscale-models/resolve/main/realesr-general-x4v3.onnx. It runs on the CPU in about
// half a minute through onnxruntime-node, which is not a dependency of the site: `npm i onnxruntime-node` in any scratch
// folder and pass that package's folder as --ort.
//
// All geometry below is in the pixels of the 3200x1424 file. The phone file is another crop of the same source photograph
// (x 0-2120, y 2950-4530 against y 3200-4624, scaled to 1280 wide), so a point (x, y) sits at ((x) * sc, (y + dy) * sc) there.
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const DEBUG = process.argv.includes('--debug') ? 'tmp-order-row' : null;
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const MODEL = arg('--enhance');
const ORT = arg('--ort');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// t: the coating in plain light (where the photo's coating has luminance ref); sh: its colour deep in shade; g: contrast of the
// shading (under 1 lifts the shade: violet at the pink's luminance would go black); hl: how far the sheen goes towards white.
const looks = {
  vanilla: { t: [238, 228, 206], sh: [194, 174, 146], ref: 0.36, g: 0.9, smax: 1.12, hl: 0.12, hlA: 1.5, hlB: 2.8 }, // (a softer sheen: a stronger one blew the cream out to flat white)
  redvelvet: { t: [178, 32, 46], sh: [120, 14, 30], ref: 0.335, g: 1.0, smax: 1.5, hl: 0.4, hlA: 1.0, hlB: 2.0 },
  cocoa: { t: [152, 97, 62], sh: [112, 66, 42], ref: 0.335, g: 0.8, smax: 1.5, hl: 0.35, hlA: 1.0, hlB: 2.0 },
};
// What is left of the pink round the cocoa pop (through the rim of its paper case, rimming its pearls) is turned this warm neutral
// as a share of the pixel's own luminance per channel
const LEFTOVER = [1.1, 0.98, 0.9];
// The vanilla pop's pearls are lilac in the photograph; they are made a cool sugar white, a shade apart from the warm cream
// coating (a warm white was lost on it): each channel this share of the pixel's own luminance (linear)
const PEARL_WHITE = [1.1, 1.11, 1.15];

// Outlines, generous where a pop meets the dark and close where it meets paper or its neighbour.
const polys = {
  left: [[-20, 345], [-20, 250], [30, 268], [95, 240], [140, 215], [150, 165], [225, 140], [246, 120], [246, -20], [410, -20], [410, 190], [440, 205], [470, 222], [525, 235], [570, 238], [640, 245], [660, 300], [740, 305], [760, 372], [800, 385], [845, 400], [850, 460], [880, 470], [884, 520], [882, 560], [892, 620], [899, 680], [904, 740], [903, 780], [899, 805], [891, 822], [866, 845], [862, 868], [862, 1000], [-20, 1000]],
  mid: [[1335, 150], [1490, 150], [1495, 215], [1560, 222], [1620, 200], [1710, 205], [1790, 255], [1850, 300], [1885, 330], [1915, 385], [1955, 440], [1990, 500], [2014, 570], [2022, 630], [2016, 645], [1972, 645], [1970, 661], [1916, 661], [1915, 697], [1882, 697], [1880, 748], [1850, 748], [1847, 800], [1802, 825], [1758, 868], [1702, 890], [1658, 925], [1602, 925], [1558, 936], [1524, 925], [1480, 936], [1424, 925], [1369, 902], [1313, 892], [1258, 870], [1202, 848], [1147, 825], [1091, 790], [1047, 757], [1020, 722], [990, 715], [985, 600], [1020, 520], [1025, 440], [1085, 400], [1095, 330], [1150, 300], [1215, 295], [1290, 270], [1330, 235]],
  right: [[2400, 290], [2590, 290], [2600, 340], [2660, 368], [2700, 360], [2770, 385], [2830, 425], [2880, 470], [2925, 520], [2960, 600], [2995, 700], [3005, 800], [2980, 870], [2930, 898], [2850, 905], [2760, 908], [2680, 918], [2600, 932], [2520, 950], [2450, 975], [2400, 1000], [2370, 985], [2330, 1000], [2290, 1015], [2230, 1010], [2200, 1005], [2120, 1035], [2060, 1058], [2015, 1070], [1992, 1050], [1992, 700], [2028, 650], [2032, 590], [2080, 545], [2110, 520], [2180, 460], [2240, 400], [2320, 385], [2390, 370]],
  // the right pop's wooden stick: stays wood
  rightStick: [[2405, 250], [2578, 250], [2553, 310], [2522, 330], [2433, 345]],
};
// The pink pearls of the pale pop: centre and radius.
const pearls = [[66, 287, 26], [170, 207, 24], [201, 203, 22], [243, 167, 20], [377, 163, 23], [487, 256, 27], [497, 297, 27], [603, 274, 26], [396, 343, 29], [464, 332, 29], [421, 400, 27], [682, 342, 27], [721, 337, 24], [796, 417, 25], [812, 447, 24], [795, 497, 27], [843, 492, 27]];
// The hairline crack across the pale pop, traced roughly; the retouch finds the line itself near this path.
const crack = [[40, 432], [86, 417], [129, 408], [229, 411], [261, 423], [357, 428], [389, 431], [430, 440], [457, 456], [500, 467], [550, 492], [607, 499], [686, 531], [720, 537]];
// Lone white specks on a coating (not pearls): centre and the radius to fill.
const specks = [[1508, 596, 10]];
// A pearl that sits alone, low on the cocoa pop's shaded side, taken out with its glow; and a lit lump at the foot of the red velvet
// pop, which reads as a pale pink fleck on the red (centre, radius to fill).
// The third and fourth: smaller lit flecks either side of that lump, where the red velvet meets its case.
const strays = [[2977, 835, 38], [1292, 841, 23], [1266, 850, 15], [1312, 831, 9]]; // the second: a lit lump at the foot of the middle pop (a pale pink fleck on red)
// x of the line between the middle and the right pop
const divider = (y) => (y < 560 ? 2032 : y < 650 ? 2030 : y < 700 ? 2030 - ((y - 650) / 50) * 38 : 1992);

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

// The coating's new colour for a pixel of luminance Y: the flavour's colour times the photo's own shading, with a soft
// shoulder and a sheen that drifts to white.
function recol(L, Y) {
  const s = (Y / L.ref) ** L.g;
  const k = ss(s, 0.15, 0.95);
  const f = s <= 1 ? s : 1 + (L.smax - 1) * (1 - Math.exp(-(s - 1) / (L.smax - 1)));
  const h = L.hl * ss(s, L.hlA, L.hlB);
  return [0, 1, 2].map((c) => {
    const v = Math.min(1, (LUT[L.sh[c]] * (1 - k) + LUT[L.t[c]] * k) * f);
    return v + (1 - v) * h;
  });
}

async function recolour(file, sc, dy, name) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const px = (v) => (v * sc).toFixed(1);
  const py = (v) => ((v + dy) * sc).toFixed(1);
  const one = { raw: { width: W, height: H, channels: 1 } };
  const gray = (buf, sig) => sharp(buf, one).blur(sig).toColourspace('b-w').raw().toBuffer();
  const draw = (shapes, sig) =>
    sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="100%" height="100%" fill="#000"/>${shapes}</svg>`))
      .resize(W, H, { fit: 'fill' }).extractChannel(0).blur(sig).toColourspace('b-w').raw().toBuffer();
  const poly = (pts, sig) => draw(`<polygon points="${pts.map(([x, y]) => `${px(x)},${py(y)}`).join(' ')}" fill="#fff"/>`, sig);
  const circles = (pad, sig) => draw(pearls.map(([x, y, r]) => `<circle cx="${px(x)}" cy="${py(y)}" r="${px(r + pad)}" fill="#fff"/>`).join(''), sig);

  // 1. The crack: a thin dark ridge near its traced path, filled from both sides (a blur that skips the crack's own pixels).
  //    A stray white speck on the middle pop is filled the same way.
  {
    const d = crack.map(([x, y], k) => `${k ? 'L' : 'M'}${px(x)},${py(y)}`).join(' ');
    const band = await draw(`<path d="${d}" fill="none" stroke="#fff" stroke-width="${px(44)}" stroke-linecap="round" stroke-linejoin="round"/>`, Math.max(0.5, 3 * sc));
    // one pearl's own shadow lies on the crack: left alone
    const shadow = await draw(`<ellipse cx="${px(421)}" cy="${py(435)}" rx="${px(27)}" ry="${px(15)}" fill="#fff"/>`, Math.max(0.5, 3 * sc));
    const g8 = Buffer.alloc(N);
    for (let i = 0; i < N; i++) g8[i] = Math.round(0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]);
    const lo = await gray(g8, Math.max(1, 7 * sc));
    const fine = await gray(g8, Math.max(0.4, sc));
    const m8 = Buffer.alloc(N);
    for (let i = 0; i < N; i++) if (band[i] > 0) m8[i] = Math.round(band[i] * ss((lo[i] - fine[i]) / Math.max(lo[i], 1), 0.012, 0.03) * (1 - shadow[i] / 255));
    // the specks go the same way
    const dots = await draw(specks.map(([x, y, r]) => `<circle cx="${px(x)}" cy="${py(y)}" r="${px(r)}" fill="#fff"/>`).join(''), Math.max(0.5, 1.5 * sc));
    for (let i = 0; i < N; i++) if (dots[i] > m8[i]) m8[i] = dots[i];
    const mB = await gray(m8, Math.max(0.6, 2.5 * sc));
    const m = new Float32Array(N);
    for (let i = 0; i < N; i++) m[i] = Math.min(1, (mB[i] / 255) * 3);
    // Fills the pixels under mask m from the pixels around them: a blur that skips the masked pixels. The blur's kernel is cut
    // off at 20% of its peak by default, about 1.8 sigma out: too short to reach the middle of a filled disc, which then keeps a
    // dot of what was there. It is cut off at 0.1% instead.
    const heal = async (m, sig) => {
      const wide = (buf) => sharp(buf, one).blur({ sigma: sig, minAmplitude: 0.001 }).toColourspace('b-w').raw().toBuffer();
      const keep = Buffer.alloc(N);
      for (let i = 0; i < N; i++) keep[i] = Math.round(255 * (1 - m[i]));
      const kb = await wide(keep);
      for (let c = 0; c < 3; c++) {
        const ch = Buffer.alloc(N);
        for (let i = 0; i < N; i++) ch[i] = Math.round(data[i * 4 + c] * (1 - m[i]));
        const cb = await wide(ch);
        for (let i = 0; i < N; i++) {
          if (m[i] <= 0 || kb[i] <= 2) continue;
          const grain = ((((i * 2654435761) >>> 0) % 1000) / 1000 - 0.5) * 5; // a little grain back, so the fill is not a smooth streak
          data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(data[i * 4 + c] * (1 - m[i]) + ((cb[i] * 255) / kb[i] + grain) * m[i])));
        }
      }
    };
    await heal(m, Math.max(1.2, 6 * sc));
    // the stray pearl is a far larger hole, filled from further away
    for (const [x, y, r] of strays) {
      if ((x - r) * sc >= W) continue; // not in the phone crop
      const disc = await draw(`<circle cx="${px(x)}" cy="${py(y)}" r="${px(r)}" fill="#fff"/>`, Math.max(0.6, 3 * sc));
      await heal(Float32Array.from(disc, (v) => v / 255), Math.max(2, r * 0.65 * sc));
    }
  }

  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) Y[i] = 0.2126 * LUT[data[i * 4]] + 0.7152 * LUT[data[i * 4 + 1]] + 0.0722 * LUT[data[i * 4 + 2]];
  // smoothed copies for the colour keys (the source is a lossy WebP: its chroma comes in blocks)
  const sm = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).blur(Math.max(0.5, 1.5 * sc)).raw().toBuffer(); // of the retouched pixels: a filled speck must key as coating
  const sm4 = await sharp(data, { raw: { width: W, height: H, channels: 4 } }).blur(Math.max(0.6, 3.5 * sc)).raw().toBuffer();

  const pL = await poly(polys.left, Math.max(0.6, 2.2 * sc));
  const pM = await poly(polys.mid, Math.max(0.6, 3 * sc));
  const pR = await poly(polys.right, Math.max(0.6, 5 * sc));
  const zoneR = await poly(polys.right, Math.max(2, 22 * sc)); // the right pop and a soft margin around it
  const zoneM = await poly(polys.mid, Math.max(2, 22 * sc)); // the same for the middle pop
  const stickR = await poly(polys.rightStick, Math.max(0.6, 3 * sc));

  // 2. Left pop, bottom edge: the rim of its paper case. The coating is grey and so is the paper, so no colour key tells them
  //    apart; the rim is the strongest step up in brightness down each column, kept continuous from column to column.
  const rimX1 = Math.min(W, Math.round(862 * sc));
  const rim = new Float32Array(W).fill((866 + dy) * sc);
  {
    const y0 = Math.round((826 + dy) * sc), y1 = Math.round((918 + dy) * sc), n = y1 - y0 + 1, r = Math.max(2, Math.round(7 * sc));
    const g = new Float32Array(rimX1 * n), best = new Float32Array(rimX1 * n), from = new Int8Array(rimX1 * n);
    for (let x = 0; x < rimX1; x++) {
      for (let j = 0; j < n; j++) {
        const y = y0 + j;
        let a = 0, b = 0;
        for (let d = 1; d <= r; d++) {
          for (let e = -1; e <= 1; e++) {
            const xx = Math.min(W - 1, Math.max(0, x + e));
            a += Y[(y - d) * W + xx];
            b += Y[(y + d) * W + xx];
          }
        }
        g[x * n + j] = (b - a) / (3 * r);
      }
    }
    for (let j = 0; j < n; j++) best[j] = g[j];
    for (let x = 1; x < rimX1; x++) {
      for (let j = 0; j < n; j++) {
        let bv = -1e9, bd = 0;
        for (let d = -2; d <= 2; d++) {
          const jj = j + d;
          if (jj < 0 || jj >= n) continue;
          const v = best[(x - 1) * n + jj] - 0.004 * Math.abs(d);
          if (v > bv) { bv = v; bd = d; }
        }
        best[x * n + j] = bv + g[x * n + j];
        from[x * n + j] = bd;
      }
    }
    let j = 0, bv = -1e9;
    for (let k = 0; k < n; k++) if (best[(rimX1 - 1) * n + k] > bv) { bv = best[(rimX1 - 1) * n + k]; j = k; }
    for (let x = rimX1 - 1; x >= 0; x--) { rim[x] = y0 + j; j += from[x * n + j]; }
  }

  // 3. Left pop, pearls: made white (step 5). Each is a disc at a known place, plus whatever stands out of the coating as a small blob
  //    of magenta just around it (on its own that key is too noisy: the coating picks up pink from the pop next to it).
  const mag = Buffer.alloc(N);
  for (let i = 0; i < N; i++) {
    const R = sm4[i * 4], G = sm4[i * 4 + 1], B = sm4[i * 4 + 2];
    mag[i] = Math.max(0, Math.min(255, ((Math.min(R, B) - G) / Math.max(R, G, B, 1) + 0.1) * 800));
  }
  const magLow = await gray(mag, 45 * sc);
  const near = await circles(4, Math.max(0.5, 2 * sc));
  const core = await circles(-1, Math.max(0.5, 2.5 * sc));
  const pearl8 = Buffer.alloc(N);
  for (let i = 0; i < N; i++) pearl8[i] = Math.max(core[i], Math.round((255 * ss((mag[i] - magLow[i]) / 800, 0.012, 0.028) * near[i]) / 255));
  const pearl = await gray(pearl8, Math.max(0.5, 2.2 * sc));

  // 4. The weights: how much of each pixel is vanilla (wl), red velvet (wm), cocoa (wr), and where leftover pink turns brown (sw).
  const wl = new Float32Array(N), wm = new Float32Array(N), wr = new Float32Array(N), sw = new Float32Array(N), nt = new Float32Array(N);
  const stickA = (195 + dy) * sc, stickB = (100 + dy) * sc, stickX0 = 240 * sc, stickX1 = 415 * sc;
  const feather = Math.max(1.5, 4 * sc);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const i = y * W + x, a = ss(data[i * 4 + 3], 20, 120);
      if (a <= 0) continue;
      if (pL[i] > 0) {
        // inside the outline, opaque (the blur behind the pop is not), lit, above the rim, not a pearl
        let w = (pL[i] / 255) * ss(data[i * 4 + 3], 150, 245) * ss(Y[i], 0.03, 0.1) * ss(rim[x] - y, -feather * 0.3, feather) * (1 - Math.min(1, (pearl[i] / 255) * 1.25));
        if (x > stickX0 && x < stickX1 && y < stickA) w *= ss(y, stickB, stickA); // the coating thins out up the stick
        wl[i] = w;
      }
      const R = sm[i * 4], G = sm[i * 4 + 1], B = sm[i * 4 + 2], mx = Math.max(R, G, B, 1);
      if (pM[i] > 0 || pR[i] > 0) {
        // pink coating: red well over green (paper and pearls are nearly neutral), blue not far under green (the wooden sticks)
        const pk = ss((R - G) / mx, 0.125, 0.165) * ss((B - G) / mx, -0.15, -0.05) * a;
        wm[i] = pk * (pM[i] / 255) * ss(Y[i], 0.012, 0.05);
        wr[i] = pk * (pR[i] / 255) * ss(Y[i], 0.005, 0.011) * (1 - stickR[i] / 255);
      }
      if (zoneM[i] > 12) {
        // ...and around the red velvet pop: the paper of its case is tinted pink where the pop shows through. Next to a deep
        // red that reads as colour run onto the paper, so the paper goes back to its own lilac white (red down to blue).
        nt[i] = ss(zoneM[i] / 255, 0.06, 0.45) * ss(divider(y / sc - dy) * sc - x, -2 * sc, 6 * sc) * ss(Y[i], 0.04, 0.1) * ss((B - G) / mx, -0.12, -0.03) * ss((R - B) / mx, 0, 0.05) * a;
      }
      if (zoneR[i] > 12) {
        // what is left of the pink around the cocoa pop (it shows through the rim of its paper case, it rims the pearls)
        sw[i] = ss(zoneR[i] / 255, 0.06, 0.45) * ss(x - divider(y / sc - dy) * sc, -2 * sc, 6 * sc) * ss(Y[i], 0.02, 0.06) * ss((B - G) / mx, -0.12, -0.03) * ss((R - B) / mx, -0.01, 0.04) * a * (1 - stickR[i] / 255);
      }
    }
  }
  const toB = (m) => {
    const b = Buffer.alloc(N);
    for (let i = 0; i < N; i++) b[i] = Math.round(Math.min(1, m[i]) * 255);
    return b;
  };
  const wlS = await gray(toB(wl), Math.max(0.4, sc)), wmS = await gray(toB(wm), Math.max(0.4, sc)), wrS = await gray(toB(wr), Math.max(0.4, sc));
  const swS = await gray(toB(sw), Math.max(0.5, 2.5 * sc)), ntS = await gray(toB(nt), Math.max(0.5, 2.5 * sc));

  // The red velvet pop's edge. A pixel on the border of the coating is part coating, part paper (or pearl), so it is brighter
  // than the coating beside it; painted red at that brightness it becomes a hot pink line along the paper. Border pixels
  // are painted as dark as the coating just inside them instead.
  const insideM = await gray(wmS, Math.max(1, 5 * sc)); // 255 well inside the coating, falling off towards its border
  const reach = (buf) => sharp(buf, one).blur({ sigma: Math.max(2, 14 * sc), minAmplitude: 0.001 }).toColourspace('b-w').raw().toBuffer();
  const num8 = Buffer.alloc(N), den8 = Buffer.alloc(N);
  for (let i = 0; i < N; i++) {
    const k = (wmS[i] / 255) * ss(insideM[i] / 255, 0.9, 1);
    den8[i] = Math.round(255 * k);
    num8[i] = Math.round(255 * k * Math.sqrt(Math.min(1, Y[i])));
  }
  const numM = await reach(num8), denM = await reach(den8);
  //   Returns [luminance to paint with, share of the pixel that is coating at all]: a border pixel much brighter than the
  //   coating beside it is paper that has taken on some pink (the top edges of the folds), not coating, and is not painted.
  const coatM = (i) => {
    const e = 1 - ss(insideM[i] / 255, 0.8, 0.99);
    if (e <= 0) return [Y[i], 1];
    if (denM[i] < 4) return [Y[i], 1 - e * ss(Y[i], 0.06, 0.12)]; // a bright scrap with no coating near it (the tips of the folds beside the next pop): paper
    const near = (numM[i] / denM[i]) ** 2; // luminance of the coating nearby
    return [Y[i] * (1 - e) + Math.min(Y[i], near * 1.1) * e, 1 - e * ss(Y[i] / Math.max(near, 1e-4), 1.3, 1.8)];
  };

  // 5. Paint.
  const out = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    if (swS[i] > 0) {
      // leftover pink to the cocoa's warm brown, at the pixel's own luminance
      const t = swS[i] / 255, l = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
      for (let k = 0; k < 3; k++) out[i * 4 + k] = data[i * 4 + k] = Math.max(0, Math.min(255, Math.round(data[i * 4 + k] + (l * LEFTOVER[k] - data[i * 4 + k]) * t)));
    }
    if (ntS[i] > 0) {
      const t = ntS[i] / 255, R = data[i * 4], B = data[i * 4 + 2];
      if (R > B) out[i * 4] = data[i * 4] = Math.round(R + (B - R) * t);
    }
    if (pearl[i] > 0 && pL[i] > 0) {
      // a lilac pearl to warm white, at the pixel's own luminance
      const t = (pearl[i] / 255) * (pL[i] / 255), l = 0.2126 * LUT[data[i * 4]] + 0.7152 * LUT[data[i * 4 + 1]] + 0.0722 * LUT[data[i * 4 + 2]];
      for (let k = 0; k < 3; k++) out[i * 4 + k] = data[i * 4 + k] = toS(LUT[data[i * 4 + k]] + (l * PEARL_WHITE[k] - LUT[data[i * 4 + k]]) * t);
    }
    const [yM, shareM] = wmS[i] > 0 ? coatM(i) : [0, 0];
    const a = wlS[i] / 255, b = (wmS[i] / 255) * shareM, c = wrS[i] / 255, w = a + b + c;
    if (w <= 0.003) continue;
    const acc = [0, 0, 0];
    const add = (weight, o) => { for (let k = 0; k < 3; k++) acc[k] += weight * o[k]; };
    if (a > 0) add(a, recol(looks.vanilla, Y[i]));
    if (b > 0) add(b, recol(looks.redvelvet, yM));
    if (c > 0) add(c, recol(looks.cocoa, Y[i]));
    const ww = Math.min(1, w);
    for (let k = 0; k < 3; k++) out[i * 4 + k] = toS(LUT[data[i * 4 + k]] * (1 - ww) + (acc[k] / w) * ww);
  }

  // 6. The right pop's stick. In the photograph the coating climbs its right side in a ragged line and the silhouette steps in
  //    under the stick's corner: pink on wood hid that, violet (blueberry, before cocoa) read as a chipped stick. So the stick's right edge is
  //    carried straight down (wood copied along the stick's own axis), and the coating meets it in one clean line.
  if (2600 * sc < W) {
    const before = Buffer.from(out);
    const E = (y) => 2566.7 + 0.203 * (y - 286.7); // the stick's right edge
    const wood = await poly([[2500, 276], [E(276), 276], [E(318), 318], [2545, 327], [2520, 333], [2500, 337]], Math.max(0.5, 0.8 * sc));
    const coat = await poly([[2549, 325.5], [E(318), 318], [E(329), 329], [2581, 337], [2588, 343], [2597, 348.5], [2562, 344], [2550, 334]], Math.max(0.5, 1.1 * sc));
    const at = (x, y, c) => {
      // bilinear read of the picture as it was
      const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
      const g = (xx, yy) => before[(Math.min(H - 1, Math.max(0, yy)) * W + Math.min(W - 1, Math.max(0, xx))) * 4 + c];
      return (g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx) * (1 - fy) + (g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx) * fy;
    };
    const X = (v) => v * sc, Yy = (v) => (v + dy) * sc;
    for (let y = Math.floor(Yy(272)); y <= Math.ceil(Yy(352)); y++) {
      for (let x = Math.floor(X(2495)); x <= Math.ceil(X(2600)); x++) {
        const i = y * W + x;
        const ww = (wood[i] / 255) * ss(x, X(2506), X(2518)) * ss(y, Yy(278), Yy(300));
        const wc = coat[i] / 255;
        if (ww <= 0 && wc <= 0) continue;
        const shade = 1 - 0.14 * ss(x, X(2555), X(2578)); // the coating turns away from the light here
        for (let c = 0; c < 4; c++) {
          let v = out[i * 4 + c];
          if (ww > 0) v = v * (1 - ww) + (c === 3 ? 255 : at(x - 0.203 * 46 * sc, y - 46 * sc, c)) * ww; // wood from 46px up the stick
          if (wc > 0) {
            // coating: the collar just left of the gap, carried across row by row
            const col = (at(X(2545), y - 1, c) + at(X(2546), y, c) + at(X(2547), y + 1, c) + at(X(2544), y, c)) / 4;
            const grain = ((((i * 2654435761) >>> 0) % 1000) / 1000 - 0.5) * 4;
            v = v * (1 - wc) + (c === 3 ? 255 : col * shade + grain) * wc;
          }
          out[i * 4 + c] = Math.round(v);
        }
      }
    }
  }

  const raw = { raw: { width: W, height: H, channels: 4 } };
  if (DEBUG) {
    await mkdir(DEBUG, { recursive: true });
    await sharp(out, raw).flatten({ background: PAGE }).png().toFile(`${DEBUG}/${name}.png`);
    const masks = Buffer.alloc(N * 3);
    for (let i = 0; i < N; i++) { masks[i * 3] = wmS[i]; masks[i * 3 + 1] = wlS[i]; masks[i * 3 + 2] = wrS[i]; }
    await sharp(masks, { raw: { width: W, height: H, channels: 3 } }).png().toFile(`${DEBUG}/${name}-masks.png`);
  }
  return sharp(out, raw).png().toBuffer();
}

// The sharpening pass (see the top of the file). Colour only: the alpha channel is the photograph's soft fade and stays as it
// is. Pixels as dark as the page are left alone too, so the picture still melts into the page without a seam.
let session;
async function enhance(png, name) {
  if (!MODEL) return png;
  const ort = createRequire(import.meta.url)(resolve(ORT ?? 'node_modules/onnxruntime-node'));
  session ??= await ort.InferenceSession.create(MODEL, { graphOptimizationLevel: 'all' });
  const { data, info } = await sharp(png).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const w = Math.round(W / 2), h = Math.round(H / 2), S = 4, T = 256, PAD = 16;
  const small = await sharp(png).removeAlpha().resize(w, h, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer();
  const big = Buffer.alloc(w * S * h * S * 3);
  for (let ty = 0; ty < h; ty += T) {
    for (let tx = 0; tx < w; tx += T) {
      // a tile with a margin, so no seams show where tiles meet
      const x0 = Math.max(0, tx - PAD), y0 = Math.max(0, ty - PAD), x1 = Math.min(w, tx + T + PAD), y1 = Math.min(h, ty + T + PAD);
      const tw = x1 - x0, th = y1 - y0;
      const f = new Float32Array(3 * tw * th);
      for (let y = 0; y < th; y++) {
        for (let x = 0; x < tw; x++) {
          const i = ((y0 + y) * w + x0 + x) * 3;
          for (let c = 0; c < 3; c++) f[c * tw * th + y * tw + x] = small[i + c] / 255;
        }
      }
      const res = await session.run({ [session.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, th, tw]) });
      const o = res[session.outputNames[0]].data, ow = tw * S, oh = th * S;
      const cx = (tx - x0) * S, cy = (ty - y0) * S, cw = Math.min(T, w - tx) * S, ch = Math.min(T, h - ty) * S;
      for (let y = 0; y < ch; y++) {
        for (let x = 0; x < cw; x++) {
          const di = ((ty * S + y) * w * S + tx * S + x) * 3;
          for (let c = 0; c < 3; c++) big[di + c] = Math.max(0, Math.min(255, Math.round(o[c * ow * oh + (cy + y) * ow + cx + x] * 255)));
        }
      }
    }
  }
  const sharpRGB = await sharp(big, { raw: { width: w * S, height: h * S, channels: 3 } }).resize(W, H, { kernel: 'lanczos3', fit: 'fill' }).raw().toBuffer();
  for (let i = 0; i < N; i++) {
    const k = ss(Math.max(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]), 36, 64);
    if (k <= 0) continue;
    // the model also smooths the photo's grain away; a little goes back, or the coatings turn to plastic
    const grain = 1 + ((((i * 2654435761) >>> 0) % 1000) / 1000 - 0.5) * 0.028;
    for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.max(0, Math.min(255, Math.round(data[i * 4 + c] * (1 - k) + sharpRGB[i * 3 + c] * grain * k)));
  }
  const raw = { raw: { width: W, height: H, channels: 4 } };
  if (DEBUG) await sharp(data, raw).flatten({ background: PAGE }).png().toFile(`${DEBUG}/${name}-enhanced.png`);
  return sharp(data, raw).png().toBuffer();
}

const webp = { quality: 80, alphaQuality: 100, effort: 6, smartSubsample: true };
const save = async (png, width, name) => {
  // the smaller copies get a touch of sharpening after the resize, which softens them again
  const i = await (width ? sharp(png).resize({ width }).sharpen({ sigma: 0.7, m1: 0.5, m2: 1 }) : sharp(png)).webp(webp).toFile(`${OUT}/${name}`);
  console.log(`${name}  ${i.width}x${i.height}  ${Math.round(i.size / 1024)} KB`);
};

if (!MODEL) console.warn('No --enhance model given: writing the row WITHOUT the sharpening pass the committed files have.');
const wide = await enhance(await recolour(`${SRC}/pop-06-row-rose.webp`, 1, 0, 'wide'), 'wide');
await save(wide, null, 'pop-22-row-flavours.webp');
await save(wide, 1760, 'pop-22-row-flavours-1760.webp');
await save(wide, 1200, 'pop-22-row-flavours-1200.webp');
const phone = await enhance(await recolour(`${SRC}/pop-06-row-rose-phone.webp`, 1280 / 2120, 250, 'phone'), 'phone');
await save(phone, null, 'pop-22-row-flavours-phone.webp');
await save(phone, 800, 'pop-22-row-flavours-phone-800.webp');
