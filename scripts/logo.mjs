// The logo: "Pops" (white, outlined), the mascot (a cake ball hugging a heart pop on a stick) and "Love" (rose script).
// The owner's file is a 24 MB SVG traced from a picture on textured paper: about 90,000 paths in 16 flat colours, six of which
// (#f4f3ee to #fefefe) draw the paper and four of which (greys) are the trace's rough edge round every shape. It is too heavy to
// serve or commit, and the paper cannot be cut away cleanly pixel by pixel, so this script redraws the logo from it once as a
// clean vector, logo.svg, and draws every file the site uses from that.
//
//   node scripts/logo.mjs <logo.svg>   redraw the owner's SVG into design/assets/img/logo.svg, then write everything below
//   node scripts/logo.mjs              only the files below, from the committed logo.svg
//   ... --debug                        also writes previews on the page colour to ./tmp-logo
//   LOGO_RENDER=<file.png>             keeps the slow 6x render of the owner's SVG there between runs
//
// Writes:
//   design/assets/img/logo.svg         the master: seven flat colours, one path each, nothing of the paper
//   public/img/logo-<hash>-*.webp      the logo for the nav and the footer: /img is cached for a year (next.config.ts), so the names
//                                      carry a hash of the logo, and lib/logo.ts (also written here) tells the pages that name
//   assets/og/logo.png                 the logo for the link preview (app/[locale]/og-image.jpg)
//   assets/og/logo-mascot.png          the mascot alone, square, for the favicon and the app icons (lib/mark.tsx)
//   app/favicon.ico                    the same mark as lib/mark.tsx draws, at 16, 32 and 48 px, for browsers that ask for /favicon.ico
//
// The redraw. The owner's SVG is rendered at 6x and every pixel is given one of the logo's colours: ink, white, cream, the
// cream's shade, the stick's tan, rose and the heart's darker pink; the six paper tones count as one "light" colour for now and
// the greys as unknown. Then the trace's noise goes: anything thinner than about 1.5 px (at 1x) is dropped (the pale rims round
// "Love" and the shapes), so are specks under about 4 px across, and every dropped or unknown pixel takes the colour nearest it.
// Which light areas are paper: the one round the logo; those walled in by ink alone that are paper-textured rather than pure
// white (the counters of "Pops"; its letters are pure white inside); and those walled in by a colour that itself touches the
// paper round the logo (the counters of "Love", which has no outline). The other light areas are white: the letters of "Pops",
// the heart's highlights, the light on the mascot; white thinner than about 3 px is the trace's halo round the mascot's lines
// and takes the colour beside it. Then every colour's edge is smoothed (a blur of each, the strongest wins). Finally each colour is traced (potrace) into one smooth path, the lower ones
// reaching a little under the colours above them so no seam shows between neighbours, the ink on top.
//
// The mascot. Its body shares an outline with the "s" of "Pops", so a crop would keep half an "s". Every opaque pixel is given
// to the nearest filled (non-outline) area; the mascot keeps the areas inside its box (the letters run outside it), which cuts
// the shared outline down the middle, and a uniform outline drawn around the result gives that side back its full stroke.
import { existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const Potrace = require('potrace/lib/Potrace.js');
const Bitmap = require('potrace/lib/types/Bitmap.js');

const LOGO = 'design/assets/img/logo.svg';
const MASTER_WIDTH = 2718; // the raster master every file below comes from (3x the owner's SVG)
const DEBUG = process.argv.includes('--debug') ? 'tmp-logo' : null;
const SOURCE = process.argv.slice(2).find((a) => !a.startsWith('--'));
const PAGE = '#1F0D17';
const INK = [21, 24, 26];

// The colours of the redraw, bottom to top: each is one path in logo.svg
const BG = 0, CREAM = 1, SHADE = 2, TAN = 3, ROSE = 4, PINK = 5, WHITE = 6, DARK = 7, LIGHT = 8, UNKNOWN = 255;
const FILL = { [CREAM]: '#fbe8d2', [SHADE]: '#e8cdbb', [TAN]: '#e5bd91', [ROSE]: '#ed9da3', [PINK]: '#de7b84', [WHITE]: '#fefefe', [DARK]: '#15181a' };
// The owner's 16 colours, and what each becomes
const SOURCE_COLOURS = [
  ['fefefe', LIGHT], ['fcfbf6', LIGHT], ['faf9f4', LIGHT], ['f8f7f2', LIGHT], ['f7f5f0', LIGHT], ['f4f3ee', LIGHT],
  ['fbe8d2', CREAM], ['ed9da3', ROSE], ['e8cdbb', SHADE], ['e5bd91', TAN], ['de7b84', PINK],
  ['b4b1ae', UNKNOWN], ['8e8684', UNKNOWN], ['67605f', DARK], ['3e3939', DARK], ['15181a', DARK],
].map(([hex, c]) => [[0, 2, 4].map((k) => parseInt(hex.slice(k, k + 2), 16)), c]);

if (SOURCE) await redraw(SOURCE);
await derive();

async function redraw(src) {
  const S = 6; // render scale: 432 dpi
  let png;
  if (process.env.LOGO_RENDER && existsSync(process.env.LOGO_RENDER)) png = await readFile(process.env.LOGO_RENDER);
  else {
    const full = await sharp(src, { density: 72 * S, limitInputPixels: false })
      .flatten({ background: '#f7f5f0' })
      .raw()
      .toBuffer({ resolveWithObject: true });
    // Only the logo's box (the paper runs far past it), found where the colours stop being paper
    const { width: FW, height: FH, channels: FC } = full.info;
    let x0 = FW, y0 = FH, x1 = 0, y1 = 0;
    for (let i = 0; i < FW * FH; i++) {
      const r = full.data[i * FC], g = full.data[i * FC + 1], b = full.data[i * FC + 2];
      const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
      if (mn >= 225 && mx - mn <= 16) continue;
      const x = i % FW, y = (i / FW) | 0;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const m = 10 * S;
    const left = Math.max(0, x0 - m), top = Math.max(0, y0 - m);
    png = await sharp(full.data, { raw: full.info, limitInputPixels: false })
      .extract({ left, top, width: Math.min(FW, x1 + m) - left, height: Math.min(FH, y1 + m) - top })
      .png()
      .toBuffer();
    if (process.env.LOGO_RENDER) await writeFile(process.env.LOGO_RENDER, png);
  }
  const { data, info } = await sharp(png, { limitInputPixels: false }).raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, C = info.channels, N = W * H;

  // 1. Every pixel takes the nearest of the owner's colours (the render's anti-aliasing blends them)
  const lab = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const r = data[i * C], g = data[i * C + 1], b = data[i * C + 2];
    let best = UNKNOWN, bd = Infinity;
    for (const [[pr, pg, pb], c] of SOURCE_COLOURS) {
      const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    lab[i] = best;
  }

  // 2. The noise: thin rims, then specks, become unknown; unknown takes the colour nearest it
  const THIN = Math.round(1.5 * S / 2); // an opening of this radius drops anything thinner than about 1.5 px at 1x
  const SPECK = (4 * S) ** 2 / 2; // about 4 px across at 1x
  holesInInk(W, H, lab); // (grey flecks inside the ink, which would otherwise open a way through it)
  openAll(W, H, lab, THIN);
  dropSpecks(W, H, lab, SPECK);
  fillUnknown(W, H, lab, (c) => c !== DARK); // (the ink stays as drawn: the halo between two lines, as between the fingers, is a gap)

  // 3. Which light areas are paper (see the top of the file)
  const paper = paperAreas(W, H, lab, (i) => data[i * C] >= 253 && data[i * C + 1] >= 253 && data[i * C + 2] >= 253);
  for (let i = 0; i < N; i++) if (lab[i] === LIGHT) lab[i] = paper[i] ? BG : WHITE;
  // The trace's pale halo round the mascot's lines is white now: anything white thinner than about 3 px goes (the letters'
  // strokes and the heart's highlights are far wider), then white specks in the paper, paper specks in the white and the like
  openAll(W, H, lab, Math.round(1.5 * S), (c) => c === WHITE);
  dropSpecks(W, H, lab, SPECK);
  fillUnknown(W, H, lab, (c) => c !== DARK);
  // The trace's wobble: each colour's edge is smoothed (every pixel takes the colour that is strongest round it, blurred)
  await smooth(W, H, lab, 0.8 * S);

  // 4. The trace, in 6x pixels, within the logo's box
  let x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let i = 0; i < N; i++) {
    if (lab[i] === BG) continue;
    const x = i % W, y = (i / W) | 0;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  const pad = S;
  const vb = [x0 - pad, y0 - pad, x1 - x0 + 1 + 2 * pad, y1 - y0 + 1 + 2 * pad];
  const UNDER = S; // how far a colour reaches under the colours drawn above it, in 6x pixels (1 px at 1x)
  const paths = [];
  for (const c of [CREAM, SHADE, TAN, ROSE, PINK, WHITE, DARK]) {
    const mask = new Uint8Array(N);
    for (let i = 0; i < N; i++) if (lab[i] === c) mask[i] = 1;
    if (c !== DARK) {
      // reach under the colours above (never into the paper, nor under the colours below)
      let front = [];
      for (let i = 0; i < N; i++) if (mask[i]) front.push(i);
      for (let step = 0; step < UNDER; step++) {
        const next = [];
        for (const i of front) {
          const x = i % W;
          for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
            if (j < 0 || j >= N || mask[j] || lab[j] === BG || lab[j] < c) continue;
            mask[j] = 1;
            next.push(j);
          }
        }
        front = next;
      }
    }
    paths.push(`<path fill="${FILL[c]}" fill-rule="evenodd" d="${trace(W, H, mask)}"/>`);
  }
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb.join(' ')}" width="${Math.round(vb[2] / S)}" height="${Math.round(vb[3] / S)}">` +
    `<title>Pops and Love</title>${paths.join('')}</svg>\n`;
  await writeFile(LOGO, svg);
  console.log('logo', LOGO, `${(svg.length / 1024).toFixed(0)} KB`, `viewBox ${vb.join(' ')}`);
}

/** One smooth outline (potrace) round the pixels where `mask` is set, as SVG path data in whole pixels */
function trace(W, H, mask) {
  const bm = new Bitmap(W, H);
  for (let i = 0; i < W * H; i++) bm.data[i] = mask[i] ? 0 : 255;
  const t = new Potrace({ threshold: 128, blackOnWhite: true, turdSize: 20, alphaMax: 1.1, optCurve: true, optTolerance: 0.5 });
  t._luminanceData = bm;
  t._imageLoaded = true;
  const tag = t.getPathTag('#000');
  const d = tag.match(/ d="([^"]*)"/)[1];
  return d
    .replace(/-?\d+(\.\d+)?/g, (n) => String(Math.round(Number(n))))
    .replace(/ ?, ?/g, ' ')
    .replace(/ ?([MCL]) /g, '$1');
}

/** A morphological opening of every colour at once (or only of the colours `which` picks): pixels in parts thinner than 2r+1
 *  become unknown */
function openAll(W, H, lab, r, which = () => true) {
  const N = W * H;
  // chessboard distance to the nearest pixel of another colour, up to r + 1
  const dist = new Uint8Array(N).fill(255);
  let front = [];
  for (let i = 0; i < N; i++) {
    if (!which(lab[i])) continue;
    const x = i % W, y = (i / W) | 0;
    let edge = false;
    for (let dy = -1; dy <= 1 && !edge; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        if (lab[yy * W + xx] !== lab[i]) { edge = true; break; }
      }
    if (edge) { dist[i] = 1; front.push(i); }
  }
  for (let d = 2; d <= r + 1 && front.length; d++) front = grow(W, H, dist, front, d, () => true);
  // the survivors grow back by r, within their own colour
  const keep = new Uint8Array(N);
  front = [];
  for (let i = 0; i < N; i++) {
    if (!which(lab[i])) keep[i] = 1;
    else if (dist[i] > r && lab[i] !== UNKNOWN) { keep[i] = 1; front.push(i); }
  }
  for (let d = 0; d < r && front.length; d++) {
    const next = [];
    for (const i of front) {
      const x = i % W, y = (i / W) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          const j = yy * W + xx;
          if (keep[j] || lab[j] !== lab[i]) continue;
          keep[j] = 1;
          next.push(j);
        }
    }
    front = next;
  }
  for (let i = 0; i < N; i++) if (!keep[i]) lab[i] = UNKNOWN;
}

/** Smooths the edges between colours: each pixel takes the colour whose blurred coverage is highest there */
async function smooth(W, H, lab, sigma) {
  const N = W * H;
  const best = new Uint8Array(N), out = new Uint8Array(N);
  for (const c of new Set(lab)) {
    const m = Buffer.alloc(N);
    for (let i = 0; i < N; i++) if (lab[i] === c) m[i] = 255;
    const b = await sharp(m, { raw: { width: W, height: H, channels: 1 }, limitInputPixels: false }).blur(sigma).extractChannel(0).raw().toBuffer();
    for (let i = 0; i < N; i++) if (b[i] > best[i]) { best[i] = b[i]; out[i] = c; }
  }
  lab.set(out);
}

/** One 8-neighbour step of a breadth-first distance: unvisited (255) pixels next to `front` that pass `ok` get distance d */
function grow(W, H, dist, front, d, ok) {
  const next = [];
  for (const i of front) {
    const x = i % W, y = (i / W) | 0;
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const j = yy * W + xx;
        if (dist[j] !== 255 || !ok(j)) continue;
        dist[j] = d;
        next.push(j);
      }
  }
  return next;
}

/** Unknown areas walled in by ink alone become ink */
function holesInInk(W, H, lab) {
  const [ul, un] = label(W, H, (i) => lab[i] === UNKNOWN);
  const open = new Uint8Array(un);
  for (let i = 0; i < W * H; i++) {
    if (ul[i] < 0) continue;
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (j < 0 || j >= W * H || (lab[j] !== DARK && lab[j] !== UNKNOWN)) open[ul[i]] = 1;
  }
  for (let i = 0; i < W * H; i++) if (ul[i] >= 0 && !open[ul[i]]) lab[i] = DARK;
}

/** Connected same-coloured areas smaller than `min` pixels become unknown */
function dropSpecks(W, H, lab, min) {
  const [cl, n] = label(W, H, (i) => lab[i] !== UNKNOWN, (i, j) => lab[i] === lab[j]);
  const size = new Float64Array(n);
  for (let i = 0; i < W * H; i++) if (cl[i] >= 0) size[cl[i]]++;
  for (let i = 0; i < W * H; i++) if (cl[i] >= 0 && size[cl[i]] < min) lab[i] = UNKNOWN;
}

/** Every unknown pixel takes the colour of the nearest known one (only of the colours `from` picks, where one can reach it) */
function fillUnknown(W, H, lab, from = () => true) {
  const N = W * H;
  let front = [];
  for (let i = 0; i < N; i++) if (lab[i] !== UNKNOWN && from(lab[i])) front.push(i);
  while (front.length) {
    const next = [];
    for (const i of front) {
      const x = i % W;
      for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
        if (j < 0 || j >= N || lab[j] !== UNKNOWN) continue;
        lab[j] = lab[i];
        next.push(j);
      }
    }
    front = next;
  }
  if (lab.includes(UNKNOWN)) fillUnknown(W, H, lab);
}

/** Which light pixels are paper: the light area round the logo; light areas walled in by ink alone that are mostly paper-
 *  textured rather than pure white (the counters of "Pops"; its letters are pure white); and light areas walled in by colours
 *  that themselves touch the paper round the logo (the counters of "Love"). Every other light area is white: the letters of
 *  "Pops", the heart's highlights, the light on the mascot */
function paperAreas(W, H, lab, pureWhite) {
  const N = W * H;
  const [ll, ln] = label(W, H, (i) => lab[i] === LIGHT);
  const [fl, fn] = label(W, H, (i) => lab[i] !== LIGHT && lab[i] !== DARK, (i, j) => lab[i] === lab[j]);
  const outer = ll[0];
  const touchesOuter = new Uint8Array(fn);
  const walls = Array.from({ length: ln }, () => new Set()); // the coloured areas round each light area (-1: ink)
  const size = new Float64Array(ln), white = new Float64Array(ln);
  for (let i = 0; i < N; i++) {
    if (ll[i] >= 0) {
      size[ll[i]]++;
      if (pureWhite(i)) white[ll[i]]++;
    }
    const x = i % W;
    for (const j of [x < W - 1 ? i + 1 : -1, i < N - W ? i + W : -1]) {
      if (j < 0 || (ll[i] >= 0) === (ll[j] >= 0)) continue;
      const l = ll[i] >= 0 ? ll[i] : ll[j], o = ll[i] >= 0 ? j : i;
      walls[l].add(lab[o] === DARK ? -1 : fl[o]);
      if (l === outer && lab[o] !== DARK) touchesOuter[fl[o]] = 1;
    }
  }
  const isPaper = walls.map((w, l) => {
    if (l === outer) return true;
    const colours = [...w].filter((f) => f >= 0);
    if (!colours.length) return white[l] / size[l] < 0.4;
    return colours.every((f) => touchesOuter[f]) && !w.has(-1);
  });
  return Uint8Array.from(ll, (l) => (l >= 0 && isPaper[l] ? 1 : 0));
}

async function derive() {
  // The raster master: logo.svg at MASTER_WIDTH
  const svgWidth = Number((await readFile(LOGO, 'utf8')).match(/ width="(\d+)"/)[1]);
  const MASTER = await sharp(LOGO, { density: (72 * MASTER_WIDTH) / svgWidth }).resize(MASTER_WIDTH).png().toBuffer();
  const { width: MW, height: MH } = await sharp(MASTER).metadata();
  if (DEBUG) await mkdir(DEBUG, { recursive: true });

  // The whole logo: nav (about 56 px tall: 1x-3x) and footer (up to about 600 px wide: 1x-2x)
  const WIDTHS = [140, 280, 420, 600, 900, 1200];
  const name = `logo-${createHash('sha256').update(MASTER).digest('hex').slice(0, 8)}`;
  for (const f of await readdir('public/img')) if (/^logo-.*\.webp$/.test(f)) await rm(`public/img/${f}`);
  for (const w of WIDTHS) {
    await sharp(MASTER).resize(w).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toFile(`public/img/${name}-${w}.webp`);
  }
  await writeFile(
    'lib/logo.ts',
    `/* Written by scripts/logo.mjs. /img is cached for a year (next.config.ts), so the logo's files carry a hash of the logo in their
   names: a new logo gets new names, and no browser keeps showing the old one. */

/** The widths the logo comes in, in px (2718×1136 at full size) */
export type LogoWidth = ${WIDTHS.join(' | ')};
export const LOGO_RATIO = 2718 / 1136;
/** The logo at one width */
export const logoSrc = (w: LogoWidth) => \`/img/${name}-\${w}.webp\`;
/** A srcset of the logo at these widths */
export const logoSrcSet = (widths: LogoWidth[]) => widths.map((w) => \`\${logoSrc(w)} \${w}w\`).join(', ');
`,
  );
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

/** Connected components (4-neighbour) of the pixels where `pred` holds, joined where `same` holds: [labels (-1 elsewhere), count] */
function label(W, H, pred, same = () => true) {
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
      if (x > 0 && lab[i - 1] < 0 && pred(i - 1) && same(i, i - 1)) { lab[i - 1] = n; stack[sp++] = i - 1; }
      if (x < W - 1 && lab[i + 1] < 0 && pred(i + 1) && same(i, i + 1)) { lab[i + 1] = n; stack[sp++] = i + 1; }
      if (i >= W && lab[i - W] < 0 && pred(i - W) && same(i, i - W)) { lab[i - W] = n; stack[sp++] = i - W; }
      if (i < N - W && lab[i + W] < 0 && pred(i + W) && same(i, i + W)) { lab[i + W] = n; stack[sp++] = i + W; }
    }
    n++;
  }
  return [lab, n];
}
