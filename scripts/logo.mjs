// The logo: "Pops" (white, outlined), the mascot (a cake ball hugging a heart pop on a stick) and "Love" (rose script).
// The owner's file is a 24 MB SVG traced from a picture on textured paper: about 90,000 paths in 16 flat colours, six of which
// (#f4f3ee to #fefefe) draw the paper. It is too heavy to serve or commit, so this script cuts the logo out of it once and keeps
// the result as a PNG master, from which it draws every file the site uses.
//
//   node scripts/logo.mjs <logo.svg>   cut the logo out of the owner's SVG into the master, then write everything below
//   node scripts/logo.mjs              only the files below, from the committed master
//   ... --debug                        also writes previews on the page colour to ./tmp-logo
//
// Writes:
//   design/assets/img/logo-cutout.png  the master: the whole logo on transparency, 3x the SVG's size (about 2700 px wide)
//   public/img/logo-*.webp             the logo for the nav and the footer
//   assets/og/logo.png                 the logo for the link preview (app/[locale]/og-image.jpg)
//   assets/og/logo-mascot.png          the mascot alone, square, for the favicon and the app icons (lib/mark.tsx)
//   app/favicon.ico                    the same mark as lib/mark.tsx draws, at 16, 32 and 48 px, for browsers that ask for /favicon.ico
//
// The cut-out. The paper is near-white and grey (all channels >= 232, spread <= 14); the logo's outlines are dark. Every
// paper-coloured pixel cannot simply go, because "Pops" is white inside its outline and the heart has white highlights. So the
// pixels are split into regions by the dark outlines, and each region's depth counted (how many outlines lie between it and the
// picture's edge): paper-coloured pixels go only at an even depth, i.e. outside the logo (0) and in the counters of "Pops" (2).
// "Love" has no outline, so its counters sit at depth 0 and go with the paper. Then the trace's posterised edge is tidied: the
// grey fringe left between the outline and the paper is dropped or takes the colour just inside it (so nothing pale rims the
// logo on the dark page), the paper texture inside the white letters becomes white, and the edge is smoothed and anti-aliased.
//
// The mascot. Its body shares an outline with the "s" of "Pops", so a crop would keep half an "s". Every opaque pixel is given
// to the nearest filled (non-outline) area; the mascot keeps the areas inside its box (the letters run outside it), which cuts
// the shared outline down the middle, and a uniform outline drawn around the result gives that side back its full stroke.
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const MASTER = 'design/assets/img/logo-cutout.png';
const DEBUG = process.argv.includes('--debug') ? 'tmp-logo' : null;
const SOURCE = process.argv.slice(2).find((a) => !a.startsWith('--'));
const PAGE = '#1F0D17';
const INK = [21, 24, 26];
const WHITE = [254, 254, 253];

if (SOURCE) await cutOut(SOURCE);
await derive();

async function cutOut(src) {
  const { data, info } = await sharp(src, { density: 216, limitInputPixels: false })
    .flatten({ background: '#f7f5f0' })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels, N = W * H;
  const T = new Uint8Array(N); // paper-coloured
  const D = new Uint8Array(N); // outline
  for (let i = 0; i < N; i++) {
    const r = data[i * C], g = data[i * C + 1], b = data[i * C + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    if (mn >= 232 && mx - mn <= 14) T[i] = 1;
    else if (0.299 * r + 0.587 * g + 0.114 * b < 150) D[i] = 1;
  }
  const [rl, rn] = label(W, H, (i) => !D[i]);
  const [dl, dn] = label(W, H, (i) => D[i] === 1);
  // Regions and outlines touch alternately: walk out from the paper round the edge, one outline at a time
  const rAdj = Array.from({ length: rn }, () => new Set());
  const dAdj = Array.from({ length: dn }, () => new Set());
  for (let i = 0; i < N; i++) {
    const x = i % W;
    for (const j of [x < W - 1 ? i + 1 : -1, i < N - W ? i + W : -1]) {
      if (j < 0 || D[i] === D[j]) continue;
      const r = D[i] ? rl[j] : rl[i], d = D[i] ? dl[i] : dl[j];
      rAdj[r].add(d);
      dAdj[d].add(r);
    }
  }
  const depth = new Int32Array(rn).fill(-1);
  depth[rl[0]] = 0;
  const dSeen = new Uint8Array(dn);
  for (let q = [rl[0]]; q.length; ) {
    const next = [];
    for (const r of q)
      for (const d of rAdj[r]) {
        if (dSeen[d]) continue;
        dSeen[d] = 1;
        for (const r2 of dAdj[d]) if (depth[r2] < 0) { depth[r2] = depth[r] + 1; next.push(r2); }
      }
    q = next;
  }
  const bg = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (T[i] && !D[i] && depth[rl[i]] % 2 === 0) bg[i] = 1;

  // The white letters: odd-depth regions that are mostly pure white (the heart's highlights are small parts of pink regions)
  const rW = new Float64Array(rn), rN = new Float64Array(rn);
  for (let i = 0; i < N; i++) {
    if (D[i]) continue;
    rN[rl[i]]++;
    if (data[i * C] >= 250 && data[i * C + 1] >= 250 && data[i * C + 2] >= 250) rW[rl[i]]++;
  }
  const whiteRegion = Uint8Array.from({ length: rn }, (_, r) => (depth[r] % 2 === 1 && rW[r] / rN[r] > 0.4 ? 1 : 0));

  const R = 6; // the edge band, in px from the paper
  let dist = chebyshev(W, H, bg, R);
  const BG = [247, 245, 240];
  const strength = (c) => Math.max(...c.map((v, k) => (v > BG[k] ? (v - BG[k]) / (255 - BG[k]) : (BG[k] - v) / BG[k])));
  const rgb = new Uint8Array(N * 3);
  const unknown = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (bg[i]) continue;
    const c = [data[i * C], data[i * C + 1], data[i * C + 2]];
    if (dist[i] <= R && strength(c) < 0.5) {
      bg[i] = 1; // closer to the paper than to the ink or the rose
      continue;
    }
    const mn = Math.min(...c), mx = Math.max(...c);
    if (mx - mn > 24) rgb.set(c, i * 3);
    else if ((c[0] + c[1] + c[2]) / 3 < 150) rgb.set(INK, i * 3);
    else if (mn >= 250 || whiteRegion[rl[i]]) rgb.set(WHITE, i * 3);
    else unknown[i] = 1; // a pale grey fringe inside the mascot: takes the colour beside it
  }
  dist = chebyshev(W, H, bg, R);
  // The band and the fringes take the colour of the solid pixels next to them; it also spills past the edge for the soft alpha
  const solid = new Uint8Array(N);
  let front = [];
  for (let i = 0; i < N; i++) if (!bg[i] && dist[i] > R && !unknown[i]) { solid[i] = 1; front.push(i); }
  for (let step = 0; step < 40 && front.length; step++) {
    const next = [];
    for (const i of front) {
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= N || solid[j]) continue;
        solid[j] = 1;
        rgb.copyWithin(j * 3, i * 3, i * 3 + 3);
        next.push(j);
      }
    }
    front = next;
  }
  const mask = Buffer.alloc(N);
  for (let i = 0; i < N; i++) mask[i] = bg[i] ? 0 : 255;
  const soft = await sharp(mask, { raw: { width: W, height: H, channels: 1 } }).median(5).blur(1.4).extractChannel(0).raw().toBuffer();
  const rgbM = await sharp(Buffer.from(rgb), { raw: { width: W, height: H, channels: 3 } }).median(5).raw().toBuffer();
  const out = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    out[i * 4] = rgbM[i * 3];
    out[i * 4 + 1] = rgbM[i * 3 + 1];
    out[i * 4 + 2] = rgbM[i * 3 + 2];
    out[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(((soft[i] - 40) * 255) / 175)));
  }
  await sharp(out, { raw: { width: W, height: H, channels: 4 } }).trim({ threshold: 0 }).png({ compressionLevel: 9 }).toFile(MASTER);
  console.log('master', MASTER, await sharp(MASTER).metadata().then((m) => `${m.width}x${m.height}`));
}

async function derive() {
  const master = sharp(MASTER);
  const { width: MW, height: MH } = await master.metadata();
  if (DEBUG) await mkdir(DEBUG, { recursive: true });

  // The whole logo: nav (about 56 px tall: 1x-3x) and footer (up to about 600 px wide: 1x-2x)
  for (const w of [140, 280, 420, 600, 900, 1200]) {
    await sharp(MASTER).resize(w).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`public/img/logo-${w}.webp`);
  }
  await sharp(MASTER).resize(720).png({ compressionLevel: 9 }).toFile('assets/og/logo.png');

  const mascot = await mascotOnly(MASTER, MW, MH);
  await sharp(mascot).png({ compressionLevel: 9 }).toFile('assets/og/logo-mascot.png');
  console.log('logo', `${MW}x${MH}`, 'mascot', await sharp(mascot).metadata().then((m) => `${m.width}x${m.height}`));

  // favicon.ico: an icon directory of PNGs (every browser since IE reads PNG entries), the mascot at 94% on the page colour
  const sizes = [16, 32, 48];
  const pngs = await Promise.all(
    sizes.map(async (px) => {
      const side = Math.round(px * 0.94);
      const m = await sharp(mascot).resize(side).toBuffer();
      return sharp({ create: { width: px, height: px, channels: 4, background: PAGE } })
        .composite([{ input: m, left: Math.floor((px - side) / 2), top: Math.floor((px - side) / 2) }])
        .png({ compressionLevel: 9 })
        .toBuffer();
    }),
  );
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((px, k) => {
    const e = 6 + 16 * k;
    head.writeUInt8(px, e);
    head.writeUInt8(px, e + 1);
    head.writeUInt16LE(1, e + 4); // colour planes
    head.writeUInt16LE(32, e + 6); // bits per pixel
    head.writeUInt32LE(pngs[k].length, e + 8);
    head.writeUInt32LE(offset, e + 12);
    offset += pngs[k].length;
  });
  await writeFile('app/favicon.ico', Buffer.concat([head, ...pngs]));

  if (DEBUG) {
    await sharp(MASTER).resize(1400).flatten({ background: PAGE }).png().toFile(`${DEBUG}/logo-on-page.png`);
    await sharp(mascot).flatten({ background: PAGE }).png().toFile(`${DEBUG}/mascot-on-page.png`);
  }
}

/** The mascot alone, square, with its outline restored where it met the "s" */
async function mascotOnly(file, W, H) {
  const { data } = await sharp(file).raw().toBuffer({ resolveWithObject: true });
  const N = W * H;
  const opaque = (i) => data[i * 4 + 3] > 0;
  const ink = (i) => {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    return Math.max(r, g, b) - Math.min(r, g, b) <= 30 && (r + g + b) / 3 < 110;
  };
  const fill = (i) => data[i * 4 + 3] > 128 && !ink(i);
  // The mascot's box, in the master's pixels: its outline's extent between the "s" and the "L" (found by eye on the master)
  const BOX = { x0: 0.35 * W, x1: 0.66 * W, y0: 0, y1: 0.85 * H };
  const [fl, fn] = label(W, H, fill);
  const box = Array.from({ length: fn }, () => [W, H, 0, 0]);
  for (let i = 0; i < N; i++) {
    if (fl[i] < 0) continue;
    const b = box[fl[i]], x = i % W, y = (i / W) | 0;
    if (x < b[0]) b[0] = x;
    if (y < b[1]) b[1] = y;
    if (x > b[2]) b[2] = x;
    if (y > b[3]) b[3] = y;
  }
  // ... and the letters' white is not the mascot's, even where a piece of the "s" falls inside that box (the heart's white
  // highlights are far smaller)
  const area = new Float64Array(fn), white = new Float64Array(fn);
  for (let i = 0; i < N; i++) {
    if (fl[i] < 0) continue;
    area[fl[i]]++;
    if (Math.min(data[i * 4], data[i * 4 + 1], data[i * 4 + 2]) >= 245) white[fl[i]]++;
  }
  const isMascot = box.map(
    ([x0, y0, x1, y1], c) =>
      x0 >= BOX.x0 && x1 <= BOX.x1 && y0 >= BOX.y0 && y1 <= BOX.y1 && !(area[c] > 3000 && white[c] / area[c] > 0.8),
  );
  // Every opaque pixel goes to its nearest fill
  const owner = new Int32Array(N).fill(-1);
  let front = [];
  for (let i = 0; i < N; i++) if (fl[i] >= 0) { owner[i] = fl[i]; front.push(i); }
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= N || owner[j] >= 0 || !opaque(j)) continue;
        owner[j] = owner[i];
        next.push(j);
      }
    }
    front = next;
  }
  const keep = new Uint8Array(N);
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < N; i++) {
    if (owner[i] < 0 || !isMascot[owner[i]]) continue;
    keep[i] = 1;
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  // Only the mascot itself: crumbs of the "s" small enough to pass the test above stand apart from it
  {
    const [kl, kn] = label(W, H, (i) => keep[i] === 1 && data[i * 4 + 3] > 64);
    const size = new Float64Array(kn);
    for (let i = 0; i < N; i++) if (kl[i] >= 0) size[kl[i]]++;
    const main = size.indexOf(Math.max(...size));
    x0 = W;
    y0 = H;
    x1 = 0;
    y1 = 0;
    for (let i = 0; i < N; i++) {
      if (!keep[i]) continue;
      if (kl[i] !== main && (kl[i] >= 0 || data[i * 4 + 3] === 0)) {
        keep[i] = 0;
        continue;
      }
      const x = i % W, y = (i / W) | 0;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  const own = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) if (keep[i]) data.copy(own, i * 4, i * 4, i * 4 + 4);
  // The restored outline: the mascot's silhouette grown by about half a stroke, in ink, under the mascot
  const STROKE = 12;
  const sil = Buffer.alloc(N);
  for (let i = 0; i < N; i++) sil[i] = keep[i] ? own[i * 4 + 3] : 0;
  const grown = await sharp(sil, { raw: { width: W, height: H, channels: 1 } })
    .blur(STROKE / 2)
    .extractChannel(0)
    .raw()
    .toBuffer();
  const under = Buffer.alloc(N * 4);
  for (let i = 0; i < N; i++) {
    under[i * 4] = INK[0];
    under[i * 4 + 1] = INK[1];
    under[i * 4 + 2] = INK[2];
    under[i * 4 + 3] = Math.max(0, Math.min(255, Math.round((grown[i] - 8) * 4)));
  }
  const pad = STROKE * 2;
  const left = Math.max(0, x0 - pad), top = Math.max(0, y0 - pad);
  const w = Math.min(W, x1 + pad) - left, h = Math.min(H, y1 + pad) - top;
  const side = Math.max(w, h);
  // (sharp composites after it extracts, so the two steps are two pipelines)
  const whole = await sharp(under, { raw: { width: W, height: H, channels: 4 } })
    .composite([{ input: own, raw: { width: W, height: H, channels: 4 } }])
    .png()
    .toBuffer();
  const layered = await sharp(whole).extract({ left, top, width: w, height: h }).png().toBuffer();
  return sharp(layered)
    .extend({
      left: Math.floor((side - w) / 2),
      right: Math.ceil((side - w) / 2),
      top: Math.floor((side - h) / 2),
      bottom: Math.ceil((side - h) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toBuffer()
    .then((square) => sharp(square).resize(512).png().toBuffer());
}

/** Connected components (4-neighbour) of the pixels where `pred` holds: [labels (-1 elsewhere), count] */
function label(W, H, pred) {
  const N = W * H;
  const lab = new Int32Array(N).fill(-1);
  const stack = new Int32Array(N);
  let n = 0;
  for (let s = 0; s < N; s++) {
    if (!pred(s) || lab[s] >= 0) continue;
    let sp = 0;
    stack[sp++] = s;
    lab[s] = n;
    while (sp) {
      const i = stack[--sp], x = i % W;
      if (x > 0 && lab[i - 1] < 0 && pred(i - 1)) { lab[i - 1] = n; stack[sp++] = i - 1; }
      if (x < W - 1 && lab[i + 1] < 0 && pred(i + 1)) { lab[i + 1] = n; stack[sp++] = i + 1; }
      if (i >= W && lab[i - W] < 0 && pred(i - W)) { lab[i - W] = n; stack[sp++] = i - W; }
      if (i < N - W && lab[i + W] < 0 && pred(i + W)) { lab[i + W] = n; stack[sp++] = i + W; }
    }
    n++;
  }
  return [lab, n];
}

/** Chessboard distance from the `mask` pixels, up to `max` (255 beyond) */
function chebyshev(W, H, mask, max) {
  const N = W * H;
  const dist = new Uint8Array(N).fill(255);
  let front = [];
  for (let i = 0; i < N; i++) if (mask[i]) { dist[i] = 0; front.push(i); }
  for (let d = 1; d <= max; d++) {
    const next = [];
    for (const i of front) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (dist[j] === 255) { dist[j] = d; next.push(j); }
        }
    }
    front = next;
  }
  return dist;
}
