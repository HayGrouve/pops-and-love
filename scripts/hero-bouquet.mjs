// Makes the hero bouquet (public/img/pop-20-hero-flavours*, assets/og/hero-bouquet.jpg): the vase and sticks of prototype 07's
// chocolate bouquet (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin), holding eight pops with the smooth,
// speckled coating of the flavour guide in place of the photo's rough, swirled ones.
//
//   node scripts/hero-bouquet.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-bouquet.mjs --preview <dir>  only flattened PNG previews of both crops, nothing else (a quick look)
//
// The names are fixed and /img is cached for a year: whenever the output changes, bump the pop-NN number (here, in
// components/Home.tsx, components/JsonLd.tsx and the jsonld test snapshots).
//
// Each pop is drawn new, as a ball: nothing of the old coating is kept, so neighbouring pops meet in a clean edge. What a
// drawing cannot make is taken from photographs, and what a photograph of one pop cannot give (eight pops, in this bouquet,
// under this light) is worked out as a camera would see it:
// - The coating is the real one, from the guide's high-resolution source photo (design/assets/img/pop-flavour-source-crop.jpg).
//   Each of its pixels over the smooth coating round it makes a layer of detail: every speckle where it lies in the photo, with
//   its own size and soft skirt, and the coating's fine grain and soft pitting. Each ball's surface is covered with patches of
//   it, from random places on the photo's ball, turned and mirrored at random and carried over sphere to sphere, so nothing is
//   stretched and no two pops match (sections 1 and 4).
// - Colour: its flavour's pop in the guide (public/img/pop-19-flavour-*-cut.webp), read as the colour the guide's coating has at
//   each brightness. A ball's light is worked out as a brightness and takes the guide's colour for it (section 2). Each pop's
//   exposure (gain, in BALLS) and each flavour's saturation (SAT) are set so that mid-tones are as light and as colourful as in
//   the owner's favourite earlier version, or a little more.
// - Light: the eight balls stand in space (each has a depth), under one big softbox up and to the left, where the bouquet
//   photo's light is, in a dim room. Every point adds up the part of the softbox it sees past the other balls, the room's light
//   that reaches it between them, and the light its neighbours throw back at it (section 5). So the shade of one pop on the
//   next and the dark gaps between them are not painted on: they follow from where the balls are. A neighbour's light keeps its
//   brightness but next to none of its colour, so a pop's shade stays in the pop's own hue: no colour runs from one pop into
//   the next. Along the edge of a pop in front, the one behind is a little darker still.
// - Finish: the speckles, the sheen and the grain are set against the guide's pops by measurement (section 7): speckles as
//   many, as large, as dark and of the colour of the guide's, in the guide's mix of a few large flecks among many pin-points,
//   some nearly black and some faint (each ball takes the photo's speckles in a mix of its own, section 1); the sheen a soft
//   lobe as wide and as far above the ball's middle brightness as the guide's, in a lighter tone of the coating's own colour,
//   never white; the grain as strong as the guide's in the light and fading into the shade as it does.
// - Toppings: five pops carry the guide's chocolate drizzle, two the sugar pearls of the How to order photograph (the oreo
//   has its crumbs; section 6). The drizzle's lines are drawn (where they lie, their outlines), but their surface is the real
//   drizzle's, from the guide's source photo: its two lines straightened and laid along ours, dark side away from our light,
//   in the coating's own light, so it has the real thing's dark band and mottling and no gloss of its own. The pearls are
//   drawn, modelled on the photograph: small lumps of sugar pressed into the coating, lit almost flat. Each leaves a soft
//   shade on the coating, on the side away from the light, and takes the lens's blur and grain as the pops do.
// - Camera: each ball is a layer of its own. The back rows are a little out of focus, nothing is sharper than the photo's own
//   sticks, and a faint grain lies over the pops.
// - Shape: each ball is a little out of round (a seeded height field of slow swells, a squash and a few shallow dents; the back
//   row less). Where its stick goes in, the coating curves in and tapers to a slim sleeve round the stick, in one smooth piece
//   with the ball, with a few flecks and a thin line of sheen, and ends a little way down in a soft, uneven edge with a drip,
//   which throws a thin shadow on the stick (section 3).
// - The sticks are the photograph's, below the old coating; above that each is carried on, straight, up into its ball. Each is
//   darkened and tinted as the new pops shade it, and darker still right under a pop's edge. The vase is untouched,
//   and so is everything from STICK_END down; the one retouch of the photo itself is the left edge of the front-left pop (F)'s
//   stick, where the cut-out had left a jagged pale fringe (section 8).
// - On the wide file the far-left pop, where the headline's end lies over it, is lit exactly as on the narrow file and then
//   printed darker, all of it alike, so it stays round, in its own colour and lit from the same side as the others; its
//   speckles are fainter where the headline's full stop lands.
// - Files: WebP and AVIF smooth the finest grain away first, so before each file is encoded its pops' grain is strengthened by
//   about what that file will lose; the written files, decoded, then measure as the previews do (section 9).
// The pops are drawn once, at the wide file's size; the narrow file's are that drawing made smaller. Which ball gets which
// flavour, and where each sits, is BALLS below. Everything random is seeded, so a re-run makes the same picture.
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const PREVIEW = arg('--preview');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// The bouquet, back to front: centre and radius in the pixels of the 1760x2328 file; z, how far towards the camera its centre is
// (px; set so that pops that overlap in the picture just touch, the one drawn later in front); gain, its exposure (linear: how
// much lighter or darker than its guide pop's lit side its own is printed, set against the owner's favourite earlier version);
// soft, how far out of focus it is (a blur in px); round, for the back row, the most its outline may leave a circle (px: the
// further pops are seen smaller and their lumps read as facets); sleeve, fillet, drip and taper, a neck shorter or longer,
// tighter, with a smaller drip or ending in a tongue; neck, how much of the sleeve's own soft light it gets (less in another
// pop's shade); thin, cut, grow, pins and vary, its mix of the photo's speckles (section 1: the share of the large flecks drawn
// smaller, the share taken out, how much larger the rest are drawn, the pin-points added, and how much more than the others'
// its flecks differ in depth), each set until the ball's speckles measured as its guide pop's do; lobe, a wider sheen.
// A, the top; B, back left; D, back right; C, the middle; E, far left (the headline's end lies over it on wide screens);
// H, far right; G and F, the two big pops in front. Which of them carry drizzle and which pearls is in section 6.
const BALLS = [
  { id: 'A', flavour: 'vanilla', x: 880, y: 300, r: 230, z: -860, gain: 0.64, soft: 0.7, round: 4, thin: 0.35, pins: 250, grow: 1.08, vary: 1.4 },
  { id: 'B', flavour: 'cocoa', x: 505, y: 425, r: 220, z: -642, gain: 0.54, soft: 0.6, round: 4, thin: 0.15, pins: 130, grow: 1.15, vary: 2.3 },
  { id: 'D', flavour: 'funfetti', x: 1340, y: 405, r: 225, z: -669, gain: 0.71, soft: 0.6, round: 4, thin: 0.15, pins: 130, grow: 1.12, vary: 1.6 },
  { id: 'C', flavour: 'redvelvet', x: 950, y: 470, r: 225, z: -410, gain: 0.6, soft: 0.45, round: 4, thin: 0.42, pins: 120, grow: 1.22, vary: 2.8 },
  { id: 'E', flavour: 'redvelvet', x: 262, y: 605, r: 250, z: -282, gain: 1.0, soft: 0.4, sleeve: 0.3, fillet: 0.4, thin: 0.3 },
  { id: 'H', flavour: 'oreo', x: 1478, y: 628, r: 225, z: -303, gain: 1.15, soft: 0.4, sleeve: 0.8, fillet: 0.85, drip: 1, taper: 1, neck: 0.3, thin: 0.05, pins: 60 },
  { id: 'G', flavour: 'brownie', x: 1105, y: 672, r: 258, z: 0, gain: 0.9, soft: 0, thin: 0.5, cut: 0.1, grow: 1.12, lobe: 1.15 },
  { id: 'F', flavour: 'funfetti', x: 585, y: 628, r: 282, z: 140, gain: 1.17, soft: 0 },
];
// The six sticks, measured: where each comes out of the old coating into the light (top), the two edges of its lit part
// (x = k y + c), and the ball it holds.
const STICKS = [
  { top: 890, l: [0.3506, 112.8], r: [0.3596, 143.5], ball: 'E' },
  { top: 891, l: [0.2356, 420.2], r: [0.2646, 423.1], ball: 'F' },
  { top: 764, l: [-0.0965, 918.3], r: [-0.012, 884.7], ball: 'C' },
  { top: 915, l: [-0.1894, 1201.1], r: [-0.166, 1215.7], ball: 'G' },
  { top: 919, l: [-0.2404, 1388.2], r: [-0.2383, 1427.8], ball: 'D' },
  { top: 838, l: [-0.4204, 1660], r: [-0.3714, 1654.1], ball: 'H' },
];
const BOTTOM = 1046; // no pop reaches below here
const SHADE_END = 1064; // the pops' worked-out shade on the sticks has faded out by here
const STICK_END = 1130; // and from here down nothing is changed at all (from about 1080 the sticks stand in front of the vase)
const CW = 1760, CH = BOTTOM; // the pops are drawn once, at the big file's size, on a canvas this big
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

// A Gaussian blur of a float image, as three box blurs (fast at any size; edges clamped).
function gblur(a, W, H, sigma) {
  const r = Math.max(1, Math.round(Math.sqrt(4 * sigma * sigma + 1) / 2)), n = 2 * r + 1;
  const p = Float32Array.from(a), q = new Float32Array(a.length);
  for (let pass = 0; pass < 3; pass++) {
    for (let y = 0; y < H; y++) {
      const o = y * W;
      let s = 0;
      for (let k = -r; k <= r; k++) s += p[o + Math.min(W - 1, Math.max(0, k))];
      for (let x = 0; x < W; x++) {
        q[o + x] = s / n;
        s += p[o + Math.min(W - 1, x + r + 1)] - p[o + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < W; x++) {
      let s = 0;
      for (let k = -r; k <= r; k++) s += q[Math.min(H - 1, Math.max(0, k)) * W + x];
      for (let y = 0; y < H; y++) {
        p[y * W + x] = s / n;
        s += q[Math.min(H - 1, y + r + 1) * W + x] - q[Math.max(0, y - r) * W + x];
      }
    }
  }
  return p;
}
// The mean of a over the pixels where m is set, round each pixel (a blur that ignores what is masked out), and how much of the
// blur's weight there was (den).
function nblur(a, m, W, H, sigma) {
  const den = gblur(m, W, H, sigma), num = gblur(a.map((v, i) => v * m[i]), W, H, sigma);
  return { v: num.map((v, i) => (den[i] > 1e-5 ? v / den[i] : 0)), den };
}
// bilinear lookup in a float image (edges clamped)
function bil(a, W, H, x, y) {
  x = Math.min(W - 1.001, Math.max(0, x));
  y = Math.min(H - 1.001, Math.max(0, y));
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy, i = iy * W + ix;
  return (1 - ty) * ((1 - tx) * a[i] + tx * a[i + 1]) + ty * ((1 - tx) * a[i + W] + tx * a[i + W + 1]);
}
// A Gaussian blur done exactly (a small kernel), for the small blurs the box version above cannot do (it never goes under 1.4 px).
function gauss(a, W, H, sigma) {
  if (sigma >= 2) return gblur(a, W, H, sigma);
  const r = Math.max(1, Math.ceil(3 * sigma)), k = Float32Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * sigma * sigma)));
  const sum = k.reduce((s, v) => s + v, 0), t = new Float32Array(a.length), o = new Float32Array(a.length);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += k[i + r] * a[y * W + Math.min(W - 1, Math.max(0, x + i))];
    t[y * W + x] = s / sum;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += k[i + r] * t[Math.min(H - 1, Math.max(0, y + i)) * W + x];
    o[y * W + x] = s / sum;
  }
  return o;
}
// the same, of a over the pixels where m is set only
function mgauss(a, m, W, H, sigma) {
  const den = gauss(m, W, H, sigma), num = gauss(a.map((v, i) => v * m[i]), W, H, sigma);
  return num.map((v, i) => (den[i] > 1e-4 ? v / den[i] : 0));
}
const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// two unit vectors square to n and to each other
function frame(n) {
  const t1 = norm3(...cross(n, Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
  return [t1, cross(n, t1)];
}
const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // the golden angle: k points turned by it each, at radius sqrt(k), fill a disc evenly

// ---- 1. The guide's source photo (the white pop on the cup rim): its coating, as a layer of detail to lay over any ball.
// Each pixel of the photo over the smooth coating round it leaves what a recolouring cannot make: every speckle where it lies
// (dark cores, soft ones sunk in the coating, small sharp ones on it) and the coating's own fine grain. The chocolate drizzle,
// the neck, the rim and three large tan flakes (each would be recognised if it turned up twice) are marked as holes.
const SRC_RIM = 0.86; // the photo's ball is used out to here (of its radius): further out it is seen too edge-on
const FLAKES = [[0.541, -0.173, 0.075], [0.319, 0.421, 0.12], [0.707, -0.34, 0.05]]; // the tan flakes (with the crumbs round them): centre and radius, in radii
const LEVELS = [0.6, 1.8, 4.5]; // the detail is kept at three blurs (px of the photo), for where a ball shows it smaller
const FIELD = [0.23, -0.5, 0.45, 0.27]; // a part of the photo's ball with no hole in it: left, top, right, bottom, in radii
// The speckles of the photo, one by one, so that a ball can have its own mix of them. On the guide's pops (the same photo, at
// less than half its size) the speckles read as a few large flecks among many pin-points; a ball shows the photo larger and
// more softly, where its large flecks carry more of the ink and its pin-points are lost. So each ball takes the photo's
// detail in a variant of its own:
// - cut and thin: of the large flecks (LARGE px across or more, where they are clearly dark), the loneliest first, that share
//   is taken out (cut) and the next share drawn smaller (thin: SHRINK of their size, about their own middle), so those that
//   stay large sit in loose groups, as the guide's do; where one was, or round a shrunk one, the coating is filled in from a
//   little way off (one of OFFSETS, the same for all of one fleck), feathered, so the grain runs on unbroken;
// - grow: the large flecks that stay are drawn that much larger (the guide's few large flecks carry most of its ink);
// - pins: that many pin-points for each square of the photo ball's diameter are added, small dots of the speckles' own brown
//   (PIN: what the darkest of them leave of the coating's red, green and blue), at random places clear of the speckles;
// - vary: in the photo the flecks are all of one depth, on the guide some are nearly black and some faint. So each fleck's
//   core (where it is darker than VARY_AT; its skirt is left, so it stays as large) is made deeper or shallower by a factor
//   drawn by lot once for each (a bell of VARY in the logarithm, cut off at VARY_LOTS, times VARY_UP, which keeps the average
//   depth where it was), and by vary times as much in the logarithm on a ball that asks for it: a pop out of focus evens its
//   flecks out again.
// In every variant faint stains without a dark core (larger than GHOST px, nowhere darker than the speckles' edge, or found as
// a speckle but nowhere as dark as STAIN) are taken out: on a ball they read as smudges.
const SPECK_SEED = 0.2, SPECK_EDGE = 0.07, LARGE = 12, SHRINK = 0.66, VARY = 0.5, VARY_LOTS = [-1.6, 1.2], VARY_UP = 1.2, VARY_AT = 0.25, GHOST = 150, STAIN = 0.3, PIN = [0.5, 0.32, 0.35];
const OFFSETS = [[23, 9], [-19, 17], [11, -27], [-31, -12], [37, 21], [-9, 35], [29, -30], [-41, 6], [5, 44], [-27, -37], [48, -8], [-14, -49]];
function speckleMix(D, valid, W, H, R) {
  const N = W * H, dk = Float32Array.from({ length: N }, (_, i) => Math.max(0, 1 - lum([D[0][i], D[1][i], D[2][i]]))), M = gauss(dk, W, H, 0.7);
  // every speckle: the pixels joined to a clearly dark one that are still a little dark
  const flood = (seed, grow, ok) => {
    const seen = new Uint8Array(N), out = [];
    for (let i0 = 0; i0 < N; i0++) {
      if (seen[i0] || !valid[i0] || !seed(i0)) continue;
      const px = [i0];
      seen[i0] = 1;
      for (let q = 0; q < px.length; q++) for (const j of [px[q] - 1, px[q] + 1, px[q] - W, px[q] + W]) {
        if (j < 0 || j >= N || seen[j] || !valid[j] || !grow(j)) continue;
        seen[j] = 1;
        px.push(j);
      }
      if (!ok || ok(px)) out.push(px);
    }
    return out;
  };
  // a channel's share a of a fleck made deeper or shallower by v: only its core (darker than VARY_AT), so it stays as large
  const deepen = (a, v) => (1 - a <= VARY_AT ? a : Math.max(0.03, 1 - VARY_AT - (1 - a - VARY_AT) * v));
  const rand = rng(9173), found = flood((i) => M[i] >= SPECK_SEED, (i) => M[i] >= SPECK_EDGE).map((px) => {
    let n = 0, x = 0, y = 0, peak = 0;
    for (const i of px) {
      peak = Math.max(peak, M[i]);
      if (M[i] >= 0.18) { n++; x += i % W; y += (i / W) | 0; }
    }
    // its lots: how much darker or lighter it is, and one for the order in which the large ones are taken out
    const lots = [Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand()), rand()];
    return { px, peak, size: 2 * Math.sqrt(n / Math.PI), x: x / Math.max(n, 1), y: y / Math.max(n, 1), tone: Math.max(VARY_LOTS[0], Math.min(VARY_LOTS[1], lots[0])), lot: lots[1] };
  });
  // the stains: wide and faint, with no core
  const S = gauss(dk, W, H, 3), ghosts = flood((i) => S[i] > 0.028 && M[i] < SPECK_EDGE, (i) => S[i] > 0.02, (px) => px.length > GHOST && px.every((i) => M[i] < SPECK_SEED));
  // and what was found as a speckle but is one of them (wide, and nowhere as dark as STAIN), with its faint edge
  const specks = found.filter((s) => s.px.length <= GHOST || s.peak >= STAIN), real = new Uint8Array(N);
  for (const s of specks) for (const i of s.px) real[i] = 1;
  for (const s of found) {
    if (specks.includes(s)) continue;
    const m = new Float32Array(N), px = [];
    for (const i of s.px) m[i] = 1;
    const wide = gauss(m, W, H, 3);
    for (let i = 0; i < N; i++) if (wide[i] > 0.05 && valid[i] && !real[i]) px.push(i);
    ghosts.push(px);
  }
  const all = new Float32Array(N);
  for (const s of specks) for (const i of s.px) all[i] = 1;
  for (const px of ghosts) for (const i of px) all[i] = 1;
  const taken = gauss(all, W, H, 1.5), free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && valid[y * W + x] && taken[y * W + x] < 0.01;
  // the large ones, the loneliest first (a little by lot too)
  const large = specks.filter((s) => s.size >= LARGE);
  for (const s of large) s.alone = large.reduce((d, t) => (t === s ? d : Math.min(d, Math.hypot(t.x - s.x, t.y - s.y))), 1e9) * (0.7 + 0.6 * s.lot);
  large.sort((a, b) => b.alone - a.alone);
  const made = new Map();
  // the photo's detail (three channels) for a ball that wants this mix
  const mix = (thin, pins, cut, grow, wide, style = 'plain') => {
    const key = [thin, pins, cut, grow, wide, style].join(' ');
    if (made.has(key)) return made.get(key);
    const out = D.map((a) => Float32Array.from(a)), gone = new Float32Array(N), from = new Int8Array(N).fill(-1), deep = new Float32Array(N).fill(1);
    const out0 = Math.round(cut * large.length), small = large.slice(out0, out0 + Math.round(thin * large.length)), away = large.slice(0, out0);
    // drawn again at another size: the thinned ones smaller, and the large ones that stay larger, if the ball wants that
    const again = new Map([...small.map((s) => [s, SHRINK]), ...(grow === 1 ? [] : large.slice(out0 + small.length).map((s) => [s, grow]))]);
    const depth = (s) => VARY_UP * Math.exp(VARY * wide * s.tone);
    const drop = [...ghosts, ...away.map((s) => s.px), ...[...again.keys()].map((s) => s.px)];
    for (const s of specks) if (!again.has(s) && !away.includes(s)) for (const i of s.px) deep[i] = depth(s);
    // taken out, and filled in
    for (const px of drop) {
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (const i of px) { gone[i] = 1; x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); y0 = Math.min(y0, (i / W) | 0); y1 = Math.max(y1, (i / W) | 0); }
      const pick = OFFSETS.findIndex(([ox, oy]) => px.every((i) => free((i % W) + ox, ((i / W) | 0) + oy)));
      for (let y = Math.max(0, y0 - 5); y <= Math.min(H - 1, y1 + 5); y++) for (let x = Math.max(0, x0 - 5); x <= Math.min(W - 1, x1 + 5); x++) from[y * W + x] = pick;
    }
    const soft = gauss(gone, W, H, 1.5), vary = gauss(deep, W, H, 1);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (soft[i] < 0.01) { if (vary[i] !== 1) for (const a of out) a[i] = deepen(a[i], vary[i]); continue; }
      let o = from[i] >= 0 && free(x + OFFSETS[from[i]][0], y + OFFSETS[from[i]][1]) ? OFFSETS[from[i]] : null;
      for (let k = 0; k < OFFSETS.length && !o; k++) if (free(x + OFFSETS[k][0], y + OFFSETS[k][1])) o = OFFSETS[k];
      const w = Math.min(1, 2.5 * soft[i]), j = o ? (y + o[1]) * W + x + o[0] : -1;
      for (let ch = 0; ch < 3; ch++) out[ch][i] = out[ch][i] * (1 - w) + (j >= 0 ? D[ch][j] : 1) * w;
    }
    // those, drawn back in at their new size: each alone (its own pixels, feathered), about its own middle
    for (const [s, k] of again) {
      let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (const i of s.px) { x0 = Math.min(x0, i % W); x1 = Math.max(x1, i % W); y0 = Math.min(y0, (i / W) | 0); y1 = Math.max(y1, (i / W) | 0); }
      x0 -= 6; y0 -= 6; x1 += 6; y1 += 6;
      const w = x1 - x0 + 1, h = y1 - y0 + 1, own = new Float32Array(w * h), v = depth(s);
      for (const i of s.px) own[(((i / W) | 0) - y0) * w + (i % W) - x0] = 1;
      const edge = gauss(own, w, h, 1.5);
      for (let y = Math.max(0, Math.floor(s.y + (y0 - s.y) * k)); y <= Math.min(H - 1, Math.ceil(s.y + (y1 - s.y) * k)); y++) for (let x = Math.max(0, Math.floor(s.x + (x0 - s.x) * k)); x <= Math.min(W - 1, Math.ceil(s.x + (x1 - s.x) * k)); x++) {
        const sx = s.x + (x - s.x) / k, sy = s.y + (y - s.y) / k;
        if (sx < x0 || sx > x1 || sy < y0 || sy > y1) continue;
        const a = Math.min(1, 2.5 * bil(edge, w, h, sx - x0, sy - y0));
        if (a > 0) for (let ch = 0; ch < 3; ch++) out[ch][y * W + x] *= 1 - a * (1 - Math.min(1, deepen(bil(D[ch], W, H, sx, sy), v)));
      }
    }
    // the pin-points
    const pr = rng(4421), count = Math.round((pins * N) / (4 * R * R));
    for (let k = 0; k < count; k++) {
      const x = pr() * W, y = pr() * H, sg = 1.2 + pr(), a = 0.85 + 0.15 * pr();
      if (!free(Math.round(x), Math.round(y))) continue;
      for (let yy = Math.max(0, Math.floor(y - 3 * sg)); yy <= Math.min(H - 1, Math.ceil(y + 3 * sg)); yy++) for (let xx = Math.max(0, Math.floor(x - 3 * sg)); xx <= Math.min(W - 1, Math.ceil(x + 3 * sg)); xx++) {
        const g = a * Math.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * sg * sg));
        for (let ch = 0; ch < 3; ch++) out[ch][yy * W + xx] *= 1 - g * (1 - PIN[ch]);
      }
    }
    if (style !== 'plain') restyle(out, style, valid, free, W, H);
    made.set(key, out);
    return out;
  };
  return { mix, specks: specks.length, large: large.length, ghosts: ghosts.length };
}
// Two flavours change the speckles, not only their colour (as scripts/flavour-pops.mjs does for the guide): on funfetti every
// speckle of a ball's mix becomes a sprinkle, tinted as a whole one colour of SPRINKLES (by lot), drawn STYLE.funfetti.grow
// times as large about its middle, and STYLE.funfetti.more times as many (copies of the mix's own speckles put down afresh where
// the coating is clear); on oreo each becomes a cookie crumb, a dark cocoa brown under the ball's own light (CRUMB, as a share of
// the coating; paler cream crumbs, tried, read as stains), of varied sizes, a little lighter at its rim than in its middle and
// grainy, larger and more of them in the same way. The speckles are taken out first and the coating filled in from round them; the colour of a sprinkle is
// a share of a white coating's (the funfetti coating is near white), in linear light.
const SPECK_STYLE = { funfetti: 'funfetti', oreo: 'oreo' };
const SPRINKLES = [[244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [160, 112, 226]];
const CRUMB = [0.042, 0.024, 0.018];
const STYLE = { funfetti: { grow: 1.3, more: 0.8, seed: 61 }, oreo: { grow: 1.6, more: 1.0, seed: 67 } };
function restyle(out, style, valid, free, W, H) {
  const N = W * H, st = STYLE[style], rand = rng(st.seed);
  const grainAt = (i) => (((Math.imul(i + 7, 2654435761) >>> 0) % 1009) / 1009 + ((Math.imul(i + 1, 40503) >>> 0) % 997) / 997) / 2;
  const dk = Float32Array.from({ length: N }, (_, i) => Math.max(0, 1 - lum([out[0][i], out[1][i], out[2][i]])));
  // the speckles of this mix
  const seen = new Uint8Array(N), comps = [];
  for (let i0 = 0; i0 < N; i0++) {
    if (seen[i0] || !valid[i0] || dk[i0] < 0.1) continue;
    const px = [i0];
    seen[i0] = 1;
    for (let q = 0; q < px.length; q++) for (const j of [px[q] - 1, px[q] + 1, px[q] - W, px[q] + W]) {
      if (j < 0 || j >= N || seen[j] || !valid[j] || dk[j] < 0.05) continue;
      seen[j] = 1;
      px.push(j);
    }
    if (px.length < 3) continue;
    let x = 0, y = 0, x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const i of px) { const a = i % W, b = (i / W) | 0; x += a; y += b; x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
    comps.push({ px, big: px.length > 900, x: x / px.length, y: y / px.length, x0: x0 - 2, x1: x1 + 2, y0: y0 - 2, y1: y1 + 2 });
  }
  // out with them taken out: the coating round them, filled in
  const sp = new Float32Array(N);
  for (const c of comps) for (const i of c.px) sp[i] = 1;
  const grown = gauss(sp, W, H, 1.2), keep = Float32Array.from({ length: N }, (_, i) => (valid[i] && grown[i] < 0.02 ? 1 : 0));
  for (let ch = 0; ch < 3; ch++) {
    // (from close by, or from further off where a large speckle leaves nothing close)
    const fills = [5, 15, 40].map((sg) => ({ v: mgauss(out[ch], keep, W, H, sg), d: gauss(keep, W, H, sg) }));
    for (let i = 0; i < N; i++) {
      const w = Math.min(1, grown[i] * 4);
      if (w <= 0) continue;
      const f = fills.find((q) => q.d[i] > 0.02) ?? { v: [1] , d: [1] }, v = f.v.length > 1 ? f.v[i] : 1;
      out[ch][i] = out[ch][i] * (1 - w) + v * w;
    }
  }
  // each speckle's own shape (a soft mask), drawn again at (cx, cy), k times as large, in colour col (a share of the coating)
  const masks = comps.map((c) => {
    const w = c.x1 - c.x0 + 1, h = c.y1 - c.y0 + 1, m = new Float32Array(w * h);
    for (const i of c.px) m[(((i / W) | 0) - c.y0) * w + (i % W) - c.x0] = ss(dk[i], 0.04, 0.3);
    return { w, h, m: gauss(m, w, h, 0.6), cx: c.x - c.x0, cy: c.y - c.y0 };
  });
  const lay = new Float32Array(N), colOf = new Int16Array(N).fill(-1), cols = [];
  const put = (mk, cx, cy, k, ci) => {
    const ext = Math.max(mk.w, mk.h) * k;
    for (let y = Math.max(0, Math.floor(cy - ext)); y <= Math.min(H - 1, Math.ceil(cy + ext)); y++) for (let x = Math.max(0, Math.floor(cx - ext)); x <= Math.min(W - 1, Math.ceil(cx + ext)); x++) {
      const i = y * W + x;
      if (!valid[i]) continue;
      const sx = mk.cx + (x - cx) / k, sy = mk.cy + (y - cy) / k;
      if (sx < 0 || sy < 0 || sx > mk.w - 1 || sy > mk.h - 1) continue;
      const a = bil(mk.m, mk.w, mk.h, sx, sy);
      if (a > lay[i]) { lay[i] = a; colOf[i] = ci; }
    }
  };
  const colour = () => {
    if (style === 'oreo') return CRUMB.map((v) => v * (0.8 + 0.45 * rand()));
    const c = SPRINKLES[Math.floor(rand() * SPRINKLES.length)];
    return c.map((v) => Math.min(1, LUT[v] / LUT[250]));
  };
  // (the few large ones, a speckle and its neighbours run together, keep their size and are not copied)
  comps.forEach((c, k) => { cols.push(colour()); put(masks[k], c.x, c.y, c.big ? 1 : st.grow * (style === 'oreo' ? 0.55 + 0.9 * rand() : 0.85 + 0.3 * rand()), cols.length - 1); });
  const small = comps.map((c, k) => k).filter((k) => !comps[k].big);
  // more of them, where the coating is clear
  const more = Math.round(comps.length * st.more);
  for (let k = 0, tries = 0; k < more && tries < more * 40; tries++) {
    const x = Math.floor(rand() * W), y = Math.floor(rand() * H);
    if (!free(x, y) || lay[y * W + x] > 0) continue;
    const m = small[Math.floor(rand() * small.length)];
    cols.push(colour());
    put(masks[m], x, y, st.grow * (style === 'oreo' ? 0.5 + 0.9 * rand() : 0.75 + 0.5 * rand()), cols.length - 1);
    k++;
  }
  for (let i = 0; i < N; i++) {
    if (lay[i] <= 0) continue;
    const a = style === 'oreo' ? ss(lay[i], 0.08, 0.45) : ss(lay[i], 0.12, 0.42), c = cols[colOf[i]];
    // a crumb: lighter at its rim than in its middle (it catches the light), and grainy
    const t = style === 'oreo' ? (1.35 - 0.5 * lay[i]) * (1 + 0.25 * (grainAt(i) - 0.5)) : 1;
    for (let ch = 0; ch < 3; ch++) out[ch][i] = out[ch][i] * (1 - a) + c[ch] * t * Math.min(1.1, out[ch][i]) * a;
  }
}

// The photo's drizzle itself, for the drizzle on the bouquet (section 6): its two whole lines, each straightened into a strip
// RIBBON[0] steps long and RIBBON[1] across (row by row of the photo: from the line's left edge to its right, a little inside
// both, where the coating shows through; a row is used only where the chocolate is RIBBON_MIN px wide or more). Each is kept
// as brightness alone, a share of the line's own lit face (the middle of its lighter two fifths), so that it carries what
// the real chocolate has, a dark side, a lighter face with a paler edge (never over RIBBON_TOP of the face) and soft mottling,
// but not the photo's exposure or its cool cast; and it is turned so that its dark side is at 0 across. Only the part
// RIBBON_USE of each strip is used: the photo's lines start under its rim and end in thin tails, where a row holds too little
// of them. Chocolate is what is under CHOC_DARK of the coating's brightness round it (taken widely: the lit coating within
// about 40 px).
const RIBBON = [256, 32], RIBBON_MIN = 6, RIBBON_IN = 0.07, RIBBON_TOP = 1.2, RIBBON_USE = [0.06, 0.7], CHOC_DARK = 0.4;
function ribbonsOf(lin, Y, coat, drz, W, H) {
  const N = W * H, seen = new Uint8Array(N), [NU, NV] = RIBBON, out = [];
  for (let i0 = 0; i0 < N; i0++) {
    if (!drz[i0] || seen[i0]) continue;
    const px = [i0], rows = new Map();
    seen[i0] = 1;
    for (let k = 0; k < px.length; k++) for (const j of [px[k] - 1, px[k] + 1, px[k] - W, px[k] + W]) if (j >= 0 && j < N && drz[j] && !seen[j]) { seen[j] = 1; px.push(j); }
    // each row's longest run of chocolate
    for (const i of px) {
      const y = (i / W) | 0;
      if (!rows.has(y)) rows.set(y, []);
      if (Y[i] < CHOC_DARK * coat[i]) rows.get(y).push(i % W);
    }
    const runs = [];
    for (const [y, xs] of [...rows].sort((p, q) => p[0] - q[0])) {
      xs.sort((p, q) => p - q);
      let best = [0, -1], a = 0;
      for (let k = 1; k <= xs.length; k++) if (k === xs.length || xs[k] !== xs[k - 1] + 1) { if (k - a > best[1] - best[0] + 1) best = [xs[a], xs[k - 1]]; a = k; }
      if (best[1] - best[0] + 1 >= RIBBON_MIN) runs.push([y, best[0] - 0.5, best[1] + 0.5]);
    }
    // a whole line is long, and well inside the ball's box (the one along the left rim is neither)
    if (runs.length < 300 || runs.some((r) => r[1] < 20)) continue;
    // its edges, smoothed along it
    const edge = (k, e) => {
      let v = 0, n = 0;
      for (let m = Math.max(0, k - 3); m <= Math.min(runs.length - 1, k + 3); m++) { v += runs[m][e]; n++; }
      return v / n;
    };
    const tex = new Float32Array(NU * NV);
    for (let iu = 0; iu < NU; iu++) {
      const f = (RIBBON_USE[0] + ((RIBBON_USE[1] - RIBBON_USE[0]) * iu) / (NU - 1)) * (runs.length - 1), k = Math.min(runs.length - 2, Math.floor(f)), t = f - k, y = runs[k][0] + t * (runs[k + 1][0] - runs[k][0]);
      const xl = edge(k, 1) * (1 - t) + edge(k + 1, 1) * t, xr = edge(k, 2) * (1 - t) + edge(k + 1, 2) * t;
      for (let iv = 0; iv < NV; iv++) tex[iu * NV + iv] = bil(Y, W, H, xl + (RIBBON_IN + ((1 - 2 * RIBBON_IN) * iv) / (NV - 1)) * (xr - xl), y);
    }
    const lo = quantile(tex, 0.6), hi = quantile(tex, 0.95);
    let face = 0, nf = 0, left = 0, right = 0;
    for (let k = 0; k < NU * NV; k++) {
      if (tex[k] >= lo && tex[k] <= hi) { nf++; face += tex[k]; }
      if (k % NV < NV / 3) left += tex[k];
      else if (k % NV >= (2 * NV) / 3) right += tex[k];
    }
    for (let k = 0; k < NU * NV; k++) tex[k] = Math.min(RIBBON_TOP, tex[k] / (face / nf));
    // its dark side to 0
    if (left > right) for (let iu = 0; iu < NU; iu++) for (let iv = 0; iv < NV / 2; iv++) {
      const p = iu * NV + iv, q = iu * NV + NV - 1 - iv;
      [tex[p], tex[q]] = [tex[q], tex[p]];
    }
    out.push(tex);
  }
  if (out.length < 2) throw new Error('the two whole lines of drizzle were not found in the source photo');
  // strip k's brightness (as a share of its lit face) at u along it and v across it
  return (k, u, v) => {
    const tex = out[k % out.length], fu = Math.min(NU - 1.001, Math.max(0, u * (NU - 1))), fv = Math.min(NV - 1.001, Math.max(0, v * (NV - 1))), iu = Math.floor(fu), iv = Math.floor(fv), tu = fu - iu, tv = fv - iv, p = iu * NV + iv;
    return (1 - tu) * ((1 - tv) * tex[p] + tv * tex[p + 1]) + tu * ((1 - tv) * tex[p + NV] + tv * tex[p + NV + 1]);
  };
}
async function sourcePhoto() {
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
  const blurS = (a, s) => gblur(a, W, H, s);
  const mul = (a, w) => a.map((v, i) => v * w[i]);
  const norm = (num, den) => num.map((v, i) => (den[i] > 1e-4 ? v / den[i] : 0));
  const uv = (i) => [((i % W) - cx) / R, (((i / W) | 0) - cy) / R];
  const inside = new Float32Array(N);
  for (let i = 0; i < N; i++) inside[i] = Math.hypot(...uv(i)) * R < R - 4 ? 1 : 0;
  // dark = darker than the coating around it (speckles and drizzle)
  let L = norm(blurS(mul(Y, inside), 14), blurS(inside, 14));
  const lit = inside.map((v, i) => (v && Y[i] > 0.8 * L[i] ? 1 : 0));
  L = norm(blurS(mul(Y, lit), 8), blurS(lit, 8));
  const dark = inside.map((v, i) => (v && Y[i] < 0.93 * L[i] ? 1 : 0));
  // the drizzle's body: dark areas too wide to be speckles (they survive an erosion), grown back out past their raised, lit edges
  const er = blurS(dark, 8);
  const dz = blurS(er.map((v) => (v > 0.9 ? 1 : 0)), 12);
  const body = dz.map((v) => (v > 0.01 ? 1 : 0));
  const db = blurS(dark, 1.2);
  const clean = inside.map((v, i) => (v && db[i] < 0.08 && !body[i] ? 1 : 0));
  // each pixel over the clean coating around it: 1 is coating, darker is a speckle
  const D = lin.map((a) => {
    const loc = norm(blurS(mul(a, clean), 10), blurS(clean, 10));
    return a.map((v, i) => (inside[i] ? Math.min(1.25, Math.max(0.04, v / Math.max(loc[i], 1e-4))) : 1));
  });
  const DY = Float32Array.from({ length: N }, (_, i) => lum([D[0][i], D[1][i], D[2][i]]));
  // the whole drizzle: its body and everything dark joined to it (its thin tails, the stripe along the left rim), with a margin
  const drz = Uint8Array.from(body), queue = [];
  for (let i = 0; i < N; i++) if (drz[i]) queue.push(i);
  for (let q = 0; q < queue.length; q++) {
    const i = queue[q];
    for (const j of [i - 1, i + 1, i - W, i + W]) {
      if (j < 0 || j >= N || drz[j] || !inside[j] || DY[j] > 0.8) continue;
      drz[j] = 1;
      queue.push(j);
    }
  }
  const drizzle = blurS(Float32Array.from(drz), 5), ribbon = ribbonsOf(lin, Y, norm(blurS(mul(Y, lit), 40), blurS(lit, 40)), drz, W, H);
  // what may be used: inside SRC_RIM, clear of the drizzle and the flakes
  const valid = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const [u, v] = uv(i);
    valid[i] = Math.hypot(u, v) < SRC_RIM && drizzle[i] < 0.03 && !FLAKES.some(([fu, fv, fr]) => Math.hypot(u - fu, v - fv) < fr) ? 1 : 0;
  }
  // The fine grain alone: the detail over a slightly smoothed version of itself, away from the speckles (their edges are not
  // grain). It is what the light's reflection glitters with.
  const near = gauss(DY.map((v) => Math.abs(1 - v)), W, H, 1.5), sm = mgauss(DY, valid, W, H, 1.6);
  const grain = Float32Array.from({ length: N }, (_, i) => (valid[i] && sm[i] > 0 ? (DY[i] / sm[i] - 1) * (1 - ss(near[i], 0.03, 0.08)) : 0));
  let g2 = 0, gn = 0, vn = 0, inN = 0;
  for (let i = 0; i < N; i++) {
    inN += inside[i]; vn += valid[i];
    if (valid[i] && near[i] < 0.03) { g2 += grain[i] * grain[i]; gn++; }
  }
  // a field with no hole in it (in radii from the middle), for the few places no patch covers
  for (let y = Math.floor(cy + FIELD[1] * R); y <= Math.ceil(cy + FIELD[3] * R); y++) for (let x = Math.floor(cx + FIELD[0] * R); x <= Math.ceil(cx + FIELD[2] * R); x++)
    if (!valid[y * W + x]) throw new Error('the clean field of the source photo has a hole in it');
  const mixes = speckleMix(D, valid, W, H, R), levels = new Map();
  console.log(`source ball r ${R.toFixed(0)} px: ${Math.round((100 * vn) / inN)}% of it used; grain ${(100 * Math.sqrt(g2 / gn)).toFixed(1)}% rms; ${mixes.specks} speckles, ${mixes.large} of them large, ${mixes.ghosts} faint stains taken out`);
  return {
    W, H, cx, cy, R, ribbon,
    // the detail at its three blurs, for a ball's own mix of speckles
    levels(...mix) {
      const key = mix.join(' ');
      if (!levels.has(key)) levels.set(key, LEVELS.map((s) => mixes.mix(...mix).map((a) => mgauss(a, valid, W, H, s))));
      // (style is the last of mix: 'plain', 'funfetti' or 'oreo', see restyle)
      return levels.get(key);
    },
    grain: mgauss(grain, valid, W, H, 0.5),
    // 1 well inside what may be used, 0 at a hole's edge, between them over about 10 px: a narrower seam drew the hole's outline
    ok: blurS(valid, 6).map((v) => ss(v, 0.78, 0.985)),
    cover: blurS(valid, 0.12 * R), // how much round a point may be used: where a patch may be centred
    rich: blurS(mul(DY.map((v) => Math.min(1, Math.max(0, 1 - v))), valid), 0.1 * R), // how speckled it is round a point
  };
}

// ---- 2. Each flavour's colour, from its pop in the guide. All six guide pops are one photo in one place, so the outline is
// found once, and the marks (drizzle, speckles) are found on all of them together.
async function guideOutline() {
  const { data: alpha, info } = await sharp('public/img/pop-19-flavour-vanilla-cut.webp').ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  const W = info.width;
  let sx = 0, sy = 0, n = 0;
  for (let y = 0; y < 480; y++) for (let x = 0; x < W; x++) if (alpha[y * W + x] > 100) { sx += x; sy += y; n++; }
  // The cut-outs were made by turning black into transparency, so their alpha follows the shading: the dim left side of the ball
  // and the chocolate drizzle are half transparent. The outline is therefore found from outside in, along rays: the first pixel
  // that is not fully clear.
  const pts = [];
  for (let a = 0; a < 360; a += 2) {
    if (a > 55 && a < 125) continue; // the neck
    const t = (a * Math.PI) / 180;
    for (let r = 330; r > 60; r--) {
      const x = Math.round(sx / n + Math.cos(t) * r), y = Math.round(sy / n + Math.sin(t) * r);
      if (x >= 0 && y >= 0 && x < W && y < info.height && alpha[y * W + x] >= 30) { pts.push([x, y]); break; }
    }
  }
  return circle(pts);
}
// The guide pops as seen on the page (flattened on its colour, since their alpha carries part of their shading), linear, over
// the ball's box. The coating is the ball inside 95.5% of its outline (its last few pixels are blended with the page) less the
// neck; a mark is anything more than 10% darker or lighter than the coating round it on any flavour, and the drizzle is the
// marks too wide to be speckles, grown past their raised edges.
// From the clean coating each flavour's colour is read as a function of brightness alone: sorted by brightness into NB equal
// groups, the median colour of each (as a ratio to its brightness), smoothed across the groups. So a ball's light can be worked
// out as one number per pixel and still land on the guide's own colour at that brightness: lighter and pinker in the light,
// deeper and more saturated in the shade, as the photo is. Below the darkest group the colour keeps its saturation (no fog),
// above the lightest it stays as it is (the highlight, added later, whitens it). lit is the brightness of the guide's lit side.
const GRHO = 0.955, NB = 24;
// How much more saturated than its guide pop each flavour is.
const SAT = { cocoa: 1, vanilla: 0.8, brownie: 1, redvelvet: 1, funfetti: 1, oreo: 1 };
// Below HOLD of its lit side's brightness a flavour keeps the colour it has there instead of the guide's (whose deep shade has
// the page's plum baked into it): vanilla's deep shade turns reddish so, and is held at the warm grey of its half-shade; held
// there it is paler than the guide's shade, so below 0.7 of the lit side's brightness its saturation grows to SHADE_SAT times
// (all of it from 0.3).
const HOLD = { vanilla: 0.5 }, SHADE_SAT = { vanilla: 2.2 };
// A shade's colour shifted by this much (red, green, blue), from half its lit side's brightness down to a quarter, at the same
// brightness; its lit side and mid-tones untouched.
const SHADE_TINT = {};
async function guideColours(outline) {
  const R = outline.R, pad = 4;
  const left = Math.floor(outline.cx - R - pad), top = Math.floor(outline.cy - R - pad), W = Math.ceil(2 * R + 2 * pad), H = W, N = W * H;
  const cx = outline.cx - left, cy = outline.cy - top;
  const flavours = [...new Set(BALLS.map((b) => b.flavour))], lin = {};
  for (const f of flavours) {
    const { data, info } = await sharp(`public/img/pop-19-flavour-${f}-cut.webp`).flatten({ background: PAGE }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    lin[f] = [0, 1, 2].map((ch) => Float32Array.from({ length: N }, (_, i) => LUT[data[(((i / W) | 0) + top) * info.width * 3 + ((i % W) + left) * 3 + ch]]));
  }
  const uv = (i) => [((i % W) + 0.5 - cx) / R, (((i / W) | 0) + 0.5 - cy) / R];
  const coat = Float32Array.from({ length: N }, (_, i) => {
    const [u, v] = uv(i);
    return Math.hypot(u, v) < GRHO && !(v > 0.74 && Math.abs(u) < 0.42) ? 1 : 0;
  });
  const bad = new Float32Array(N);
  for (const f of flavours) {
    const Y = gblur(Float32Array.from({ length: N }, (_, i) => lum([lin[f][0][i], lin[f][1][i], lin[f][2][i]])), W, H, 0.8);
    let m = coat, base;
    for (let it = 0; it < 3; it++) {
      base = nblur(Y, m, W, H, 0.04 * R).v;
      m = coat.map((v, i) => (v && Y[i] > 0.9 * base[i] && Y[i] < 1.1 * base[i] ? 1 : 0));
    }
    for (let i = 0; i < N; i++) if (coat[i] && !m[i]) bad[i] = 1;
  }
  const near = gblur(bad, W, H, 0.8), drizzle = gblur(gblur(bad, W, H, 3).map((v) => (v > 0.6 ? 1 : 0)), W, H, 4);
  const clean = [];
  for (let i = 0; i < N; i++) if (coat[i] && near[i] < 0.15 && drizzle[i] < 0.02) clean.push(i);
  const T0 = Math.log(1e-3), T1 = Math.log(1.5), TN = 256, colours = {};
  for (const f of flavours) {
    const c = lin[f], px = clean.map((i) => [lum([c[0][i], c[1][i], c[2][i]]), i]).sort((a, b) => a[0] - b[0]);
    const per = Math.floor(px.length / NB), ys = new Float64Array(NB), ratio = [0, 1, 2].map(() => new Float64Array(NB));
    for (let k = 0; k < NB; k++) {
      const part = px.slice(k * per, (k + 1) * per);
      ys[k] = Math.log(part[per >> 1][0]);
      for (let ch = 0; ch < 3; ch++) ratio[ch][k] = quantile(part.map(([y, i]) => c[ch][i] / y), 0.5);
    }
    for (const a of ratio) for (let pass = 0; pass < 2; pass++) {
      const h = Float64Array.from(a);
      for (let k = 0; k < NB; k++) a[k] = (h[Math.max(0, k - 1)] + 2 * h[k] + h[Math.min(NB - 1, k + 1)]) / 4;
    }
    // a table over the logarithm of the brightness, with the flavour's saturation worked in
    const table = new Float32Array(TN * 3);
    const yLit = ys[Math.round(0.85 * NB)];
    for (let t = 0; t < TN; t++) {
      const y0 = T0 + ((T1 - T0) * t) / (TN - 1), y = Math.max(y0, HOLD[f] ? Math.log(HOLD[f]) + yLit : -Infinity);
      let k = 0;
      while (k < NB - 2 && ys[k + 1] < y) k++;
      const fr = Math.min(1, Math.max(0, (y - ys[k]) / (ys[k + 1] - ys[k])));
      const level = Math.exp(y0 - yLit), deep = 1 - ss(level, 0.25, 0.5), sat = SAT[f] * (1 + (1 - ss(level, 0.3, 0.7)) * ((SHADE_SAT[f] ?? 1) - 1));
      for (let ch = 0; ch < 3; ch++) table[t * 3 + ch] = Math.max(0.02, 1 + (ratio[ch][k] * (1 - fr) + ratio[ch][k + 1] * fr - 1) * sat) * (1 + deep * ((SHADE_TINT[f]?.[ch] ?? 1) - 1));
    }
    colours[f] = {
      lit: Math.exp(yLit),
      // the colour at brightness Y
      at(Y, out) {
        const t = Math.min(TN - 1.001, Math.max(0, ((Math.log(Math.max(Y, 1e-4)) - T0) / (T1 - T0)) * (TN - 1))), i = Math.floor(t), fr = t - i;
        for (let ch = 0; ch < 3; ch++) out[ch] = table[i * 3 + ch] * (1 - fr) + table[i * 3 + 3 + ch] * fr;
        const k = Y / lum(out);
        out[0] *= k; out[1] *= k; out[2] *= k;
        return out;
      },
    };
  }
  console.log(`guide pops: lit side ${flavours.map((f) => `${f} ${colours[f].lit.toFixed(2)}`).join(', ')}`);
  return colours;
}

// ---- 3. Each ball's surface. A dipped pop is never a true sphere: the cake ball is rolled by hand and the coating runs and
// settles before it sets, so it has a slow swell here and there, a slight squash, and a soft dent or two where it was pressed
// (the coating that ran down to the stick is the neck's, below; its fine texture is the photo's, section 1). That is a height
// over the unit sphere, in radii, seeded per ball. Its rim is the ball's outline, so no outline is a perfect circle; its slope
// tilts the surface the light falls on and the softbox is mirrored in, so the swells and dents show as they would.
const axis = (st) => [(st.l[0] + st.r[0]) / 2, (st.l[1] + st.r[1]) / 2]; // a stick's centre line, x = k y + c
// Perlin's improved gradient noise in 3D, seeded: smooth, within about -0.6..0.6 (standard deviation about 0.2)
function perlin(seed) {
  const rand = rng(seed), p = Array.from({ length: 256 }, (_, i) => i), P = new Uint8Array(512);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [p[i], p[j]] = [p[j], p[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
  const g = (h, x, y, z) => {
    h &= 15;
    const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z;
    return (h & 1 ? -u : u) + (h & 2 ? -v : v);
  };
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
    x -= X; y -= Y; z -= Z;
    const xi = X & 255, yi = Y & 255, zi = Z & 255, u = fade(x), v = fade(y), w = fade(z);
    const A = P[xi] + yi, AA = P[A] + zi, AB = P[A + 1] + zi, B = P[xi + 1] + yi, BA = P[B] + zi, BB = P[B + 1] + zi;
    const l = (a, b, t) => a + t * (b - a);
    return l(
      l(l(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), l(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
      l(l(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), l(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v),
      w,
    );
  };
}
const NRIM = 2048;
function surface(b, n) {
  const seed = 4099 + n * 104729, rand = rng(seed);
  const big = perlin(seed + 1), mid = perlin(seed + 2), mot = perlin(seed + 4), o = Array.from({ length: 9 }, () => rand() * 50);
  // a slight squash along a random axis, not quite in the picture's plane
  const qa = rand() * Math.PI, q = norm3(Math.cos(qa), Math.sin(qa), rand() - 0.5), squash = 0.012 + 0.014 * rand();
  // two to four soft dents, each with a faint raised lip, on the side facing us; shallow, or under the light they read as pits
  const pits = [];
  const on = (zmin) => {
    for (;;) {
      const v = norm3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (v[2] > zmin) return v;
    }
  };
  for (let k = 2 + Math.floor(rand() * 3); k > 0; k--) pits.push({ c: on(0.3), s: 0.07 + 0.09 * rand(), a: 0.002 + 0.003 * rand() });
  let amp = 1;
  const h = (x, y, z) => {
    let v =
      0.026 * big(1.5 * x + o[0], 1.5 * y + o[1], 1.5 * z + o[2]) +
      0.004 * mid(4.2 * x + o[3], 4.2 * y + o[4], 4.2 * z + o[5]) +
      squash * ((x * q[0] + y * q[1] + z * q[2]) ** 2 - 1 / 3);
    for (const d of pits) {
      const t = ((x - d.c[0]) ** 2 + (y - d.c[1]) ** 2 + (z - d.c[2]) ** 2) / (2 * d.s * d.s);
      if (t < 12) v -= d.a * (1 - 0.6 * t) * Math.exp(-t);
    }
    return amp * v;
  };
  // the outline: the height along the rim (a ball seen from the front has its outline at z = 0); where a ball has a limit
  // (round), all its lumps are scaled down until the outline keeps within it of its own mean
  const rim = new Float32Array(NRIM + 1), outline = () => {
    for (let i = 0; i <= NRIM; i++) rim[i] = 1 + h(Math.cos((2 * Math.PI * i) / NRIM), Math.sin((2 * Math.PI * i) / NRIM), 0);
  };
  outline();
  if (b.round) {
    const mean = rim.reduce((t, v) => t + v, 0) / rim.length, off = rim.reduce((t, v) => Math.max(t, Math.abs(v - mean)), 0) * b.r;
    if (off > b.round) { amp = b.round / off; outline(); }
  }
  // the height's slope along the surface at the point p of the unit sphere (its gradient, less its part along p): the surface's
  // normal there is p less the slope
  const E = 0.0015;
  const slope = (x, y, z, out) => {
    const h0 = h(x, y, z);
    const gx = (h(x + E, y, z) - h0) / E, gy = (h(x, y + E, z) - h0) / E, gz = (h(x, y, z + E) - h0) / E;
    const gp = gx * x + gy * y + gz * z;
    out[0] = gx - gp * x; out[1] = gy - gp * y; out[2] = gz - gp * z;
    return out;
  };
  // a faint, slow mottle in the coating's colour, about 1% either way, so two pops of one flavour are not one print
  const tone = (x, y, z) => 1 + 0.035 * mot(4 * x + o[2], 4 * y + o[5], 4 * z + o[8]) + 0.02 * mot(11 * x + o[1], 11 * y + o[4], 11 * z + o[7]);
  return { rim, slope, tone, rand, turn: (rand() - 0.5) * 0.3 }; // turn: its own small turn of the softbox's reflection
}

// the ball's outline: its radius (in the file's pixels) towards (dx, dy) from its centre
function rimR(b, S, dx, dy) {
  const a = ((Math.atan2(dy, dx) / (2 * Math.PI) + 1) % 1) * NRIM, i = Math.floor(a), f = a - i;
  return b.r * (S.rim[i] * (1 - f) + S.rim[i + 1] * f);
}
// The sticks are drawn up into the balls from the row 40 px below where each leaves the old coating, and that row is wider than
// the lines measured in STICKS (those are the lit part; each stick has a shaded side): its half-width, from the photo's alpha.
async function stickHalfWidths() {
  const { data: alpha, info } = await sharp(`${SRC}/pop-06-hero-vase-cut.webp`).ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
  for (const st of STICKS) {
    const y = st.top + 40, [kc, cc] = axis(st), xc = Math.round(kc * y + cc), row = (x) => alpha[y * info.width + x];
    let l = xc, r = xc;
    while (row(l - 1) > 40) l--;
    while (row(r + 1) > 40) r++;
    st.half = Math.max(xc - l, r - xc) + 1;
  }
}
// The neck, where a stick goes in. The coating ran down the stick while it set and pooled there: from the ball it curves in, in
// a smooth hollow, and tapers to a sleeve round the stick, only a little wider than the stick itself (the stick's width and
// 6 px), that ends a little way down it in a soft, uneven edge: two slow waves and one drip, 8 to 15 px between its highest
// and lowest point. Ball and sleeve are solids (the stick lies in the picture's plane, and most go in off the ball's centre),
// joined by a smooth union of their distance fields, so the hollow is a rounded fillet, not a corner; the visible surface is
// found along each pixel's line of sight. All in the file's pixels, from the ball's centre. In BALLS a ball's sleeve can be made
// longer or shorter (sleeve), its hollow tighter (fillet) and its drip smaller (drip): the far-left pop's neck is kept short and
// tight, or it shows as a flat shelf and a sliver beside the pop in front of it; the far-right pop's, seen side-on next to the
// front-right pop (G), is kept slim and its end is a tongue (taper: the sleeve is that much shorter at the stick's sides than down
// its middle), with a small drip in its middle, or it reads as a hooked flap or a square tab.
function neckOf(b, S) {
  const st = STICKS.find((t) => t.ball === b.id);
  if (!st) return null;
  const [kc, cc] = axis(st), len = Math.hypot(kc, 1), ax = kc / len, ay = 1 / len;
  const qc = (b.x - cc) * ay - b.y * ax; // the ball's centre, across from the stick's centre line
  const rs = rimR(b, S, ax, ay), te = Math.sqrt(rs * rs - qc * qc); // the ball's radius down the stick; where the stick goes in
  const cw = st.half + 3; // the sleeve's radius: a little more than the stick's
  const k = (0.27 + 0.12 * S.rand()) * b.r * (b.fillet ?? 1), Lc = (0.16 + 0.08 * S.rand()) * b.r * (b.sleeve ?? 1);
  // where the sleeve ends, by how far across the stick: the edge's two waves and its drip
  const ph = [S.rand() * 2 * Math.PI, S.rand() * 2 * Math.PI], dq = b.drip ? 0 : S.rand() * 1.2 - 0.6, drip = (7 + 5 * S.rand()) * (b.drip ?? 1);
  const end = (q) => te + Lc * (1 - (b.taper ?? 0) * Math.min(1, (q / cw) ** 2)) + 3.2 * Math.sin((1.9 * q) / cw + ph[0]) + 1.6 * Math.sin((4.7 * q) / cw + ph[1]) + drip * Math.exp(-(((q / cw - dq) / 0.35) ** 2));
  // a smooth minimum whose curvature is continuous too (cubic), so the hollow shows no crease where it starts; and how much of
  // it is a's
  const smin = (a, c, k) => {
    const h = Math.max(k - Math.abs(a - c), 0) / k;
    return [Math.min(a, c) - (h * h * h * k) / 6, ss(c - a, -k, k)];
  };
  // The distance field at (dx, dy, z), with the ball's radius R there, and how much of it is the ball's (1) or the sleeve's (0).
  const field = (dx, dy, z, R) => {
    const t = dx * ax + dy * ay, q = dx * ay - dy * ax + qc; // along the stick and across it
    const sleeve = Math.max(-smin(-(Math.hypot(q, z) - cw), -(t - end(q)), 4)[0], -t); // its end rounded off: a soft edge
    return smin(Math.hypot(dx, dy, z) - R, sleeve, k);
  };
  // Where the photo's detail is looked up for a point of the sleeve. On the ball that is the point's direction from the centre,
  // which along a sleeve hardly changes and would draw the grain and the speckles out into streaks. So the sleeve is unrolled:
  // from the direction of the place the stick goes in (on the ball's rim), a step round the sleeve goes along the rim and a
  // step down it goes towards us, each as far as it would be on the ball.
  const bx = te * ax - qc * ay, by = te * ay + qc * ax, bl = Math.hypot(bx, by), c0 = [bx / bl, by / bl];
  const look = (dx, dy, z, out) => {
    const t = dx * ax + dy * ay, q = dx * ay - dy * ax + qc, round = (cw * Math.atan2(q, Math.max(z, 1e-3))) / b.r, down = Math.max(0, t - te) / b.r;
    const l = Math.hypot(c0[0] - round * c0[1], c0[1] + round * c0[0], down);
    out[0] = (c0[0] - round * c0[1]) / l; out[1] = (c0[1] + round * c0[0]) / l; out[2] = down / l;
    return out;
  };
  // Two to four small flecks on the sleeve, as on the guide's necks (the patches of the photo seldom put one there): where each
  // is (along the stick and across it), how big and how dark.
  const flecks = Array.from({ length: 2 + Math.floor(S.rand() * 3) }, () => ({ t: te + (0.2 + 0.65 * S.rand()) * Lc, q: (S.rand() * 1.3 - 0.65) * cw, r: 1.1 + 1.1 * S.rand(), a: 0.45 + 0.35 * S.rand() }));
  const fleck = (dx, dy) => {
    const t = dx * ax + dy * ay, q = dx * ay - dy * ax + qc;
    let a = 0;
    for (const f of flecks) a = Math.max(a, f.a * Math.exp(-((t - f.t) ** 2 + (q - f.q) ** 2) / (2 * f.r * f.r)));
    return a;
  };
  return {
    yEnd: (te + Lc + 22) * ay + cw + 6, // how far below the ball's centre it reaches
    // only near the stick can the sleeve change anything
    near: (dx, dy) => Math.abs(dx * ay - dy * ax + qc) < cw + k + 4 && dx * ax + dy * ay > 0.5 * te,
    field,
    look,
    fleck,
    // on the stick, past the ball: where the sleeve's end can throw its thin shadow
    onStick: (dx, dy) => Math.abs(dx * ay - dy * ax + qc) < cw - 1 && dx * ax + dy * ay > te,
  };
}

// ---- 4. The photo's detail on a ball. The photo shows one side of one pop, and eight copies of it would be eight copies. So a
// ball's surface is divided among NSEED points spread evenly over it (turned at random per ball); each point's neighbourhood
// shows a patch of the photo's ball, from a random place on it, turned by a random angle and perhaps mirrored. The patch is
// carried over as a piece of a sphere onto a sphere (the photo's ball turned in space until the patch's middle faces the
// seed), so a speckle keeps its true shape wherever on the ball it ends up, and narrows towards the rim as it should. Patches
// meet along the lines halfway between seeds (nudged a little, so the cells are uneven), feathered over FEATHER; where a patch
// has a hole (the drizzle, a flake) or would show a part of the photo's ball that faces the camera by less than FACING (its
// speckles there are squeezed, and came out as long smears), the next nearest patch shows through. The detail is taken a
// little sharper than the pixel size calls for (CRISP of that blur), so that the speckles keep dark cores.
// t folded back and forth into lo..hi (a mirror at each end)
const fold = (t, lo, hi) => {
  const w = hi - lo, m = (((t - lo) % (2 * w)) + 2 * w) % (2 * w);
  return lo + (m > w ? 2 * w - m : m);
};
const NSEED = 44, PATCH_RHO = 0.5, FEATHER = 0.014, PICKS = 8, FACING = 0.6, CRISP = 0.6;
function detailOf(SPK, b, n) {
  const rand = rng(300 + n * 71);
  // a random turn in space, from a random unit quaternion
  const q4 = [0, 0, 0, 0].map(() => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand())), ql = Math.hypot(...q4);
  const [qw, qx, qy, qz] = q4.map((v) => v / ql);
  const turn = ([x, y, z]) => [
    (1 - 2 * (qy * qy + qz * qz)) * x + 2 * (qx * qy - qz * qw) * y + 2 * (qx * qz + qy * qw) * z,
    2 * (qx * qy + qz * qw) * x + (1 - 2 * (qx * qx + qz * qz)) * y + 2 * (qy * qz - qx * qw) * z,
    2 * (qx * qz - qy * qw) * x + 2 * (qy * qz + qx * qw) * y + (1 - 2 * (qx * qx + qy * qy)) * z,
  ];
  const cs = [], Ms = [], bias = [];
  for (let k = 0; k < NSEED; k++) {
    const zf = 1 - (2 * (k + 0.5)) / NSEED, rf = Math.sqrt(1 - zf * zf), c = turn([rf * Math.cos(k * GOLDEN), rf * Math.sin(k * GOLDEN), zf]);
    // where on the photo's ball its patch comes from: of PICKS random places with little of them in a hole, the most speckled
    // (the photo's pop is speckled unevenly, and its clear side alone made the balls look bare beside the guide's)
    let src = null, best = -1;
    for (let t = 0; t < PICKS; t++) {
      const a = rand() * 2 * Math.PI, rr = PATCH_RHO * Math.sqrt(rand()), u = rr * Math.cos(a), v = rr * Math.sin(a);
      const i = Math.round(SPK.cy + v * SPK.R) * SPK.W + Math.round(SPK.cx + u * SPK.R), score = SPK.cover[i] < 0.6 ? SPK.cover[i] - 1 : SPK.rich[i];
      if (score > best) { best = score; src = [u, v, Math.sqrt(1 - u * u - v * v)]; }
    }
    const th = rand() * 2 * Math.PI, mir = rand() < 0.5 ? -1 : 1, nudge = (rand() - 0.5) * 0.03;
    if (c[2] < -0.4) continue; // on the far side
    // the turn that takes the ball's point p to the photo's: p's part along the seed goes along the patch's middle, its parts
    // across it are turned (and mirrored) into the patch's own two directions
    const [e1, e2] = frame(c), [f1, f2] = frame(src);
    const A = e1.map((v, i) => mir * (Math.cos(th) * v - Math.sin(th) * e2[i])), B = e1.map((v, i) => Math.sin(th) * v + Math.cos(th) * e2[i]);
    const M = new Float64Array(9);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = f1[i] * A[j] + f2[i] * B[j] + src[i] * c[j];
    cs.push(c); Ms.push(M); bias.push(nudge);
  }
  const { W, H, cx, cy, R, grain, ok } = SPK, levels = SPK.levels(b.thin ?? 0, b.pins ?? 0, b.cut ?? 0, b.grow ?? 1, b.vary ?? 1, SPECK_STYLE[b.flavour] ?? 'plain'), ns = cs.length, near = [0, 0, 0], dist = [0, 0, 0];
  // The detail at the point p of the ball (a unit vector), into out: the coating's colour as a ratio (three channels) and its
  // grain. foot is how many of the photo's pixels one of the picture's covers there, which picks the blur.
  return (px, py, pz, foot, out) => {
    dist[0] = dist[1] = dist[2] = 9;
    for (let k = 0; k < ns; k++) {
      const c = cs[k], d = 1 - (px * c[0] + py * c[1] + pz * c[2]) + bias[k];
      if (d < dist[0]) { dist[2] = dist[1]; near[2] = near[1]; dist[1] = dist[0]; near[1] = near[0]; dist[0] = d; near[0] = k; }
      else if (d < dist[1]) { dist[2] = dist[1]; near[2] = near[1]; dist[1] = d; near[1] = k; }
      else if (d < dist[2]) { dist[2] = d; near[2] = k; }
    }
    const want = CRISP * 0.5 * Math.sqrt(Math.max(0, foot * foot - 1)); // the blur that pixel size calls for, a little less
    const lv = want <= LEVELS[1] ? 0 : 1, lf = Math.min(1, Math.max(0, (want - LEVELS[lv]) / (LEVELS[lv + 1] - LEVELS[lv])));
    const la = levels[lv], lb = levels[lv + 1];
    let rem = 1, w2 = 0, g = 0;
    out[0] = out[1] = out[2] = 0;
    for (let m = 0; m < 3 && rem > 1e-3; m++) {
      const M = Ms[near[m]], sz = M[6] * px + M[7] * py + M[8] * pz;
      if (sz < FACING) continue;
      const X = cx + R * (M[0] * px + M[1] * py + M[2] * pz), Y = cy + R * (M[3] * px + M[4] * py + M[5] * pz);
      const a = rem * bil(ok, W, H, X, Y) * ss(sz, FACING, FACING + 0.1) * (m < 2 ? 0.5 + 0.5 * Math.min(1, (dist[m + 1] - dist[m]) / FEATHER) : 1);
      if (a <= 0) continue;
      for (let ch = 0; ch < 3; ch++) out[ch] += a * ((1 - lf) * bil(la[ch], W, H, X, Y) + lf * bil(lb[ch], W, H, X, Y));
      g += a * bil(grain, W, H, X, Y);
      w2 += a * a;
      rem -= a;
    }
    // What no patch covers (all three have a hole there) is filled from the photo's clean field, the nearest patch's place
    // folded back and forth into it, so no spot is left bare of grain.
    if (rem > 1e-3) {
      const M = Ms[near[0]], X = cx + R * fold(M[0] * px + M[1] * py + M[2] * pz, FIELD[0], FIELD[2]), Y = cy + R * fold(M[3] * px + M[4] * py + M[5] * pz, FIELD[1], FIELD[3]);
      for (let ch = 0; ch < 3; ch++) out[ch] += rem * ((1 - lf) * bil(la[ch], W, H, X, Y) + lf * bil(lb[ch], W, H, X, Y));
      g += rem * bil(grain, W, H, X, Y);
      w2 += rem * rem;
    }
    // the grain keeps its strength where two patches are mixed
    out[3] = w2 > 0 ? g / Math.sqrt(w2) : 0;
    return out;
  };
}

// ---- 5. The light. The bouquet photograph is lit by one large soft light from the upper left and a little in front (a first-
// order fit of the old chocolate pops' brightness to their facing puts it at about 125 degrees round from the right, up and to
// the left; the vase's rim and the sticks are brightest on that side too). The eight balls are lit as that set would light them,
// worked out, not painted:
// - The key: a round softbox of radius KEY_R at KEY_DIST from the middle of the bouquet (HUB), towards KEY. Each point of a ball
//   adds up NK points of it, each by the cosine of its angle to the surface (eased by WRAP, for the light the coating lets
//   through just past the edge of the shade) unless another ball is in the way: that is the soft shade a pop throws on its
//   neighbour, sharp near where they touch and wide further off. On a ball's coating that shade is drawn in: a neighbour counts
//   as SHADE_R of its size and the softbox as SHADE_BOX of its own. At full size the shade between two pops side by side was
//   a broad dark band 50 px wide, where a photograph of pops this close shows a dark seam that is gone within 30.
// - The room: a dim light from everywhere (AMB of the key at its strongest, AMB_DIR more from AMB_F, above and in front), again
//   only where no ball is in the way, so the gaps between pops close down to dark; and where a ball is in the way, that ball's
//   own colour as the key lights it there (as a share of WHITE, a white card's brightness), times BOUNCE. On a ball that light
//   keeps its brightness but only BLEED of its colour (section 7); on the sticks it keeps its colour.
// A point's light is then one number for the key, and a colour for the rest.
const KEY = norm3(-0.42, -0.6, 0.68), HUB = [880, 560, -380], KEY_DIST = 2400, KEY_R = 950, WRAP = 0.15;
const AMB = 0.16, AMB_F = norm3(-0.15, -0.55, 0.82), AMB_DIR = 0.8, BOUNCE = 0.8, WHITE = 0.8;
const NK = 128, NA = 96, SHADE_R = 0.82, SHADE_BOX = 0.5;
function lightRig(balls) {
  const Lp = HUB.map((v, i) => v + KEY[i] * KEY_DIST), [a1, a2] = frame(KEY);
  // the softbox's points, from its middle (kp), and the same turned a quarter turn (kq): a little of each turns them all
  const kp = new Float64Array(NK * 3), kq = new Float64Array(NK * 3), hl = new Float64Array(NA * 3);
  for (let k = 0; k < NK; k++) {
    const rr = KEY_R * Math.sqrt((k + 0.5) / NK), t = k * GOLDEN;
    for (let i = 0; i < 3; i++) {
      kp[k * 3 + i] = rr * (Math.cos(t) * a1[i] + Math.sin(t) * a2[i]);
      kq[k * 3 + i] = rr * (Math.cos(t) * a2[i] - Math.sin(t) * a1[i]);
    }
  }
  // directions over a hemisphere, more of them near its pole (as the cosine), so that their plain mean is the light received
  for (let k = 0; k < NA; k++) {
    const rr = Math.sqrt((k + 0.5) / NA), t = k * GOLDEN + 0.7;
    hl[k * 3] = rr * Math.cos(t); hl[k * 3 + 1] = rr * Math.sin(t); hl[k * 3 + 2] = Math.sqrt(1 - rr * rr);
  }
  const nb = balls.length, bx = balls.map((b) => b.x), by = balls.map((b) => b.y), bz = balls.map((b) => b.z), r2 = balls.map((b) => b.r * b.r), k2 = r2.map((v) => v * SHADE_R * SHADE_R);
  // The light at the point (px, py, pz) whose surface faces (nx, ny, nz), into o: the key as it arrives (0), as it would with
  // nothing in the way (1) and how much of the softbox is in view (2); the room's light and the neighbours' as a colour (3..5)
  // and the room's with nothing in the way (6). self is the ball the point is on (it cannot shade itself; -1: every ball can).
  // whole names a ball that shades at its full size, from the whole softbox (a neck's own ball), or is -1 for all of them (the
  // sticks, whose shade is as it was), or -2 for none. turn is an angle the softbox's points and the room's directions are
  // turned by: a different one at every point of a ball, or the same points everywhere draw faint bands across a soft shade.
  const sample = (self, px, py, pz, nx, ny, nz, o, whole = -2, turn = 0) => {
    const box = whole === -1 ? 1 : SHADE_BOX, ct = Math.cos(turn), st = Math.sin(turn);
    let eK = 0, eF = 0, vis = 0;
    for (let k = 0; k < NK; k++) {
      const qx = ct * kp[k * 3] + st * kq[k * 3], qy = ct * kp[k * 3 + 1] + st * kq[k * 3 + 1], qz = ct * kp[k * 3 + 2] + st * kq[k * 3 + 2];
      let wx = Lp[0] + qx - px, wy = Lp[1] + qy - py, wz = Lp[2] + qz - pz;
      const il = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz);
      wx *= il; wy *= il; wz *= il;
      // is that point of the softbox in view? (looked for nearer the softbox's middle: SHADE_BOX)
      let sx = Lp[0] + box * qx - px, sy = Lp[1] + box * qy - py, sz = Lp[2] + box * qz - pz;
      const sl = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
      sx *= sl; sy *= sl; sz *= sl;
      let open = 1;
      for (let j = 0; j < nb; j++) {
        if (j === self) continue;
        const ox = bx[j] - px, oy = by[j] - py, oz = bz[j] - pz, t = ox * sx + oy * sy + oz * sz;
        if (t > 0 && ox * ox + oy * oy + oz * oz - t * t < (whole === -1 || whole === j ? r2[j] : k2[j])) { open = 0; break; }
      }
      vis += open;
      const c = (nx * wx + ny * wy + nz * wz + WRAP) / (1 + WRAP);
      if (c > 0) { eF += c; eK += c * open; }
    }
    o[0] = eK / NK; o[1] = eF / NK; o[2] = vis / NK;
    // the hemisphere the surface faces
    let t1x, t1y, t1z;
    if (Math.abs(ny) < 0.9) { t1x = -nz; t1y = 0; t1z = nx; } else { t1x = 0; t1y = nz; t1z = -ny; }
    const tl = 1 / Math.sqrt(t1x * t1x + t1y * t1y + t1z * t1z);
    t1x *= tl; t1y *= tl; t1z *= tl;
    const t2x = ny * t1z - nz * t1y, t2y = nz * t1x - nx * t1z, t2z = nx * t1y - ny * t1x;
    let aR = 0, aG = 0, aB = 0, aF = 0;
    for (let k = 0; k < NA; k++) {
      const hx = ct * hl[k * 3] - st * hl[k * 3 + 1], hy = st * hl[k * 3] + ct * hl[k * 3 + 1], hz = hl[k * 3 + 2];
      const wx = hx * t1x + hy * t2x + hz * nx, wy = hx * t1y + hy * t2y + hz * ny, wz = hx * t1z + hy * t2z + hz * nz;
      const env = Math.max(0, (AMB * (1 + AMB_DIR * (wx * AMB_F[0] + wy * AMB_F[1] + wz * AMB_F[2]))) / (1 + AMB_DIR));
      aF += env;
      let hit = -1, th = 1e9;
      for (let j = 0; j < nb; j++) {
        if (j === self) continue;
        const ox = bx[j] - px, oy = by[j] - py, oz = bz[j] - pz, t = ox * wx + oy * wy + oz * wz;
        if (t <= 0) continue;
        const d2 = ox * ox + oy * oy + oz * oz - t * t;
        if (d2 >= r2[j]) continue;
        const tt = t - Math.sqrt(r2[j] - d2);
        if (tt < th) { th = tt; hit = j; }
      }
      if (hit < 0) { aR += env; aG += env; aB += env; continue; }
      // the neighbour there, as the key lights it
      const b = balls[hit], ir = 1 / b.r, tt = Math.max(0, th);
      const c = ((px + tt * wx - b.x) * KEY[0] + (py + tt * wy - b.y) * KEY[1] + (pz + tt * wz - b.z) * KEY[2]) * ir;
      const lit = 0.1 + 0.9 * Math.max(0, (c + 0.2) / 1.2);
      aR += b.bounce[0] * lit; aG += b.bounce[1] * lit; aB += b.bounce[2] * lit;
    }
    o[3] = aR / NA; o[4] = aG / NA; o[5] = aB / NA; o[6] = aF / NA;
    return o;
  };
  return { sample, Lp };
}

// ---- 6. What lies on the coating: chocolate drizzle on five pops, sugar pearls on two (the oreo has none: its crumbs are its topping).
// The drizzle is the flavour guide's: lines of dark chocolate piped across the top of the pop, each lying where a flat cut
// through the ball would (the piping bag moves in a straight line), so on the picture they are arcs that leave the top rim
// along it and swing in over the front, parallel to each other, as the guide's do. A pop's lines share the direction they are
// spaced along in the picture (across, in degrees from the right, clockwise; near 180 leans them the other way) and how far
// their cuts are turned to the camera (tilt: none would draw them straight). Each line has its place across the ball (in
// degrees from the middle cut), where its tip is (in degrees round its cut from the point nearest the camera; it starts
// DRIZZLE_OVER beyond the rim), its width at its widest (percent of the diameter, on the surface) and whether its tail ends in
// a drop. A line is widest in its first third (where exactly, and how fast it then narrows, by lot for each: no two have one
// outline), narrows from one side more than the other, and ends blunt and round at TIP of its width; or, on two lines of
// the bouquet, in a fine tail (TIP_FINE) that widens again, smoothly, into a small flat drop (DROP of the radius across).
// Its edge wavers a little. It has settled flat: CHOC_THICK of the radius thick, which is all it lifts the pop's outline by
// where it crosses it. Its outline is drawn; its surface is the real drizzle's (section 1), laid along it (section 7).
const DRIZZLE = {
  A: { across: -32, tilt: 26, lines: [[-20, -26, 8.4, 0], [4, -14, 9.4, 1], [29, -18, 8, 0]] },
  B: { across: 172, tilt: 30, lines: [[-22, 2, 8.4, 0], [8, -12, 7.6, 0]] },
  D: { across: 16, tilt: 22, lines: [[-30, -8, 7.2, 0], [-4, 8, 8, 0], [27, -14, 7, 0]] },
  E: { across: 176, tilt: 28, lines: [[-4, -10, 7.8, 0], [22, 0, 8.4, 0]] },
  F: { across: 4, tilt: 29, lines: [[-36, -8, 8.2, 0], [-11, 6, 9.4, 0], [15, -2, 8.8, 1]] },
};
const DRIZZLE_OVER = 0.14, TIP = 0.24, TIP_FINE = 0.08, DROP = 0.0125, CHOC_THICK = 0.008;
// the greater of two distances, eased over k where they meet (so two shapes join without a corner)
const smax = (p, q, k) => Math.max(p, q) + (Math.max(k - Math.abs(p - q), 0) / k) ** 3 * (k / 6);
function drizzleOf(b, n) {
  const d = DRIZZLE[b.id];
  if (!d) return null;
  const rad = Math.PI / 180, g = d.tilt * rad, a = [Math.cos(g) * Math.cos(d.across * rad), Math.cos(g) * Math.sin(d.across * rad), Math.sin(g)];
  // round a cut: b1 its point nearest the camera, b2 along the picture, turned so that a line starts at the top
  const b1 = norm3(-a[2] * a[0], -a[2] * a[1], 1 - a[2] * a[2]), c2 = cross(a, b1), b2 = c2[1] < 0 ? c2.map((v) => -v) : c2, rand = rng(8111 + n * 577);
  const lines = d.lines.map(([lat, tip, width, drop], k) => {
    const la = lat * rad, cl = Math.cos(la), rim = -Math.acos(Math.max(-1, Math.min(1, -Math.tan(la) * Math.tan(g)))), w0 = width / 100;
    // which of its sides lies away from the light on the picture (halfway along what shows of it): the real drizzle's dark
    // side goes there, and its shade on the coating
    const pm = (rim + tip * rad) / 2, mid = [0, 1, 2].map((i) => Math.sin(la) * a[i] + cl * (Math.cos(pm) * b1[i] + Math.sin(pm) * b2[i])), am = a[0] * mid[0] + a[1] * mid[1] + a[2] * mid[2];
    const dark = KEY[0] * (a[0] - am * mid[0]) + KEY[1] * (a[1] - am * mid[1]) > 0 ? -1 : 1;
    return { la, cl, from: rim - DRIZZLE_OVER, len: (tip * rad - rim + DRIZZLE_OVER) * cl, w0, drop, dark, tex: k + n, peak: 0.16 + 0.16 * rand(), fall: 1.05 + 0.9 * rand(), lean: 0.3 + 0.55 * rand(), ph: Array.from({ length: 3 }, () => rand() * 2 * Math.PI) };
  });
  // At the point p of the unit sphere, into out: how far inside the nearest line's edge it is (0; in radii, negative outside),
  // the chocolate's thickness there (1), whether it is on that line's side away from the light (2), where on the line it is
  // (3: along, 0 to 1; 4: across, 0 at its dark side to 1) and which strip of the real drizzle the line shows (5). Returns
  // false where no line is near.
  const at = (px, py, pz, out) => {
    const c = px * a[0] + py * a[1] + pz * a[2], lat = Math.asin(Math.max(-1, Math.min(1, c))), phi = Math.atan2(px * b2[0] + py * b2[1] + pz * b2[2], px * b1[0] + py * b1[1] + pz * b1[2]);
    let found = false;
    out[0] = -1; out[1] = 0;
    for (const l of lines) {
      const t0 = lat - l.la;
      if (Math.abs(t0) > 2.6 * l.w0) continue;
      const sa = (phi - l.from) * l.cl, u = sa / l.len;
      if (u < -0.02 || u > 1.25) continue;
      // its half-width there: growing to its widest by peak, then narrowing to its end's
      const end = l.drop ? TIP_FINE : TIP, w = l.w0 * (0.82 + 0.18 * ss(u, 0, l.peak)) * (u <= l.peak ? 1 : 1 - (1 - end) * Math.min(1, (u - l.peak) / (1 - l.peak)) ** l.fall) * (1 + 0.035 * Math.sin(28 * sa + l.ph[0]) + 0.02 * Math.sin(61 * sa + l.ph[1]));
      const t = t0 + l.lean * (l.w0 - w) - 0.07 * l.w0 * Math.sin(17 * sa + l.ph[2]);
      // past its tip what is near is its round end; a drop is a round one there too, grown into the tail
      const r = Math.hypot(sa - l.len, t), re = l.drop ? DROP : end * l.w0, sd = l.drop ? smax(u > 1 ? -r : w - Math.abs(t), re - r, re) : Math.max(u > 1 ? -r : w - Math.abs(t), re - r);
      if (!found || sd > out[0]) {
        const wide = Math.max(w, r < re ? re : 0);
        out[0] = sd; out[1] = CHOC_THICK * ss(sd, 0, 0.3 * wide); out[2] = (t < 0 ? -1 : 1) === l.dark ? 1 : 0;
        out[3] = Math.min(1, Math.max(0, u)); out[4] = 0.5 - 0.5 * Math.max(-1, Math.min(1, t / wide)) * l.dark; out[5] = l.tex;
      }
      found = true;
    }
    return found;
  };
  return { at, a };
}

// The pearls are the How to order photograph's (public/img/pop-22-row-flavours.webp, from Pexels 8601853): small sugar pearls scattered over the
// top of a pop, white on two of them and a pale lilac on the third, lumpy, some of them stuck together. Here each is a
// small lump of sugar pressed into the coating (PEARL_SINK of its height is under it), drawn, none of them cut from the
// photo: n of them on a pop, all in view (none past the pop's outline, save one where proud says so, and none against the
// edge of a pop in front), PEARL_SIZE of the pop's diameter across, round a pole on the upper side of the pop (pole), most
// of them within spread of it and none below the pop's middle. Two or three of them have one or two more stuck to them
// (overlapping: a pair, a triple); the others keep a little apart. None is round: its outline has two to four soft lumps
// (about a tenth of its radius in all), and one in three is squashed, 1.2 to 1.3 times as long as wide. All by lot, seeded.
// The pops' dark speckles are left as they were under them.
const PEARLS = {
  C: { n: 26, pole: [0.02, -0.72, 0.69], spread: 1.0, tint: 'white' },
  G: { n: 17, pole: [0.06, -0.74, 0.67], spread: 0.85, tint: 'white' },
};
const PEARL_SIZE = [0.027, 0.0465], PEARL_SINK = 0.3;
function pearlsOf(b, S, n, fronts) {
  const d = PEARLS[b.id];
  if (!d) return null;
  const rand = rng(9311 + n * 733), pole = norm3(...d.pole), [e1, e2] = frame(pole), out = [];
  const dir = (th, az) => norm3(...[0, 1, 2].map((i) => Math.cos(th) * pole[i] + Math.sin(th) * (Math.cos(az) * e1[i] + Math.sin(az) * e2[i])));
  const size = () => (PEARL_SIZE[0] + (PEARL_SIZE[1] - PEARL_SIZE[0]) * rand()) * b.r;
  // a pearl at c of radius r, if it is in view there and clear of the others (of all but the one it is stuck to)
  const put = (c, r, stuck, proud) => {
    const R = rimR(b, S, c[0], c[1]);
    if (!proud && (c[1] > -0.04 || c[2] < 0.3 || Math.hypot(c[0], c[1]) * R + r > R - 2)) return false;
    for (const f of fronts) if (Math.hypot(b.x + c[0] * R - f.b.x, b.y + c[1] * R - f.b.y) < rimR(f.b, f.S, b.x + c[0] * R - f.b.x, b.y + c[1] * R - f.b.y) + 1.5 * r) return false;
    for (const q of out) if (q !== stuck && Math.acos(Math.min(1, c[0] * q.c[0] + c[1] * q.c[1] + c[2] * q.c[2])) * b.r < 1.3 * (r + q.r)) return false;
    // its outline's lumps (their sizes and where round it they are), and its squash
    const lumps = [rand() < 1 / 3 ? 0.09 + 0.04 * rand() : 0.035 * rand(), 0.025 + 0.025 * rand(), 0.015 + 0.02 * rand()].map((v) => [v, rand() * 2 * Math.PI]);
    const rest = R + (1 - 2 * PEARL_SINK) * r;
    out.push({ c, r, lumps, x: c[0] * rest, y: c[1] * rest, z: c[2] * rest, bx: c[0] * R, by: c[1] * R });
    return true;
  };
  if (d.proud) put(norm3(d.proud[0], d.proud[1], 0.03), size(), null, true);
  // the stuck ones: a first pearl, and one or two more grown into it
  for (let k = 0, tries = 0; k < 2 + (rand() < 0.5 ? 1 : 0) && tries < 300; tries++) {
    const c = dir(d.spread * rand() ** 1.2, rand() * 2 * Math.PI), r = size();
    if (!put(c, r, null)) continue;
    k++;
    const first = out[out.length - 1], [f1, f2] = frame(c);
    for (let m = 1 + (rand() < 0.4 ? 1 : 0), t2 = 0; m > 0 && t2 < 40 && out.length < d.n; t2++) {
      const r2 = size() * 0.9, az = rand() * 2 * Math.PI, gap = ((r + r2) * (0.62 + 0.16 * rand())) / b.r;
      if (put(norm3(...[0, 1, 2].map((i) => Math.cos(gap) * c[i] + Math.sin(gap) * (Math.cos(az) * f1[i] + Math.sin(az) * f2[i]))), r2, first)) m--;
    }
  }
  // the rest, each on its own: fewer the further from the pole
  for (let tries = 0; out.length < d.n && tries < 4000; tries++) put(dir(1.35 * d.spread * rand() ** 1.25, rand() * 2 * Math.PI), size(), null);
  // the furthest from the camera first
  return { list: out.sort((p, q) => p.z - q.z), tint: d.tint };
}

// ---- 7. One ball, as a layer of its own (linear light, premultiplied by its cover), over its box of the canvas.
// Its finish is set against the guide's pops, measured: every figure below was tuned until the same measurement on a ball here
// and on the guide's pop of its flavour, both brought to one diameter, gave the same number (speckles: how many, how large, how
// dark and what colour; the sheen: how wide at a quarter, half and three quarters of its height, how far over the ball's
// middle brightness, and its colour; the grain: its contrast in the light and in the shade).
// The surface is lit a little less lumpy than it is (TILT of its slope; the full slope made every swell a dent), but mirrors
// with more of it (TILT_SPEC), so the sheen sits a little differently on each hand-dipped pop.
const TILT = 0.4, TILT_SPEC = 0.4;
// A neighbour's light darkens or lifts a pop's shade, but must not dye it: a shade in the neighbour's colour reads as one pop's
// colour bleeding into the next. Only BLEED of the colour of the light that is not the key's is kept.
const BLEED = 0.08;
// Below the lit side's brightness the light is eased by a power of MID (the mid-tones a little lighter, as in the owner's
// favourite earlier version; the lit side and the sheen untouched).
const MID = 0.88;
// The photo's fine grain is in its detail already; TEX more of it goes on before the lens, so it is part of the picture, and
// TEX_FINE after it, crisp. It is a share of the coating's brightness and fades into the shade as the guide's does: all of it
// in the light, GRAIN_DIM in the half shade; in the deepest shade it is GRAIN_SHADE stronger again (a camera's noise shows
// there, and the guide's pops have it).
const TEX = 0.2, TEX_FINE = 0.5, GRAIN_DIM = 0.6, GRAIN_SHADE = 0.5;
// The speckles are the photo's own, where they lie in its patches: each a dark core in a soft skirt. As on the guide's pops
// they darken the coating, each channel by the photo's own share, so on the pale pops they are a warm chocolate brown. Their
// cores are given the guide's depth: darker by MARK (and, in the core only, MARK_SOFT more per px a ball is out of focus: the
// photo's and the lens's softness take the darkest point off a small speckle), but never darker than MARK_CAP, which they near
// smoothly, so a core is evenly dark, not a black pinhole. Red is darkened a little less than green and blue (MARK_CH, and
// MARK_CAP: the darkest cores keep a tenth of the coating's red and a twentieth of its green), which makes the cores the
// maroon brown of the guide's, not a darker tone of the coating. On red velvet the coating's own strongest channel is
// darkened a little less (MARK_OWN): a deep red, not black; on funfetti the sprinkles keep their colour (MARK_F), the oreo's
// crumbs are shown as section 1 made them (CRUMBS_AS_MADE: their brown is already their own), and on the brown coatings a speckle is only darker coating (GREY_SPECKS). Round each core its soft skirt is a little darker than in the photo too (to the power SKIRT): a faint halo, as
// the guide's speckles have. The coating's soft pitting, the faint lights and darks 3 to 6 px across between the speckles, is
// the photo's own (to the power PIT).
const MARK = 1.6, MARK_CAP = [0.9, 0.955, 0.945], MARK_SOFT = 0.65, MARK_OWN = { redvelvet: 0.05 }, MARK_CH = { other: [0.93, 1.05, 1] }, SKIRT = 1.35, PIT = 1.08;
// MARK_F: a flavour's own MARK (funfetti's sprinkles keep their colour, not deepened); GREY_SPECKS: how far a speckle loses its
// own colour and is only darker coating
const MARK_F = { funfetti: 1 }, CAP_F = { funfetti: [0.98, 0.98, 0.98] }, CRUMBS_AS_MADE = { oreo: true }, GREY_SPECKS = { cocoa: 0.7, brownie: 1, redvelvet: 1 };
// LIFT_F: a speckle no darker than this share below the coating (soft), as on the guide: on red velvet the photo's dark specks
// read as blemishes
const LIFT_F = { redvelvet: 0.08 };
// The softbox's reflection in the coating, which is satin, not glass: a sheen, one soft lobe (as tangents: SHEEN_W by SHEEN_H
// across, turned by BOX_ROT; SHEEN_P shapes it, 2 a bell, more a flatter top) with no edge and no hot middle. It is light added
// to the coating's own (SPEC at its brightest, times SHEEN for the flavour: the same reflection stands out more on a dark
// coating), and only as far as the softbox is in view from there; the colour is then the guide's own for that brightness, so
// the sheen is a lighter tone of the coating, never white. The grain breaks it into small glints (SPARK times the grain). In
// BALLS a ball's lobe can be made wider (lobe: the front-right pop's top measured narrower than its guide pop's).
// Round the lobe the pale coatings have a wider, fainter one as well (BROAD of SPEC, WIDE times as wide): on the guide, and on
// the owner's favourite earlier version, their lit side is light well beyond the sheen itself.
// On red velvet the top of the sheen is levelled: above KNEE of TOP times the lit side's brightness the light nears TOP
// smoothly and never passes it, so the brightest part is a small plateau, as on the guide's pops, not a point.
// Where the guide's colour at that brightness is more saturated than the guide's own sheen is (red velvet), WHITEN of the
// sheen's share of the light is taken out of the colour.
const SPEC = 0.1, SHEEN_W = 0.3, SHEEN_H = 0.4, SHEEN_P = 2.6, BOX_ROT = 0.2, SPARK = 4;
const SHEEN = { cocoa: 1.2, vanilla: 0.95, brownie: 2.6, redvelvet: 1.3, funfetti: 0.8, oreo: 0.9 };
const BROAD = { vanilla: 2.15, funfetti: 2.0, oreo: 1.6, cocoa: 0.8 }, WIDE = 2.7;
const TOP = { redvelvet: 1.33 }, KNEE = 0.78, WHITEN = { redvelvet: 0.15 };
// The lens: nothing in the photograph is sharper than about LENS px (a blur), and the pops further back are softer (soft).
const LENS = 0.5;
// The coating's end on the stick throws a shadow LIP px long, LIP_SHADE dark where it starts.
const LIP = 5, LIP_SHADE = 0.45;
// The sleeve hangs in its ball's shade, where the room's light alone leaves it flat: a soft light from NECK_FACE, in front and
// to the upper left (NECK_FILL at most), rounds it, and leaves a thin sheen line (NECK_LINE at its brightest) where the sleeve
// faces halfway between that light and us.
const NECK_FACE = norm3(-0.5, -0.25, 0.83), NECK_HALF = norm3(-0.5, -0.25, 1.83), NECK_FILL = 0.08, NECK_LINE = 0.025;
// Where a pop in front overlaps one behind, the one behind is OVER darker along the edge, fading out over OVER_W px: the two
// are close there, and little of the room's light gets in between. It is a plain darkening, so the hue stays the pop's own,
// and it is less where the worked-out shade is deep already.
const OVER = 0.28, OVER_W = 32;
// Under the headline's end (the wide file only) the far-left pop is lit as the others are and then printed darker, all of it
// alike (UNDER of its light), so its light still comes from the upper left; its speckles are fainter (UNDER_SPECK of their
// darkness) where the headline's full stop lands (UNDER_BOX: left, top, right, bottom), so none sits beside it as a second
// dot; and the shade along the front-left pop's edge is deeper (UNDER_OVER), which sets the two apart at that low light.
const UNDER = 0.36, UNDER_SPECK = 0.65, UNDER_BOX = [17, 500, 300, 780], UNDER_OVER = 0.45;
// what a fleck on a sleeve leaves of the coating's red, green and blue: the photo's speckles' own brown
const FLECK = [0.59, 0.45, 0.48];
// light over 0.72 rolls off under 0.89 (level 242) instead of clipping: the saturated channels in the reflection, and the pale
// pops, which so never reach white
const shoulder = (v) => (v <= 0.72 ? v : 0.72 + 0.17 * (1 - Math.exp(-(v - 0.72) / 0.17)));
// The drizzle (section 6) has settled flat on the coating, so it takes the coating's own light, with no gloss of its own:
// CHOC of that light on its lit face (set until the drizzle's brightness, measured as the guide's is, matched the guide's),
// times the real drizzle's own brightness there (section 1's strips: a line's length along the strip's, its width across it,
// the strip's dark side on the line's side away from the light), which gives it the real thing's dark band, paler lit edge
// and soft mottling (each channel to a power of its own, CHOC_BAND: the guide's dark band is redder and bluer than its face);
// the coating's grain runs on through it (CHOC_TEX). On the coating beside it, on the side away from the
// light only, it leaves a soft shade (CHOC_SHADE at its edge, falling to a third of that every CHOC_CAST of the radius).
const CHOC = [0.165, 0.07, 0.038], CHOC_BAND = [0.84, 0.88, 0.86], CHOC_TEX = 0.5, CHOC_SHADE = 0.2, CHOC_CAST = 0.0125;
// The pearls (section 6) are matt sugar that lets the light through, so they are lit almost flat: PEARL of the light that
// reaches the pearl as a whole (the key past the other pops, and the room's), down to PEARL_DARK of that only where the
// surface faces well away from the light, where it also takes PEARL_BOUNCE of the colour its own pop throws back (the faint
// tint of the coating on a pearl's shaded side); and a small soft highlight on the side towards the light (PEARL_HL, PEARL_HW
// radians wide). A pearl is a low dome over its lumpy outline, and where it goes into the coating the coating closes over
// its edge within PEARL_RIM px. It leaves a small soft shade on the coating, on the side away from the light: a blur
// PEARL_BLUR of its radius (and 1.5 px) wide, PEARL_CAST of its radius from its foot, PEARL_SHADE at its darkest.
const PEARL = { white: [0.72, 0.715, 0.7], lilac: [0.57, 0.454, 0.571] }, PEARL_DARK = 0.6, PEARL_BOUNCE = 0.22, PEARL_HL = 0.22, PEARL_HW = 0.3, PEARL_RIM = 2, PEARL_SHADE = 0.32, PEARL_BLUR = 0.45, PEARL_CAST = 1.3;
// (the pearls' brightest light rolls off under 0.97, level 251: they are the whitest things in the picture)
const pearly = (v) => (v <= 0.8 ? v : 0.8 + 0.17 * (1 - Math.exp(-(v - 0.8) / 0.17)));
function drawBall(b, n, S, nk, SPK, colour, rig, fronts, under) {
  const blur = Math.hypot(LENS, b.soft || 0), pad = Math.ceil(3 * blur) + 2, dz = drizzleOf(b, n), pearls = pearlsOf(b, S, n, fronts), out = (pearls ? 1.1 : 1.06) * b.r;
  const x0 = Math.max(0, Math.floor(b.x - out) - pad), x1 = Math.min(CW - 1, Math.ceil(b.x + out) + pad);
  const y0 = Math.max(0, Math.floor(b.y - out) - pad), y1 = Math.min(CH - 1, Math.ceil(Math.max(b.y + out, nk ? b.y + nk.yEnd + 6 : 0)) + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, n2 = w * h;
  // The shape. Away from the stick a pixel's point on the ball is its offset over the outline's radius there; near it, the
  // surface of the ball-and-sleeve solid is found along the line of sight (bisection: the field grows with z), and its facing is
  // the field's gradient. Per pixel: its cover, the point's direction from the ball's centre (U, V, Z; on the sleeve, where its
  // detail is looked up instead), its facing before the ball's lumps (GX, GY, GZ), how much of it is the ball's and not the
  // sleeve's (HB), how far towards us it is (ZA), and the sleeve's own flecks (FK).
  const [cov, U, V, Z, GX, GY, GZ, HB, ZA, lip, FK] = Array.from({ length: 11 }, () => new Float32Array(n2)), lk = [0, 0, 0];
  const lifted = new Uint8Array(n2), dq = [0, 0, 0, 0, 0, 0];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = x + 0.5 - b.x, dy = y + 0.5 - b.y, R = rimR(b, S, dx, dy), j = (y - y0) * w + x - x0;
    if (nk && nk.near(dx, dy)) {
      const [f0] = nk.field(dx, dy, 0, R);
      cov[j] = Math.min(1, Math.max(0, 0.5 - f0));
      // the coating has some thickness: its end throws a thin shadow on the stick just below it
      if (f0 < LIP && nk.onStick(dx, dy)) lip[j] = LIP_SHADE * (1 - ss(f0, 0, LIP)) * (1 - cov[j]);
      if (cov[j] <= 0) continue;
      let lo = 0, hi = R + b.r * 0.3;
      if (f0 < 0) for (let it = 0; it < 22; it++) {
        const m = (lo + hi) / 2;
        if (nk.field(dx, dy, m, R)[0] > 0) hi = m;
        else lo = m;
      }
      const ee = 0.5, [, hb] = nk.field(dx, dy, lo, R);
      const g = norm3(
        nk.field(dx + ee, dy, lo, R)[0] - nk.field(dx - ee, dy, lo, R)[0],
        nk.field(dx, dy + ee, lo, R)[0] - nk.field(dx, dy - ee, lo, R)[0],
        Math.max(0, nk.field(dx, dy, lo + ee, R)[0] - nk.field(dx, dy, lo - ee, R)[0]) + 1e-6,
      );
      const pb = norm3(dx, dy, lo + 1e-3), pn = nk.look(dx, dy, lo, lk);
      [U[j], V[j], Z[j]] = norm3(hb * pb[0] + (1 - hb) * pn[0], hb * pb[1] + (1 - hb) * pn[1], hb * pb[2] + (1 - hb) * pn[2]);
      [GX[j], GY[j], GZ[j]] = g;
      FK[j] = (1 - hb) * nk.fleck(dx, dy);
      HB[j] = hb; ZA[j] = lo;
    } else {
      // (where a line of drizzle crosses the outline it lifts it by its own height)
      const rr = Math.hypot(dx, dy), up = dz && rr > R - 1 && rr < R + 0.05 * b.r && dz.at(dx / rr, dy / rr, 0, dq) ? dq[1] * b.r : 0;
      cov[j] = Math.min(1, Math.max(0, 0.5 - (rr - R - up)));
      if (cov[j] <= 0) continue;
      if (rr - R >= 0.5) lifted[j] = 1;
      let u = dx / R, v = dy / R;
      const rho = Math.hypot(u, v);
      if (rho > 0.999) { u *= 0.999 / rho; v *= 0.999 / rho; }
      const z = Math.sqrt(1 - u * u - v * v);
      U[j] = GX[j] = u; V[j] = GY[j] = v; Z[j] = GZ[j] = z;
      HB[j] = 1; ZA[j] = z * R;
    }
  }
  // The photo's detail there: the coating's colour as a ratio (DR, DG, DB: the speckles) and its grain (GG), which fades
  // towards the rim, where it is seen too edge-on to show, and in the hollow between ball and sleeve, where two lookups are mixed.
  const lit = b.gain * colour.lit, tint = colour.at(lit, [0, 0, 0]), tmax = Math.max(...tint), chroma = (tmax - Math.min(...tint)) / tmax;
  const deep = tint.map((v, ch) => (MARK_F[b.flavour] ?? MARK) * (1 - ((MARK_OWN[b.flavour] ?? 0) * chroma * v) / tmax) * (MARK_CH[b.flavour] ?? MARK_CH.other)[ch]), blurred = MARK_SOFT * (b.soft || 0);
  // A channel's share (d, the photo's) as it is shown: plain coating's faint lights and darks to the power pit (its grain and
  // pitting, stronger or weaker), a speckle's skirt to the power SKIRT, its core darker by the gain deep, up to MARK_CAP;
  // faint: under the headline's full stop.
  const cap = CAP_F[b.flavour] ?? MARK_CAP, asMade = CRUMBS_AS_MADE[b.flavour], mark = (d, ch, pit, faint) => {
    if (asMade) return d ** pit;
    const dk = 1 - d;
    if (dk < 0.04) return d ** pit;
    if (LIFT_F[b.flavour]) { const L = LIFT_F[b.flavour]; return Math.max(d ** pit, 1 - L * (1 - Math.exp(-dk / L))); }
    // (the gain grows from 1 where a speckle is faint to its full value in the core; what a ball out of focus adds, only in
    // the core: a core is deepened, the speckle no wider)
    const core = ss(dk, 0.1, 0.4), gain = (1 + (deep[ch] - 1) * core) * (1 + blurred * ss(dk, 0.3, 0.6)), m = d ** (pit + (SKIRT - pit) * ss(dk, 0.04, 0.12)) * (1 - core) + (1 - cap[ch] * Math.tanh((gain * dk) / cap[ch])) * core;
    return faint < 1 ? 1 - (1 - m) * (faint + (1 - faint) * (1 - ss(dk, 0.08, 0.2))) : m;
  };
  const [DR, DG, DB, GG, FT] = Array.from({ length: 5 }, () => new Float32Array(n2)), detail = detailOf(SPK, b, n), dt = [0, 0, 0, 0];
  for (let j = 0; j < n2; j++) {
    if (!cov[j]) continue;
    detail(U[j], V[j], Z[j], SPK.R / b.r / Math.sqrt(Math.max(GZ[j], 0.03)), dt);
    // under the headline's full stop the speckles are fainter
    let faint = 1;
    if (under) {
      const x = x0 + (j % w), y = y0 + ((j / w) | 0);
      faint = 1 - (1 - UNDER_SPECK) * ss(x, UNDER_BOX[0] - 30, UNDER_BOX[0]) * (1 - ss(x, UNDER_BOX[2], UNDER_BOX[2] + 30)) * ss(y, UNDER_BOX[1] - 30, UNDER_BOX[1]) * (1 - ss(y, UNDER_BOX[3], UNDER_BOX[3] + 30));
    }
    // on the sleeve a sprinkle's colour is the ball's, drawn out and cut off by the sleeve's end (a bright patch on the drip's
    // tip): there the detail keeps only its light and dark, and only half of that
    if (HB[j] < 1) { const sv = 1 - HB[j], dy = lum(dt); for (let ch = 0; ch < 3; ch++) dt[ch] = 1 + (dt[ch] + (dy - dt[ch]) * sv - 1) * (1 - 0.5 * sv); }
    for (let ch = 0; ch < 3; ch++) dt[ch] = Math.min(1.25, dt[ch] * (1 - FK[j] * (1 - FLECK[ch])));
    // on the brown coatings a speckle is darker coating, not the photo's red-brown (which reads as rust there)
    const grey = GREY_SPECKS[b.flavour];
    if (grey) { const dy = lum(dt); for (let ch = 0; ch < 3; ch++) dt[ch] += (dy - dt[ch]) * grey; }
    DR[j] = dt[0]; DG[j] = dt[1]; DB[j] = dt[2]; FT[j] = faint;
    GG[j] = dt[3] * ss(GZ[j], 0.08, 0.45) * (1 - 3.4 * HB[j] * (1 - HB[j]));
  }
  // The light, and the picture.
  const Lb = norm3(rig.Lp[0] - b.x, rig.Lp[1] - b.y, rig.Lp[2] - b.z);
  // the softbox's two sides, as seen from this ball
  const t1 = norm3(Lb[2], 0, -Lb[0]), t2 = cross(Lb, t1), ca = Math.cos(BOX_ROT + S.turn), sa = Math.sin(BOX_ROT + S.turn);
  const b1 = t1.map((v, i) => ca * v + sa * t2[i]), b2 = t1.map((v, i) => ca * t2[i] - sa * v);
  const px = new Float32Array(n2 * 4), fine = new Float32Array(n2), o = new Float64Array(7), sl = [0, 0, 0], col = [0, 0, 0], jitter = rng(555 + n * 131);
  // (what the drizzle and the pearls add is turned by lots of its own, so the coating's are the ones it had without them)
  const o2 = new Float64Array(7), jitter2 = rng(777 + n * 131);
  const sheen = SPEC * (SHEEN[b.flavour] ?? 1) * (b.sheen ?? 1), broad = SPEC * (BROAD[b.flavour] ?? 0), dark = under ? UNDER : 1;
  const top = TOP[b.flavour] ? TOP[b.flavour] * lit : 0, whiten = WHITEN[b.flavour] ?? 0, lobe = b.lobe ?? 1;
  for (let j = 0; j < n2; j++) {
    px[j * 4 + 3] = lip[j];
    if (!cov[j]) continue;
    const x = x0 + (j % w), y = y0 + ((j / w) | 0), u = U[j], v = V[j], z = Z[j], hb = HB[j];
    S.slope(u, v, z, sl);
    let nx = GX[j] - TILT * hb * sl[0], ny = GY[j] - TILT * hb * sl[1], nz = GZ[j] - TILT * hb * sl[2];
    let il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx *= il; ny *= il; nz *= il;
    // where it is: on the neck, never inside its own ball (whose outline is not quite the sphere the shade is worked out with)
    let Px = x + 0.5, Py = y + 0.5, Pz = b.z + ZA[j];
    if (hb < 0.98) {
      const d = Math.hypot(Px - b.x, Py - b.y, Pz - b.z), k = Math.max(1, (1.003 * b.r) / d);
      Px = b.x + (Px - b.x) * k; Py = b.y + (Py - b.y) * k; Pz = b.z + (Pz - b.z) * k;
    }
    const turn = 2 * Math.PI * (lifted[j] ? jitter2() : jitter());
    rig.sample(hb < 0.98 ? -1 : n, Px, Py, Pz, nx, ny, nz, o, hb < 0.98 ? n : -2, turn);
    // the room's and the neighbours' light: all of its brightness, BLEED of its colour; and the sleeve's own soft light
    const aY = 0.2126 * o[3] + 0.7152 * o[4] + 0.0722 * o[5], nf = hb < 1 ? NECK_FILL * (b.neck ?? 1) * (1 - hb) * Math.max(0, nx * NECK_FACE[0] + ny * NECK_FACE[1] + nz * NECK_FACE[2]) ** 1.5 : 0;
    const Tr = o[0] + aY + BLEED * (o[3] - aY) + nf, Tg = o[0] + aY + BLEED * (o[4] - aY) + nf, Tb = o[0] + aY + BLEED * (o[5] - aY) + nf, e = 0.2126 * Tr + 0.7152 * Tg + 0.0722 * Tb;
    // the grain's strength here: all of it in the light, GRAIN_DIM of it in the half shade, a little more again in the deepest
    const gk = (GRAIN_DIM + (1 - GRAIN_DIM) * ss(e, 0.3, 0.95)) * (1 + GRAIN_SHADE * ss(1 - e, 0.65, 0.9));
    fine[j] = gk;
    // the sheen: how far into its lobe the softbox's mirror image is here
    let sx = GX[j] - TILT_SPEC * hb * sl[0], sy = GY[j] - TILT_SPEC * hb * sl[1], sz = GZ[j] - TILT_SPEC * hb * sl[2];
    il = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
    sx *= il; sy *= il; sz *= il;
    const rx = 2 * sz * sx, ry = 2 * sz * sy, rz = 2 * sz * sz - 1, cs = rx * Lb[0] + ry * Lb[1] + rz * Lb[2];
    let sp = 0;
    if (cs > 0.1) {
      const a = (rx * b1[0] + ry * b1[1] + rz * b1[2]) / cs, c = (rx * b2[0] + ry * b2[1] + rz * b2[2]) / cs;
      const d2 = ((a / SHEEN_W) ** 2 + (c / SHEEN_H) ** 2) / lobe ** 2;
      sp = (sheen * Math.exp(-0.5 * d2 ** (SHEEN_P / 2)) * Math.max(0, 1 + SPARK * GG[j]) + broad * Math.exp((-0.5 * d2) / (WIDE * WIDE))) * o[2] * (0.4 + 0.6 * hb);
    }
    // and the sleeve's thin sheen line
    if (hb < 1) sp += NECK_LINE * (b.neck ?? 1) * (1 - hb) * Math.max(0, nx * NECK_HALF[0] + ny * NECK_HALF[1] + nz * NECK_HALF[2]) ** 60;
    // the guide's colour for that brightness, tinted by the colour of the light, with the photo's speckles and grain
    let Yt = lit * (e < 1 ? e ** MID : e) * S.tone(u, v, z) + sp;
    if (top && Yt > KNEE * top) Yt = KNEE * top + (1 - KNEE) * top * Math.tanh((Yt - KNEE * top) / ((1 - KNEE) * top));
    colour.at(Yt, col);
    if (whiten && sp > 0) {
      const wh = Math.max(-1, Math.min(1, (whiten * sp) / Yt)), Yc = 0.2126 * col[0] + 0.7152 * col[1] + 0.0722 * col[2];
      col[0] += (Yc - col[0]) * wh; col[1] += (Yc - col[1]) * wh; col[2] += (Yc - col[2]) * wh;
    }
    const tex = 1 + TEX * gk * GG[j], pit = PIT * gk, ft = FT[j];
    // beside a pop in front of it: a little darker, in its own hue
    let over = 0;
    for (const f of fronts) {
      const fx = x + 0.5 - f.b.x, fy = y + 0.5 - f.b.y, d = Math.hypot(fx, fy) - rimR(f.b, f.S, fx, fy);
      if (d < OVER_W) over = Math.max(over, 1 - ss(d, 0, OVER_W));
    }
    const dim = (1 - (under ? UNDER_OVER : OVER) * over * ss(e, 0.1, 0.5)) * dark, k = tex * dim;
    let c0 = shoulder(col[0] * (Tr / e) * mark(DR[j], 0, pit, ft) * k), c1 = shoulder(col[1] * (Tg / e) * mark(DG[j], 1, pit, ft) * k), c2 = shoulder(col[2] * (Tb / e) * mark(DB[j], 2, pit, ft) * k);
    // the drizzle, where a line of it is near
    if (dz && hb === 1 && dz.at(u, v, z, dq)) {
      // (across the line, as a direction on the surface: how wide a pixel is that way)
      const ca = u * dz.a[0] + v * dz.a[1] + z * dz.a[2], ia = 1 / Math.sqrt(Math.max(1e-6, 1 - ca * ca)), m = Math.min(1, Math.max(0, 0.5 + dq[0] * b.r * Math.max(0.25, Math.hypot((dz.a[0] - ca * u) * ia, (dz.a[1] - ca * v) * ia))));
      if (m < 1 && dq[2]) {
        // the coating beside it, away from the light: in its soft shade
        const sh = 1 - CHOC_SHADE * Math.exp(dq[0] / CHOC_CAST);
        c0 *= sh; c1 *= sh; c2 *= sh;
      }
      if (m > 0) {
        // the chocolate: the real drizzle's brightness there, in the coating's light
        const real = SPK.ribbon(dq[5], dq[3], dq[4]), kc = (dim * (1 + CHOC_TEX * gk * GG[j]) * (e < 1 ? e ** MID : e)) / e;
        c0 += (shoulder(CHOC[0] * Tr * real ** CHOC_BAND[0] * kc) - c0) * m; c1 += (shoulder(CHOC[1] * Tg * real ** CHOC_BAND[1] * kc) - c1) * m; c2 += (shoulder(CHOC[2] * Tb * real ** CHOC_BAND[2] * kc) - c2) * m;
      }
    }
    px[j * 4] = c0 * cov[j]; px[j * 4 + 1] = c1 * cov[j]; px[j * 4 + 2] = c2 * cov[j];
    px[j * 4 + 3] += cov[j];
  }
  if (pearls) {
    const tint = PEARL[pearls.tint], half = norm3(Lb[0], Lb[1], Lb[2] + 1), glow = b.bounce.map((v) => v * PEARL_BOUNCE);
    // their shade on the coating: a soft patch beside each, on the side away from the light
    for (const q of pearls.list) {
      const lc = Lb[0] * q.c[0] + Lb[1] * q.c[1] + Lb[2] * q.c[2], sg = PEARL_BLUR * q.r + 1.5, sx = b.x + q.bx - PEARL_CAST * q.r * (Lb[0] - lc * q.c[0]), sy = b.y + q.by - PEARL_CAST * q.r * (Lb[1] - lc * q.c[1]);
      for (let y = Math.max(y0, Math.floor(sy - 3.5 * sg)); y <= Math.min(y1, Math.ceil(sy + 3.5 * sg)); y++) for (let x = Math.max(x0, Math.floor(sx - 3.5 * sg)); x <= Math.min(x1, Math.ceil(sx + 3.5 * sg)); x++) {
        const j = (y - y0) * w + x - x0, d2 = ((x + 0.5 - sx) ** 2 + (y + 0.5 - sy) ** 2) / (2 * sg * sg);
        if (!cov[j] || d2 > 6.2) continue;
        const k = 1 - PEARL_SHADE * Math.exp(-d2);
        px[j * 4] *= k; px[j * 4 + 1] *= k; px[j * 4 + 2] *= k;
      }
    }
    // the pearls themselves, the furthest first
    for (const q of pearls.list) {
      // the light that reaches the pearl as a whole: the key past the other pops, and the room's
      const dc = Math.hypot(q.x, q.y, q.z + q.r), kc = Math.max(1, (1.003 * b.r) / dc);
      rig.sample(-1, b.x + q.x * kc, b.y + q.y * kc, b.z + (q.z + q.r) * kc, Lb[0], Lb[1], Lb[2], o2, n, 0);
      const aY = 0.2126 * o2[3] + 0.7152 * o2[4] + 0.0722 * o2[5], lv = o2[0] + aY, level = lv < 1 ? lv ** MID : lv, reach = Math.ceil(1.2 * q.r) + 1;
      for (let y = Math.max(y0, Math.floor(b.y + q.y - reach)); y <= Math.min(y1, Math.ceil(b.y + q.y + reach)); y++) for (let x = Math.max(x0, Math.floor(b.x + q.x - reach)); x <= Math.min(x1, Math.ceil(b.x + q.x + reach)); x++) {
        const j = (y - y0) * w + x - x0, X = x + 0.5 - b.x - q.x, Y = y + 0.5 - b.y - q.y, th = Math.atan2(Y, X);
        // its lumpy outline: the radius that way; and the dome over it
        const rr = q.r * (1 + q.lumps[0][0] * Math.cos(2 * (th - q.lumps[0][1])) + q.lumps[1][0] * Math.cos(3 * th + q.lumps[1][1]) + q.lumps[2][0] * Math.cos(4 * th + q.lumps[2][1])), rho = Math.hypot(X, Y) / rr;
        if (rho >= 1 + 0.75 / rr) continue;
        const up = Math.sqrt(Math.max(0, 1 - rho * rho)), a = Math.min(1, Math.max(0, 0.5 + ((1 - rho) * rr) / 1.5)) * (cov[j] > 0 ? ss(q.z + q.r * up - ZA[j], 0, PEARL_RIM) : 1);
        if (a <= 0) continue;
        const rn = Math.min(rho, 1), nx = (rn * X) / Math.max(1e-3, Math.hypot(X, Y)), ny = (rn * Y) / Math.max(1e-3, Math.hypot(X, Y)), nz = Math.sqrt(Math.max(0, 1 - rn * rn));
        // lit almost flat; darker, and tinted by the pop, only where it faces well away from the light
        const lit = ss(nx * Lb[0] + ny * Lb[1] + nz * Lb[2], -0.25, 0.4), shade = PEARL_DARK + (1 - PEARL_DARK) * lit, hl = PEARL_HL * Math.exp(-(Math.acos(Math.min(1, nx * half[0] + ny * half[1] + nz * half[2])) ** 2) / (2 * PEARL_HW * PEARL_HW)) * o2[0];
        for (let c = 0; c < 3; c++) px[j * 4 + c] = pearly((tint[c] * shade + glow[c] * (1 - lit)) * level + hl) * a + px[j * 4 + c] * (1 - a);
        px[j * 4 + 3] = a + px[j * 4 + 3] * (1 - a);
        fine[j] *= 1 - 0.5 * a;
      }
    }
  }
  // the lens
  for (let ch = 0; ch < 4; ch++) {
    const a = gauss(Float32Array.from({ length: n2 }, (_, j) => px[j * 4 + ch]), w, h, blur);
    for (let j = 0; j < n2; j++) px[j * 4 + ch] = a[j];
  }
  // the finest grain goes on after it, crisp (less so the further out of focus the ball is)
  const crisp = TEX_FINE * Math.sqrt(LENS / blur);
  for (let j = 0; j < n2; j++) {
    const k = 1 + crisp * fine[j] * GG[j];
    px[j * 4] *= k; px[j * 4 + 1] *= k; px[j * 4 + 2] *= k;
  }
  return { x0, y0, w, h, px };
}

// ---- 8. The picture.
// layers, back to front, onto a canvas
function stack(layers) {
  const c = new Float32Array(CW * CH * 4);
  for (const { x0, y0, w, h, px } of layers) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const s = (y * w + x) * 4, d = ((y + y0) * CW + x + x0) * 4, k = 1 - px[s + 3];
    for (let ch = 0; ch < 4; ch++) c[d + ch] = px[s + ch] + c[d + ch] * k;
  }
  return c;
}
// A float picture of ch channels made smaller (Lanczos, two lobes, widened to the step, so nothing aliases).
function shrink(a, W, H, ch, W2, H2) {
  const pass = (src, n, m, n2, across) => {
    // n: the length being resized, m: the other one; across: along x
    const out = new Float32Array(n2 * m * ch), step = n / n2, sup = 2 * step;
    for (let i2 = 0; i2 < n2; i2++) {
      const c = (i2 + 0.5) * step - 0.5, lo = Math.max(0, Math.ceil(c - sup)), hi = Math.min(n - 1, Math.floor(c + sup)), wt = [];
      let sum = 0;
      for (let i = lo; i <= hi; i++) {
        const t = ((i - c) / step) * Math.PI, k = Math.abs(t) < 1e-6 ? 1 : (Math.sin(t) / t) * (Math.sin(t / 2) / (t / 2));
        wt.push(k); sum += k;
      }
      for (let o = 0; o < m; o++) for (let k = 0; k < ch; k++) {
        let s = 0;
        for (let i = lo; i <= hi; i++) s += wt[i - lo] * src[(across ? o * n + i : i * m + o) * ch + k];
        out[(across ? o * n2 + i2 : i2 * m + o) * ch + k] = s / sum;
      }
    }
    return out;
  };
  return pass(pass(a, W, H, W2, true), H, W2, H2, false);
}
const STICK_FACE = norm3(-0.3, -0.2, 0.93); // a stick's lit side faces us and a little up and left
// Where a stick comes out from under a pop it is in that pop's shade: CONTACT darker there, back to its own brightness over
// CONTACT_LEN px down the stick (or by STICK_END), whatever the colour; less where the pops' worked-out shade is on it already,
// but every stick is at least CONTACT_TOP darker right under a pop's edge, fading out over CONTACT_TOP_LEN px down its line
// (pixel by pixel, so the shade follows the edge that throws it).
// Below SHADE_END, where the vase's dark rim shows between the sticks, only the stick's own light pixels are shaded.
const CONTACT = 0.68, CONTACT_LEN = 100, CONTACT_TOP = 0.5, CONTACT_TOP_LEN = 40;
// The stock photo's cut-out left a jagged fringe of grey-white pixels down the left edge of the front-left pop's stick (the
// backdrop's light), from FRINGE[0] down to about FRINGE[1], where the stick stands in front of the vase and its edge is its
// own again. There the edge is redrawn along a straight line fitted to it, in the stick's own colour, shaded towards the edge
// as its other side is; the retouch fades out over the last FRINGE[2] px.
const FRINGE = [926, 1112, 30];
function cleanFringe(data, W, H, sc) {
  const st = STICKS.find((t) => t.ball === 'F'), [kc, cc] = axis(st), y0 = Math.round(FRINGE[0] * sc), y1 = Math.min(H - 1, Math.round(FRINGE[1] * sc));
  const stick = (x, y) => data[(y * W + x) * 4 + 3] > 127 && data[(y * W + x) * 4] + data[(y * W + x) * 4 + 1] + data[(y * W + x) * 4 + 2] > 200;
  const rows = [];
  for (let y = y0; y <= y1; y++) {
    let x = Math.round((kc * (y / sc) + cc) * sc);
    if (!stick(x, y)) continue;
    while (stick(x - 1, y)) x--;
    rows.push([y, x]);
  }
  // a straight line through the edge: least squares, then again without the rows furthest off it
  let fit = [0, 0], use = rows;
  for (let pass = 0; pass < 2; pass++) {
    let n = 0, sy = 0, sx = 0, syy = 0, sxy = 0;
    for (const [y, x] of use) { n++; sy += y; sx += x; syy += y * y; sxy += x * y; }
    const k = (n * sxy - sx * sy) / (n * syy - sy * sy);
    fit = [k, (sx - k * sy) / n];
    const off = rows.map(([y, x]) => Math.abs(x - fit[0] * y - fit[1])).sort((p, q) => p - q)[Math.floor(rows.length * 0.7)];
    use = rows.filter(([y, x]) => Math.abs(x - fit[0] * y - fit[1]) <= off);
  }
  const deep = 6 * sc; // how far in from the edge the stick is shaded
  for (let y = y0; y <= y1; y++) {
    const keep = ss(y / sc, FRINGE[1] - FRINGE[2], FRINGE[1]), mix = (i, v) => { data[i] = Math.round(data[i] * keep + v * (1 - keep)); };
    const xs = fit[0] * y + fit[1] + 0.8 * sc, xi = Math.round(xs + 1.5 * deep), ref = [0, 1, 2].map((c) => data[(y * W + xi) * 4 + c]);
    const open = data[(y * W + Math.round(xs - 5 * sc)) * 4 + 3] < 30; // nothing behind the edge here (above the vase)
    for (let x = Math.floor(xs - 4 * sc); x <= Math.ceil(xs + deep); x++) {
      const i = (y * W + x) * 4, d = x + 0.5 - xs, cover = Math.min(1, Math.max(0, d + 0.5));
      if (cover <= 0) {
        // left of the line: fringe goes (clear above the vase; the vase's own colour in front of it)
        if (!stick(x, y)) continue;
        if (open) mix(i + 3, 0);
        else for (let c = 0; c < 4; c++) mix(i + c, data[(y * W + Math.round(xs - 5 * sc)) * 4 + c]);
        continue;
      }
      const f = 0.5 + 0.5 * ss(d, 0, deep), behind = (y * W + Math.round(xs - 5 * sc)) * 4;
      for (let c = 0; c < 3; c++) {
        const v = ref[c] * f * [1, 0.97, 0.86][c] ** (1 - ss(d, 0, deep));
        mix(i + c, open ? v : v * cover + data[behind + c] * (1 - cover));
      }
      mix(i + 3, open ? 255 * cover : 255);
    }
  }
}
async function assemble(file, sc, pops, rig) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  cleanFringe(data, info.width, info.height, sc);
  const W = info.width, H = Math.round(STICK_END * sc), Hp = Math.round(BOTTOM * sc), N = W * H;
  const P = sc === 1 ? pops : shrink(pops, CW, CH, 4, W, Hp), NP = W * Hp; // the pops, at this file's size
  // linear, premultiplied; empty (transparent) down to BOTTOM, the photo from there to STICK_END (only sticks are there)
  const L = new Float32Array(N * 4);
  for (let i = Hp * W; i < N; i++) {
    const a = data[i * 4 + 3] / 255;
    for (let c = 0; c < 3; c++) L[i * 4 + c] = LUT[data[i * 4 + c]] * a;
    L[i * 4 + 3] = a;
  }
  const ballOf = (id) => BALLS.find((b) => b.id === id), o = new Float64Array(7);

  // Sticks. Below where each came out of the old coating (and 40 px more, past its dark collar), as photographed; above, that
  // row carried on up the stick's line, a fraction of a pixel at a time, to 30 px inside its ball. Each row is then lit as the
  // new pops leave it: the light at the stick's middle there (it runs from its ball back to the vase's mouth) over the light
  // with no pops, as a colour, so a stick is dark under its ball and between two pops, and takes a little of their colour. That
  // is smoothed along the stick, and fades out towards SHADE_END, just above the vase, where the photo is as it was. On top of
  // that comes the shade where the stick comes out from under the pops (CONTACT).
  const seen = new Uint8Array(N);
  for (const st of STICKS) {
    const t0 = st.top + 40, m = 20, b = ballOf(st.ball), [kc, cc] = axis(st);
    let yEnd = t0;
    while (yEnd > 0 && Math.hypot(kc * yEnd + cc - b.x, yEnd - b.y) > b.r - 30) yEnd--;
    const Ya = Math.round(yEnd * sc), shade = [0, 1, 2].map(() => new Float32Array(H - Ya));
    for (let Y0 = Ya; Y0 < H; Y0++) {
      const y = Y0 / sc, z = b.z + (HUB[2] - b.z) * Math.min(1, Math.max(0, (y - b.y - 0.9 * b.r) / (1080 - b.y - 0.9 * b.r)));
      rig.sample(-1, kc * y + cc, y, z, ...STICK_FACE, o, -1);
      for (let c = 0; c < 3; c++) shade[c][Y0 - Ya] = 1 + (1 - ss(y, 930, SHADE_END)) * ((o[0] + o[3 + c]) / (o[1] + o[6]) - 1);
    }
    for (let c = 0; c < 3; c++) shade[c] = gblur(shade[c], 1, H - Ya, 5 * sc);
    // where it comes out: below the last row at which a pop covers its middle
    let Ye = -1;
    for (let Y0 = Ya; Y0 < Hp; Y0++) {
      const X = Math.round((kc * (Y0 / sc) + cc) * sc);
      if (X >= 0 && X < W && P[(Y0 * W + X) * 4 + 3] > 0.5) Ye = Y0;
    }
    const reach = Math.min(CONTACT_LEN, STICK_END - 4 - Ye / sc), contact = new Float32Array(H - Ya).fill(1);
    if (Ye >= 0 && reach > 8) for (let Y0 = Ye; Y0 < H; Y0++) {
      const k = Y0 - Ya, d = Y0 / sc - Ye / sc, own = ss(lum([shade[0][k], shade[1][k], shade[2][k]]), 0.5, 0.9);
      contact[k] = 1 - CONTACT * own * (1 - ss(d, 0, reach));
    }
    // how far up the stick's line from a pixel the nearest pop covers it (in the big file's px; CONTACT_TOP_LEN if none does)
    const upTo = Math.ceil(CONTACT_TOP_LEN * sc), under = (X, Y0) => {
      for (let j = 1; j <= upTo; j++) {
        const Y = Y0 - j, Xj = Math.round(X - kc * j);
        if (Y < 0 || Xj < 0 || Xj >= W) break;
        if (Y < Hp && P[(Y * W + Xj) * 4 + 3] > 0.5) return j / sc;
      }
      return CONTACT_TOP_LEN;
    };
    for (let Y0 = Ya; Y0 < H; Y0++) {
      const y = Y0 / sc, ys = Math.max(y, t0), off = kc * (y - ys) * sc;
      const xl = Math.floor((st.l[0] * ys + st.l[1] - m) * sc), xr = Math.ceil((st.r[0] * ys + st.r[1] + m) * sc), Ys = Math.round(ys * sc);
      const pm = (X, c) => {
        if (X < xl || X > xr || X < 0 || X >= W) return 0;
        const i = (Ys * W + X) * 4, a = data[i + 3] / 255;
        return c < 3 ? LUT[data[i + c]] * a : a;
      };
      for (let Xd = Math.floor(xl + off) - 1; Xd <= Math.ceil(xr + off) + 1; Xd++) {
        if (Xd < 0 || Xd >= W) continue;
        const x0 = Math.floor(Xd - off), f = Xd - off - x0, d = (Y0 * W + Xd) * 4;
        if (Y0 >= Hp && (x0 < xl || x0 + 1 > xr)) continue; // below the pops the photo is there already: nothing outside the band
        const a = (1 - f) * pm(x0, 3) + f * pm(x0 + 1, 3);
        if (seen[Y0 * W + Xd] && a <= L[d + 3]) continue;
        seen[Y0 * W + Xd] = 1;
        const col = [0, 1, 2].map((c) => (1 - f) * pm(x0, c) + f * pm(x0 + 1, c)), own = y < SHADE_END ? 1 : ss(lum(col) / Math.max(a, 1e-3), 0.03, 0.12);
        const dim = Math.min(contact[Y0 - Ya], 1 - CONTACT_TOP * (1 - ss(under(Xd, Y0), 0, CONTACT_TOP_LEN)));
        for (let c = 0; c < 3; c++) L[d + c] = col[c] * (1 + own * (shade[c][Y0 - Ya] * dim - 1));
        L[d + 3] = a;
      }
    }
  }

  // the pops over them
  for (let i = 0; i < NP; i++) {
    const k = 1 - Math.min(1, Math.max(0, P[i * 4 + 3]));
    for (let ch = 0; ch < 4; ch++) L[i * 4 + ch] = Math.max(0, P[i * 4 + ch]) + L[i * 4 + ch] * k;
  }

  // Grain, as a photograph has, over the pops only (the vase and sticks keep the photo's own): faint luminance noise, a little
  // clumped.
  const rand = rng(77 + W), white = new Float32Array(N);
  for (let i = 0; i < N; i += 2) {
    const a = Math.sqrt(-2 * Math.log(1 - rand())), t = 2 * Math.PI * rand();
    white[i] = a * Math.cos(t);
    if (i + 1 < N) white[i + 1] = a * Math.sin(t);
  }
  const tmp = new Float32Array(N), grain = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    tmp[i] = 0.25 * white[x > 0 ? i - 1 : i] + 0.5 * white[i] + 0.25 * white[x < W - 1 ? i + 1 : i];
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    grain[i] = (0.25 * tmp[y > 0 ? i - W : i] + 0.5 * tmp[i] + 0.25 * tmp[y < H - 1 ? i + W : i]) / 0.375;
  }
  for (let i = 0; i < NP; i++) {
    const g = Math.min(1, Math.max(0, P[i * 4 + 3]));
    if (!g) continue;
    const k = 1 + (0.004 * grain[i] + 0.0025 * white[i]) * g;
    L[i * 4] *= k; L[i * 4 + 1] *= k; L[i * 4 + 2] *= k;
  }

  // back to sRGB, over the untouched rest
  const outBuf = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    const a = Math.min(1, L[i * 4 + 3]);
    outBuf[i * 4 + 3] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) outBuf[i * 4 + c] = a > 0 ? toS(L[i * 4 + c] / a) : 0;
  }
  // the picture, and where in it the pops are (their cover, as a one-channel picture)
  const cover = Buffer.alloc(W * info.height);
  for (let i = 0; i < NP; i++) cover[i] = Math.round(255 * Math.min(1, Math.max(0, P[i * 4 + 3])));
  return { png: await sharp(outBuf, { raw: { width: W, height: info.height, channels: 4 } }).png().toBuffer(), cover, W, H: info.height };
}

// ---- 9. The files. An encoder smooths away the finest of the coating's grain first (measured on the front-left pop, grain
// one pixel fine: WebP at quality 86 kept two thirds of it in the light and under two thirds in the shade, AVIF at 66 a little
// more), and making the picture smaller takes more of it. So before a file is encoded the pops' grain is strengthened by as much
// as that file will lose: each pixel of plain coating (not at a speckle or an edge: where the picture blurred slightly is
// within PRE_EDGE levels of the picture blurred well) moves further from the picture blurred slightly, by PRE times the
// difference (never more than PRE_MAX levels of it). PRE is, for each format, its value at the big file's size, the power of
// the file's reduction it grows by, and its value in the deep shade (darker than PRE_DARK, in levels), where the grain is
// faintest and the encoders keep least of it, whatever the file. The figures were set by decoding the written files and
// measuring their grain against the guide's pops, as every other figure of the finish was; the previews are not treated.
const PRE = { webp: [1.1, 0.85, 4], avif: [0.9, 1.7, 4.8] }, PRE_DARK = [30, 75], PRE_EDGE = [4, 8], PRE_MAX = 5;
async function emphasised({ png, cover, W, H }, size, fmt) {
  const pic = size ? sharp(png).resize(size[0], size[1], { fit: 'fill' }) : sharp(png);
  const { data, info } = await pic.raw().toBuffer({ resolveWithObject: true }), w = info.width, h = info.height, flat = sharp(data, { raw: { width: w, height: h, channels: 4 } }).flatten({ background: PAGE });
  const near = await flat.clone().blur(0.8).raw().toBuffer(), wide = await flat.clone().blur(4).raw().toBuffer();
  const inside = await sharp(cover, { raw: { width: W, height: H, channels: 1 } }).resize(w, h, { fit: 'fill' }).blur(2).toColourspace('b-w').raw().toBuffer();
  const k = PRE[fmt][0] * (w / CW) ** -PRE[fmt][1];
  for (let i = 0; i < w * h; i++) {
    if (inside[i] < 254) continue;
    const p = i * 4, q = i * 3, edge = Math.max(Math.abs(near[q] - wide[q]), Math.abs(near[q + 1] - wide[q + 1]), Math.abs(near[q + 2] - wide[q + 2]));
    const g = (k + (PRE[fmt][2] - k) * (1 - ss(lum([wide[q], wide[q + 1], wide[q + 2]]), ...PRE_DARK))) * (1 - ss(edge, ...PRE_EDGE));
    if (g > 0) for (let c = 0; c < 3; c++) data[p + c] = Math.max(0, Math.min(255, Math.round(data[p + c] + g * Math.max(-PRE_MAX, Math.min(PRE_MAX, data[p + c] - near[q + c])))));
  }
  return sharp(data, { raw: { width: w, height: h, channels: 4 } });
}

const t00 = Date.now();
const SPK = await sourcePhoto();
const COL = await guideColours(await guideOutline());
const surfaces = Object.fromEntries(BALLS.map((b, n) => [b.id, surface(b, n)]));
await stickHalfWidths();
const necks = Object.fromEntries(BALLS.map((b) => [b.id, neckOf(b, surfaces[b.id])]));
// what each ball throws on its neighbours: its lit colour, as a share of a white card's
for (const b of BALLS) b.bounce = COL[b.flavour].at(b.gain * COL[b.flavour].lit, [0, 0, 0]).map((v) => (v * BOUNCE) / WHITE);
const rig = lightRig(BALLS);
// the pops in front of each one (drawn later) that overlap it in the picture
const frontsOf = (b) => BALLS.slice(BALLS.indexOf(b) + 1).filter((f) => Math.hypot(f.x - b.x, f.y - b.y) < 1.1 * (f.r + b.r)).map((f) => ({ b: f, S: surfaces[f.id] }));
const draw = (b, under) => drawBall(b, BALLS.indexOf(b), surfaces[b.id], necks[b.id], SPK, COL[b.flavour], rig, frontsOf(b), under);
const layers = BALLS.map((b) => {
  const t = Date.now(), l = draw(b, false);
  console.log(`${b.id} ${b.flavour}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  return l;
});
// the far-left pop a second time, as it is under the headline's end, for the wide file
const wide = layers.map((l, n) => (BALLS[n].id === 'E' ? draw(BALLS[n], true) : l));
const cut = await assemble(`${SRC}/pop-06-hero-vase-cut.webp`, 1, stack(wide), rig);
const lit = await assemble(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, stack(layers), rig);
console.log(`drawn in ${((Date.now() - t00) / 1000).toFixed(0)} s`);

if (PREVIEW) {
  const { mkdir } = await import('node:fs/promises');
  await mkdir(PREVIEW, { recursive: true });
  await sharp(cut.png).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/cut.png`);
  await sharp(lit.png).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/lit.png`);
  console.log(`previews in ${PREVIEW}`);
} else {
  // a little above the site's usual quality (80 and 60): at those the coating's fine grain was smoothed away
  const webp = { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true, preset: 'photo' };
  const avif = { quality: 66, effort: 9, chromaSubsampling: '4:4:4' };
  // the sizes components/Home.tsx declares, all encoded side by side (the AVIFs are slow)
  const jobs = [];
  const save = (pic, size, name) => {
    for (const [ext, opts] of [['webp', webp], ['avif', avif]])
      jobs.push(emphasised(pic, size, ext).then((p) => p[ext](opts).toFile(`${OUT}/${name}.${ext}`)).then((i) => `${name}.${ext}  ${i.width}x${i.height}  ${Math.round(i.size / 1024)} KB`));
  };
  save(cut, null, 'pop-20-hero-flavours');
  save(cut, [1200, 1588], 'pop-20-hero-flavours-1200');
  save(cut, [880, 1164], 'pop-20-hero-flavours-880');
  save(lit, null, 'pop-20-hero-flavours-lit-1200');
  save(lit, [800, 1058], 'pop-20-hero-flavours-lit-800');
  for (const line of await Promise.all(jobs)) console.log(line);

  // The link preview's bouquet (app/[locale]/og-image.jpg): the wide-screen cut at 600 wide, 36 px down a 600x630 page-coloured
  // panel, cut off at the foot.
  const og = await sharp(cut.png).flatten({ background: PAGE }).resize({ width: 600 }).extract({ left: 0, top: 0, width: 600, height: 594 }).toBuffer();
  await sharp({ create: { width: 600, height: 630, channels: 3, background: PAGE } })
    .composite([{ input: og, left: 0, top: 36 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile('assets/og/hero-bouquet.jpg');
  console.log('assets/og/hero-bouquet.jpg  600x630');
}
