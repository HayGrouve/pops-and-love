// Makes the hero bouquet in the flavours of the guide (public/img/pop-10-hero-flavours*, assets/og/hero-bouquet.jpg) from the
// chocolate bouquet of prototype 07 (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin): the same photograph,
// with each of the eight coatings recoloured to one of the six flavours. Sticks, vase, background and the alpha channel are left
// as they were.
//
//   node scripts/hero-flavours.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-flavours.mjs --debug <dir>    also writes flattened PNG previews and the pops' outlines to <dir>
//   node scripts/hero-flavours.mjs --preview <dir>  only the previews of the wide-screen cut, nothing else (a quick look)
//
// The colours are not typed in: each flavour is measured from its own pop in the guide (public/img/pop-flavour-*-cut.webp), as
// the colour its coating takes at each brightness, so a pop here looks like its pop there. Which pop gets which flavour is
// FLAVOURS below; change it and re-run.
//
// The pops overlap and are all one brown, so no colour tells them apart. Each has a seed, a rough outline well inside it (SEEDS),
// and the seeds grow outwards over the photograph's edges (a watershed), so two pops meet where the picture has its edge between
// them. All geometry is in the pixels of the 1760x2328 file; the 1200-wide lit file is the same crop, scaled.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const PREVIEW = arg('--preview');
const DEBUG = PREVIEW ?? arg('--debug');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// A: the top of the bouquet, at the back. B: back left. C: the middle, behind the two front pops. D: back right. E: far left
// (the headline's end lies over it on wide screens, so it stays a deep colour). F, G: the two big pops in front. H: far right.
const FLAVOURS = { A: 'vanilla', B: 'caramel', C: 'lemon', D: 'strawberry', E: 'blueberry', F: 'raspberry', G: 'blueberry', H: 'raspberry' };
// One or more outlines per pop. C's second one is its underside, which shows in the gap between the two front pops.
const SEEDS = {
  A: [[[710, 130], [780, 100], [880, 80], [980, 90], [1060, 140], [1060, 190], [950, 210], [830, 225], [760, 250], [710, 230]]],
  B: [[[380, 250], [450, 215], [560, 205], [660, 215], [690, 260], [650, 320], [520, 340], [420, 330], [370, 300]]],
  C: [
    [[760, 300], [850, 250], [1000, 240], [1100, 280], [1120, 340], [1050, 400], [950, 420], [870, 440], [800, 420], [740, 360]],
    [[848, 470], [900, 462], [918, 480], [900, 510], [870, 522], [850, 515]],
  ],
  D: [[[1150, 230], [1250, 190], [1400, 185], [1500, 210], [1560, 280], [1540, 340], [1450, 370], [1300, 380], [1180, 360], [1140, 300]]],
  E: [[[96, 464], [192, 400], [290, 380], [295, 700], [295, 780], [330, 815], [360, 835], [330, 848], [260, 852], [200, 850], [150, 838], [100, 780], [80, 672]]],
  F: [[[330, 520], [360, 450], [430, 400], [530, 375], [640, 375], [760, 410], [810, 480], [810, 600], [840, 700], [790, 800], [680, 870], [500, 880], [380, 840], [330, 760], [320, 640]]],
  G: [[[920, 560], [960, 480], [1050, 440], [1150, 440], [1250, 470], [1320, 560], [1330, 680], [1290, 800], [1180, 880], [1040, 890], [940, 820], [900, 700]]],
  H: [[[1345, 450], [1420, 430], [1550, 430], [1640, 480], [1690, 600], [1680, 720], [1600, 800], [1480, 830], [1400, 780], [1370, 640], [1345, 540]]],
};
const POPS = Object.keys(SEEDS);
// The six sticks, measured: where each comes out of its pop into the light (top) and the two edges of its lit part (x = k y + c).
// Each is fenced off from 30 px above that, with a 12 px margin for its shaded side: inside, only dark brown is coating (the collar
// where the stick enters its pop), since the shaded wood is as orange as the coating.
const STICKS = [
  { top: 890, l: [0.3506, 112.8], r: [0.3596, 143.5] },
  { top: 891, l: [0.2356, 420.2], r: [0.2646, 423.1] },
  { top: 764, l: [-0.0965, 918.3], r: [-0.012, 884.7] },
  { top: 915, l: [-0.1894, 1201.1], r: [-0.166, 1215.7] },
  { top: 919, l: [-0.2404, 1388.2], r: [-0.2383, 1427.8] },
  { top: 838, l: [-0.4204, 1660], r: [-0.3714, 1654.1] },
];
// Below LOW (1760 px) there is no coating, only sticks, and nothing is changed from BOTTOM down (the vase starts at about 1080).
const LOW = 960, BOTTOM = 1010;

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

// A flavour as its pop in the guide shows it: its median brightness, and its colour (linear RGB over luminance) at each brightness,
// in bins of equal count. The darkest 15% are left out (the chocolate drizzle and speckles), and so are the edge of the ball,
// where it meets the dark.
async function measure(id) {
  const file = `public/img/pop-flavour-${id}-cut.webp`;
  const { data: alpha, info } = await sharp(file).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const data = await sharp(file).flatten({ background: PAGE }).raw().toBuffer();
  const W = info.width;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < 480; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] > 100) { sx += x; sy += y; n++; }
  const cx = sx / n, cy = sy / n, r = Math.sqrt(n / Math.PI);
  const px = [];
  for (let y = 0; y < 480; y++) {
    for (let x = 0; x < W; x++) {
      if (Math.hypot(x - cx, y - cy) > 0.88 * r) continue;
      const i = (y * W + x) * 3, l = [LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]];
      px.push([0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2], l]);
    }
  }
  px.sort((a, b) => a[0] - b[0]);
  const med = px[px.length >> 1][0];
  const lo = Math.floor(px.length * 0.15), hi = Math.floor(px.length * 0.995), BINS = 24, bins = [];
  for (let b = 0; b < BINS; b++) {
    const part = px.slice(lo + Math.floor(((hi - lo) * b) / BINS), lo + Math.floor(((hi - lo) * (b + 1)) / BINS));
    bins.push({ y: quantile(part.map((p) => p[0]), 0.5), c: [0, 1, 2].map((k) => quantile(part.map((p) => p[1][k] / Math.max(p[0], 1e-4)), 0.5)) });
  }
  return { id, med, bins };
}

// Brightness: the photo's coating at its median (ref) becomes the guide pop at its median, and darker stays in proportion. Lighter
// is let through in proportion too as long as the photo's brightest coating (top) stays under TOP; for the pale flavours
// (vanilla, lemon, strawberry) it is eased off in the log domain, smoothly from the median up, so the top lands on TOP instead of
// burning out. h(u) = g u + (1 - g) u0 (1 - e^(-u / u0)), u = ln(Y / ref): slope 1 at the median, g further up.
const TOP = 0.92, U0 = 0.35;
const h = (u, g) => g * u + (1 - g) * U0 * (1 - Math.exp(-u / U0));
function curve(f, ref, top) {
  const uTop = Math.log(top / ref), want = Math.log(TOP / f.med);
  if (uTop <= want) return 1;
  let a = 0, b = 1;
  for (let k = 0; k < 40; k++) {
    const g = (a + b) / 2;
    if (h(uTop, g) > want) b = g;
    else a = g;
  }
  return a;
}

// The new coating for a pixel of luminance Y, in the guide pop's colour at that brightness. Past the guide's brightest bin the
// colour drifts to white (sheen, sugar), and the brightness rolls off under 1 instead of clipping.
function recol(f, Y, ref) {
  const u = Math.log(Math.max(Y, 1e-5) / ref);
  let y = f.med * Math.exp(u <= 0 ? u : h(u, f.g));
  const knee = 0.8;
  if (y > knee) y = knee + (0.97 - knee) * (1 - Math.exp(-(y - knee) / (0.97 - knee)));
  const b = f.bins;
  let c;
  if (y <= b[0].y) c = b[0].c;
  else if (y >= b[b.length - 1].y) {
    const t = ss(y, b[b.length - 1].y, 0.97);
    c = b[b.length - 1].c.map((v) => v + (1 - v) * t);
  } else {
    let k = 1;
    while (b[k].y < y) k++;
    const t = (y - b[k - 1].y) / (b[k].y - b[k - 1].y);
    c = [0, 1, 2].map((j) => b[k - 1].c[j] * (1 - t) + b[k].c[j] * t);
  }
  const out = c.map((v) => v * y);
  const m = Math.max(...out);
  return m > 1 ? out.map((v) => v / m) : out;
}

// Grows the seeds over the picture: pixels are claimed in order of how strong an edge they sit on (weakest first, ties in the
// order they were reached), so the fronts of two pops meet on the strongest edge between them.
function watershed(lab, G, W, H) {
  const N = W * H, hk = new Float32Array(N), hv = new Int32Array(N), hs = new Int32Array(N);
  let hn = 0, seq = 0;
  const lt = (a, b) => hk[a] < hk[b] || (hk[a] === hk[b] && hs[a] < hs[b]);
  const swap = (a, b) => {
    const k = hk[a], v = hv[a], s = hs[a];
    hk[a] = hk[b]; hv[a] = hv[b]; hs[a] = hs[b];
    hk[b] = k; hv[b] = v; hs[b] = s;
  };
  const push = (k, v) => {
    let i = hn++;
    hk[i] = k; hv[i] = v; hs[i] = seq++;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!lt(i, p)) break;
      swap(i, p);
      i = p;
    }
  };
  const pop = () => {
    const v = hv[0];
    hn--;
    hk[0] = hk[hn]; hv[0] = hv[hn]; hs[0] = hs[hn];
    for (let i = 0; ; ) {
      let c = 2 * i + 1;
      if (c >= hn) break;
      if (c + 1 < hn && lt(c + 1, c)) c++;
      if (!lt(c, i)) break;
      swap(i, c);
      i = c;
    }
    return v;
  };
  for (let i = 0; i < N; i++) if (lab[i]) push(G[i], i);
  while (hn) {
    const i = pop(), x = i % W, y = (i / W) | 0;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1]) {
      if (j < 0 || lab[j]) continue;
      lab[j] = lab[i];
      push(G[j], j);
    }
  }
}

async function recolour(file, sc, name, flavours) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = Math.min(info.height, Math.round(BOTTOM * sc)), N = W * H;
  const one = { raw: { width: W, height: H, channels: 1 } };
  const gray = (buf, sigma) => sharp(buf, one).blur(sigma).toColourspace('b-w').raw().toBuffer();
  const draw = async (shapes) =>
    sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#000"/>${shapes}</svg>`))
      .extractChannel(0).raw().toBuffer();
  const pts = (poly) => poly.map(([x, y]) => `${(x * sc).toFixed(1)},${(y * sc).toFixed(1)}`).join(' ');

  // 1. Which pop each pixel belongs to.
  const luma = Buffer.alloc(N);
  for (let i = 0; i < N; i++) luma[i] = Math.round(0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]);
  const sm = await gray(luma, Math.max(0.6, 1.6 * sc));
  const G = new Float32Array(N);
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      const gx = sm[i + 1 - W] + 2 * sm[i + 1] + sm[i + 1 + W] - sm[i - 1 - W] - 2 * sm[i - 1] - sm[i - 1 + W];
      const gy = sm[i + W - 1] + 2 * sm[i + W] + sm[i + W + 1] - sm[i - W - 1] - 2 * sm[i - W] - sm[i - W + 1];
      G[i] = Math.hypot(gx, gy);
    }
  }
  const lab = new Uint8Array(await draw(POPS.map((p, k) => SEEDS[p].map((poly) => `<polygon points="${pts(poly)}" fill="rgb(${k + 1},0,0)"/>`).join('')).join('')));
  watershed(lab, G, W, H);
  // each pop's share of a pixel, softened over a pixel or two so the colours meet without a stair-stepped seam
  const share = [];
  for (let k = 0; k < POPS.length; k++) {
    const m = Buffer.alloc(N);
    for (let i = 0; i < N; i++) m[i] = lab[i] === k + 1 ? 255 : 0;
    share.push(await gray(m, Math.max(0.5, 1.4 * sc)));
  }

  // 2. Which pixels are coating: above the sticks, everything that is not transparent (coating, its sugar crystals, and the
  //    cut-out's edge, a few pixels of the grey backdrop it was cut from, which left as it was makes a khaki rim around a
  //    coloured pop). On the sticks, plainly brown and dark only: green well under red (the wood has them nearly equal, its
  //    warmest parts up to 0.88 of red; the coating stays under 0.82), and in shade.
  const sm4 = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).extract({ left: 0, top: 0, width: W, height: H }).blur(Math.max(0.5, sc)).raw().toBuffer();
  const sticks = await draw(
    STICKS.map(({ top, l, r }) => {
      const t = top - 30, b = BOTTOM + 10, x = ([k, c], y, d) => k * y + c + d;
      return `<polygon points="${pts([[x(l, t, -12), t], [x(r, t, 12), t], [x(r, b, 12), b], [x(l, b, -12), b]])}" fill="#fff"/>`;
    }).join(''),
  );
  const Y = new Float32Array(N), brown = Buffer.alloc(N), coat = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    Y[i] = 0.2126 * LUT[data[i * 4]] + 0.7152 * LUT[data[i * 4 + 1]] + 0.0722 * LUT[data[i * 4 + 2]];
    if (data[i * 4 + 3] === 0) continue;
    const R = Math.max(sm4[i * 4], 1), Gc = sm4[i * 4 + 1], B = sm4[i * 4 + 2];
    brown[i] = Math.round(255 * ss(0.86 - Gc / R, 0, 0.04) * ss((Gc - B) / R, 0.06, 0.13));
    coat[i] = (sticks[i] ? (brown[i] / 255) * (1 - ss(luma[i], 105, 125)) : 1) * (1 - ss((i / W) | 0, LOW * sc, BOTTOM * sc));
  }
  // the photo's own median coating brightness, over the two front pops (the rest are partly hidden or darkened on purpose), and
  // its brightest, over all of them
  const front = [], all = [];
  const F = POPS.indexOf('F') + 1, Gp = POPS.indexOf('G') + 1;
  for (let i = 0; i < N; i += 5) {
    if (brown[i] < 230) continue;
    all.push(Y[i]);
    if (lab[i] === F || lab[i] === Gp) front.push(Y[i]);
  }
  const ref = quantile(front, 0.5), top = quantile(all, 0.995);
  const fl = {};
  for (const [id, f] of Object.entries(flavours)) fl[id] = { ...f, g: curve(f, ref, top) };

  // 3. Paint.
  const out = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    const w = coat[i];
    if (w <= 0) continue;
    const acc = [0, 0, 0];
    let tot = 0;
    for (let k = 0; k < POPS.length; k++) {
      const s = share[k][i] / 255;
      if (s <= 0) continue;
      const c = recol(fl[FLAVOURS[POPS[k]]], Y[i], ref);
      for (let j = 0; j < 3; j++) acc[j] += s * c[j];
      tot += s;
    }
    if (tot <= 0) continue;
    for (let j = 0; j < 3; j++) out[i * 4 + j] = toS(LUT[data[i * 4 + j]] * (1 - w) + (acc[j] / tot) * w);
  }

  const raw = { raw: { width: info.width, height: info.height, channels: 4 } };
  if (DEBUG) {
    await mkdir(DEBUG, { recursive: true });
    await sharp(out, raw).flatten({ background: PAGE }).png().toFile(`${DEBUG}/${name}.png`);
    const edges = Buffer.from(await sharp(out, raw).flatten({ background: PAGE }).extract({ left: 0, top: 0, width: W, height: H }).raw().toBuffer());
    for (let i = 0; i < N; i++) {
      const x = i % W, y = (i / W) | 0;
      if (coat[i] < 0.5) continue;
      if ((x < W - 1 && lab[i + 1] !== lab[i]) || (y < H - 1 && lab[i + W] !== lab[i])) edges.set([255, 255, 0], i * 3);
    }
    await sharp(edges, { raw: { width: W, height: H, channels: 3 } }).png().toFile(`${DEBUG}/${name}-outlines.png`);
    const cm = Buffer.alloc(N);
    for (let i = 0; i < N; i++) cm[i] = Math.round(coat[i] * 255);
    await sharp(cm, one).png().toFile(`${DEBUG}/${name}-coat.png`);
    console.log(`${name}: coating median ${ref.toFixed(3)}, top ${top.toFixed(3)}; ${Object.values(fl).map((f) => `${f.id} g ${f.g.toFixed(2)}`).join(', ')}`);
    const per = POPS.map((p, k) => {
      const v = [];
      for (let i = 0; i < N; i += 3) if (brown[i] >= 230 && lab[i] === k + 1) v.push(Y[i]);
      return `${p} ${[0.1, 0.5, 0.9, 0.99].map((q) => quantile(v, q).toFixed(3)).join('/')}`;
    });
    console.log(`  per pop p10/p50/p90/p99: ${per.join('  ')}`);
  }
  return sharp(out, raw).png().toBuffer();
}

const flavours = {};
for (const id of new Set(Object.values(FLAVOURS))) flavours[id] = await measure(id);

const cut = await recolour(`${SRC}/pop-06-hero-vase-cut.webp`, 1, 'cut', flavours);
if (!PREVIEW) {
  const webp = { quality: 80, alphaQuality: 100, effort: 6, smartSubsample: true };
  const avif = { quality: 60, effort: 9, chromaSubsampling: '4:4:4' }; // as the bouquet's first AVIFs: about half the WebP's bytes
  // the sizes the chocolate bouquet had, which components/Home.tsx declares
  const save = async (png, size, name) => {
    for (const [ext, opts] of [['webp', webp], ['avif', avif]]) {
      const i = await (size ? sharp(png).resize(size[0], size[1], { fit: 'fill' }) : sharp(png))[ext](opts).toFile(`${OUT}/${name}.${ext}`);
      console.log(`${name}.${ext}  ${i.width}x${i.height}  ${Math.round(i.size / 1024)} KB`);
    }
  };
  await save(cut, null, 'pop-10-hero-flavours');
  await save(cut, [1200, 1588], 'pop-10-hero-flavours-1200');
  await save(cut, [880, 1164], 'pop-10-hero-flavours-880');
  const lit = await recolour(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, 'lit', flavours);
  await save(lit, null, 'pop-10-hero-flavours-lit-1200');
  await save(lit, [800, 1058], 'pop-10-hero-flavours-lit-800');

  // The link preview's bouquet (app/[locale]/og-image.jpg): the wide-screen cut at 600 wide, 36 px down a 600x630 page-coloured
  // panel, cut off at the foot.
  const og = await sharp(cut).flatten({ background: PAGE }).resize({ width: 600 }).extract({ left: 0, top: 0, width: 600, height: 594 }).toBuffer();
  await sharp({ create: { width: 600, height: 630, channels: 3, background: PAGE } })
    .composite([{ input: og, left: 0, top: 36 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile('assets/og/hero-bouquet.jpg');
  console.log('assets/og/hero-bouquet.jpg  600x630');
}
