// Makes the hero bouquet (public/img/pop-11-hero-smooth*, assets/og/hero-bouquet.jpg): the vase and sticks of prototype 07's
// chocolate bouquet (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin), holding eight pops with the smooth,
// speckled coating of the flavour guide in place of the photo's rough, swirled ones.
//
//   node scripts/hero-bouquet.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-bouquet.mjs --preview <dir>  only flattened PNG previews of both crops, nothing else (a quick look)
//
// Each pop is drawn new, as a ball: nothing of the old coating is kept, so neighbouring pops meet in a clean edge. What a
// drawing cannot make is taken from photographs, and what a photograph of one pop cannot give (eight pops, in this bouquet,
// under this light) is worked out as a camera would see it:
// - The coating is the real one, from the guide's high-resolution source photo (design/assets/img/pop-flavour-source-crop.jpg).
//   Each of its pixels over the smooth coating round it makes a layer of detail: every speckle where it lies in the photo, with
//   its own size and colour, and the coating's fine orange-peel grain. The speckles are soft blots in the photo, and are drawn
//   in a little: narrower, some with a darker middle, a few with a tail. Each ball's surface is covered with patches of the
//   layer, from random places on the photo's ball, turned and mirrored at random and carried over sphere to sphere, so nothing
//   is stretched and no two pops match (sections 1 and 4).
// - Colour: its flavour's pop in the guide (public/img/pop-flavour-*-cut.webp), read as the colour the guide's coating has at
//   each brightness. A ball's light is worked out as a brightness and takes the guide's colour for it (section 2). Each pop's
//   exposure (gain, in BALLS) and each flavour's saturation (SAT) are set so that mid-tones are as light and as colourful as in
//   the owner's favourite earlier version, or a little more.
// - Light: the eight balls stand in space (each has a depth), under one big softbox up and to the left, where the bouquet
//   photo's light is, in a dim room. Every point adds up the part of the softbox it sees past the other balls, the room's light
//   that reaches it between them, and the light its neighbours throw back at it (section 5). So the shade of one pop on the
//   next and the dark gaps between them are not painted on: they follow from where the balls are. A neighbour's light keeps its
//   brightness but next to none of its colour, so a pop's shade stays in the pop's own hue: no colour runs from one pop into
//   the next.
// - Sheen: the softbox mirrored in the satin coating, one broad lobe with no edge, shifted a little by the ball's lumps and
//   glittering faintly with the photo's grain, never white; a speckle fades out under it (section 6).
// - Camera: each ball is a layer of its own. The back rows are a little out of focus, nothing is sharper than the photo's own
//   sticks, and a faint grain lies over the pops.
// - Shape: each ball is a little out of round (a seeded height field of slow swells, a squash and a few soft dents). Where its
//   stick goes in, the coating curves in to a sleeve round the stick, in one smooth piece with the ball, and ends a little way
//   down in an uneven edge with a drip, which throws a thin shadow on the stick (section 3).
// - The sticks are the photograph's, below the old coating; above that each is carried on, straight, up into its ball, and
//   each is darkened and tinted as the new pops shade it. The vase and everything from STICK_END down are untouched.
// - On the wide file the far-left pop, where the headline's end lies over it, stands in the shade of a flag: the softbox is cut
//   off there, as far as the old cut darkened that pop, and what is left is the room's light, so the pop is deep in shade but
//   still round and in colour. The narrow file has no flag.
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
// soft, how far out of focus it is (a blur in px). A, the top; B, back left; D, back right; C, the middle; E, far left (the
// headline's end lies over it on wide screens); H, far right; G and F, the two big pops in front.
const BALLS = [
  { id: 'A', flavour: 'vanilla', x: 880, y: 300, r: 230, z: -860, gain: 0.64, soft: 1.2 },
  { id: 'B', flavour: 'caramel', x: 505, y: 425, r: 220, z: -642, gain: 0.54, soft: 1 },
  { id: 'D', flavour: 'strawberry', x: 1340, y: 405, r: 225, z: -669, gain: 0.68, soft: 1 },
  { id: 'C', flavour: 'lemon', x: 950, y: 470, r: 225, z: -410, gain: 0.6, soft: 0.6 },
  { id: 'E', flavour: 'blueberry', x: 262, y: 605, r: 250, z: -282, gain: 1.0, soft: 0.4, sleeve: 0.3, fillet: 0.4 },
  { id: 'H', flavour: 'raspberry', x: 1478, y: 628, r: 225, z: -303, gain: 1.4, soft: 0.4, sleeve: 1.45, fillet: 0.8, drip: 0.12 },
  { id: 'G', flavour: 'blueberry', x: 1105, y: 672, r: 258, z: 0, gain: 1.46, soft: 0 },
  { id: 'F', flavour: 'raspberry', x: 585, y: 628, r: 282, z: 140, gain: 1.17, soft: 0 },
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
const BOTTOM = 1010; // no pop reaches below here
const STICK_END = 1060; // and nothing at all is changed from here down (the vase starts at about 1080)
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
const FLAKES = [[0.541, -0.173, 0.075], [0.319, 0.421, 0.09], [0.707, -0.34, 0.05]]; // the tan flakes: centre and radius, in radii
const LEVELS = [0.6, 1.8, 4.5]; // the detail is kept at three blurs (px of the photo), for where a ball shows it smaller
const FIELD = [0.23, -0.5, 0.45, 0.3]; // a part of the photo's ball with no hole in it: left, top, right, bottom, in radii
// The speckles, one by one. In the photo most are soft, round blots (the lens was close and the coating is a little clear), and
// at a ball's size, through its own lens, they went softer still. So each is drawn in: a speckle is every pixel joined to a
// clearly dark one (SPECK_CORE) that is still a little dark (SPECK_EDGE), and
// - its darkness is taken to the power NARROW of its share of the darkest near it, which keeps its place but draws its soft
//   skirt in (by the root of NARROW), and is made DEEPEN times deeper, since a narrower blot loses more to the lens;
// - a long smear (over LONG times as long as wide) is cut back at its ends to a rounder blot;
// - CORED of them get a darker middle (CORE_DEPTH darker, CORE_WIDTH of the blot across);
// - TAILED of them get a short tapering tail, straight or bent: a tear or a comma, as a bit of vanilla pod or fruit skin is.
// Which ones is drawn by lot, seeded. Their number and colour stay as they were.
const SPECK_CORE = 0.2, SPECK_EDGE = 0.1, NARROW = 2.8, DEEPEN = 1.2, LONG = 2.2, CORED = 0.4, CORE_DEPTH = 0.3, CORE_WIDTH = 0.4, TAILED = 0.24;
function shapeSpeckles(D, valid, W, H) {
  const N = W * H, lumD = (i) => lum([D[0][i], D[1][i], D[2][i]]);
  // every channel's darkness at i times f
  const scale = (i, f) => { for (const a of D) a[i] = 1 - (1 - a[i]) * f; };
  // 1. drawn in: the darkness over the darkest within 4 px (a running maximum, across then down)
  let M = gauss(Float32Array.from({ length: N }, (_, i) => 1 - lumD(i)), W, H, 0.7);
  const top = Float32Array.from(M), row = new Float32Array(N);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let m = 0;
    for (let k = -4; k <= 4; k++) m = Math.max(m, M[y * W + Math.min(W - 1, Math.max(0, x + k))]);
    row[y * W + x] = m;
  }
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let m = 0;
    for (let k = -4; k <= 4; k++) m = Math.max(m, row[Math.min(H - 1, Math.max(0, y + k)) * W + x]);
    top[y * W + x] = m;
  }
  for (let i = 0; i < N; i++) {
    if (!valid[i] || M[i] <= 0 || top[i] < 0.06) continue; // plain coating and its grain are left alone
    const f = (M[i] / top[i]) ** (NARROW - 1), w = ss(top[i], 0.06, 0.12);
    scale(i, 1 - w + w * f * DEEPEN);
  }
  // 2. one by one
  M = gauss(Float32Array.from({ length: N }, (_, i) => 1 - lumD(i)), W, H, 0.7);
  const seen = new Uint8Array(N), rand = rng(9173);
  let count = 0, cored = 0, tailed = 0, cut = 0;
  for (let i0 = 0; i0 < N; i0++) {
    if (seen[i0] || !valid[i0] || M[i0] < SPECK_CORE) continue;
    const comp = [i0];
    seen[i0] = 1;
    for (let q = 0; q < comp.length; q++) {
      const i = comp[q];
      for (const j of [i - 1, i + 1, i - W, i + W]) {
        if (j < 0 || j >= N || seen[j] || !valid[j] || M[j] < SPECK_EDGE) continue;
        seen[j] = 1;
        comp.push(j);
      }
    }
    const lot = [rand(), rand(), rand(), rand(), rand(), rand()];
    if (comp.length < 4 || comp.length > 2500) continue;
    count++;
    // where it is, how dark, how wide, and how long which way (the spread of its darkness)
    let sw = 0, mx = 0, my = 0, peak = i0;
    for (const i of comp) {
      sw += M[i]; mx += M[i] * (i % W); my += M[i] * ((i / W) | 0);
      if (M[i] > M[peak]) peak = i;
    }
    mx /= sw; my /= sw;
    let sxx = 0, syy = 0, sxy = 0;
    for (const i of comp) {
      const dx = (i % W) - mx, dy = ((i / W) | 0) - my;
      sxx += M[i] * dx * dx; syy += M[i] * dy * dy; sxy += M[i] * dx * dy;
    }
    sxx = sxx / sw + 0.08; syy = syy / sw + 0.08; sxy /= sw;
    const tr = sxx + syy, det = sxx * syy - sxy * sxy, l1 = tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - det)), l2 = Math.max(tr - l1, 0.08);
    const ang = 0.5 * Math.atan2(2 * sxy, sxx - syy), ex = Math.cos(ang), ey = Math.sin(ang), wide = 2 * Math.sqrt(comp.length / Math.PI);
    // a long smear, cut back at its ends
    if (Math.sqrt(l1 / l2) > LONG && comp.length >= 10) {
      const s2 = Math.sqrt(l2);
      for (const i of comp) {
        const t = Math.abs(((i % W) - mx) * ex + (((i / W) | 0) - my) * ey) - 1.3 * s2;
        if (t > 0) scale(i, Math.exp(-(t * t) / (2 * s2 * s2)));
      }
      cut++;
    }
    const px = peak % W, py = (peak / W) | 0, core = D.map((a) => a[peak]);
    // a darker middle
    if (lot[0] < CORED && wide >= 3) {
      const sg = Math.max(0.8, (CORE_WIDTH * wide) / 2.355), r = Math.ceil(3 * sg);
      for (let y = Math.max(0, py - r); y <= Math.min(H - 1, py + r); y++) for (let x = Math.max(0, px - r); x <= Math.min(W - 1, px + r); x++) {
        const k = 1 - CORE_DEPTH * Math.exp(-((x - px) ** 2 + (y - py) ** 2) / (2 * sg * sg));
        for (const a of D) a[y * W + x] *= k;
      }
      cored++;
    }
    // a tail: blots of its own colour along a line that may bend, each smaller and fainter than the last
    if (lot[1] < TAILED && wide >= 3 && wide <= 16) {
      const len = (1 + 0.8 * lot[2]) * wide, bend = (lot[3] - 0.5) * 2.4, depth = Math.min(0.9, M[peak] * 1.1), tail = new Map();
      let x = mx, y = my, th = lot[4] * 2 * Math.PI;
      for (let t = 0; t < len; t += 0.5) {
        const k = 1 - t / len, rad = 0.3 * wide * k ** 0.8 + 0.35, a = depth * (0.25 + 0.75 * k ** 0.6), r = Math.ceil(2.5 * rad);
        for (let yy = Math.max(0, Math.round(y) - r); yy <= Math.min(H - 1, Math.round(y) + r); yy++) for (let xx = Math.max(0, Math.round(x) - r); xx <= Math.min(W - 1, Math.round(x) + r); xx++) {
          const v = a * Math.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (2 * (rad / 1.5) ** 2)), j = yy * W + xx;
          if (v > (tail.get(j) || 0.02)) tail.set(j, v);
        }
        th += (bend / len) * 0.5;
        x += 0.5 * Math.cos(th); y += 0.5 * Math.sin(th);
      }
      const span = Math.max(1e-3, 1 - lum(core));
      for (const [j, v] of tail) D.forEach((a, ch) => { a[j] = Math.min(a[j], 1 - (v * (1 - core[ch])) / span); });
      tailed++;
    }
  }
  for (const a of D) for (let i = 0; i < N; i++) a[i] = Math.min(1.25, Math.max(0.03, a[i]));
  return `${count} speckles, ${cored} given a darker middle, ${tailed} a tail, ${cut} long ones cut back`;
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
  const drizzle = blurS(Float32Array.from(drz), 5);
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
  const specks = shapeSpeckles(D, valid, W, H);
  // a field with no hole in it (in radii from the middle), for the few places no patch covers
  for (let y = Math.floor(cy + FIELD[1] * R); y <= Math.ceil(cy + FIELD[3] * R); y++) for (let x = Math.floor(cx + FIELD[0] * R); x <= Math.ceil(cx + FIELD[2] * R); x++)
    if (!valid[y * W + x]) throw new Error('the clean field of the source photo has a hole in it');
  console.log(`source ball r ${R.toFixed(0)} px: ${Math.round((100 * vn) / inN)}% of it used; grain ${(100 * Math.sqrt(g2 / gn)).toFixed(1)}% rms; ${specks}`);
  return {
    W, H, cx, cy, R,
    levels: LEVELS.map((s) => D.map((a) => mgauss(a, valid, W, H, s))),
    grain: mgauss(grain, valid, W, H, 0.5),
    ok: blurS(valid, 2.5).map((v) => ss(v, 0.8, 0.99)), // 1 well inside what may be used, 0 from 3 px off a hole
    cover: blurS(valid, 0.12 * R), // how much round a point may be used: where a patch may be centred
    rich: blurS(mul(DY.map((v) => Math.min(1, Math.max(0, 1 - v))), valid), 0.1 * R), // how speckled it is round a point
  };
}

// ---- 2. Each flavour's colour, from its pop in the guide. All six guide pops are one photo in one place, so the outline is
// found once, and the marks (drizzle, speckles) are found on all of them together.
async function guideOutline() {
  const { data: alpha, info } = await sharp('public/img/pop-flavour-vanilla-cut.webp').ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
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
// How much more saturated than its guide pop each flavour is: vanilla and caramel (whose guide pops are paler than the
// favourite version's) clearly, the berries not at all.
const SAT = { raspberry: 1, blueberry: 1, lemon: 1.05, strawberry: 1.12, caramel: 1.0, vanilla: 0.8 };
// The guide's blueberry turns violet in its shade (its cut-out lets the page's cherry through there). Below HOLD of its lit side's
// brightness it keeps the colour it has there instead, so its shade, and the far-left pop under the headline, stay blueberry.
// Vanilla's deep shade turns reddish the same way, and is held at the warm grey of its half-shade; held there it is paler than
// the guide's shade, so below 0.7 of the lit side's brightness its saturation grows to SHADE_SAT times (all of it from 0.3).
const HOLD = { blueberry: 0.7, vanilla: 0.4 }, SHADE_SAT = { vanilla: 1.4 };
// The lemon's shade is an orange brown, not the olive its guide pop turns: from half its lit side's brightness down to a quarter
// its colour is shifted by this much (red, green, blue), at the same brightness. Its lit side and mid-tones are untouched.
const SHADE_TINT = { lemon: [1.16, 0.87, 1] };
async function guideColours(outline) {
  const R = outline.R, pad = 4;
  const left = Math.floor(outline.cx - R - pad), top = Math.floor(outline.cy - R - pad), W = Math.ceil(2 * R + 2 * pad), H = W, N = W * H;
  const cx = outline.cx - left, cy = outline.cy - top;
  const flavours = [...new Set(BALLS.map((b) => b.flavour))], lin = {};
  for (const f of flavours) {
    const { data, info } = await sharp(`public/img/pop-flavour-${f}-cut.webp`).flatten({ background: PAGE }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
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
  const h = (x, y, z) => {
    let v =
      0.026 * big(1.5 * x + o[0], 1.5 * y + o[1], 1.5 * z + o[2]) +
      0.004 * mid(4.2 * x + o[3], 4.2 * y + o[4], 4.2 * z + o[5]) +
      squash * ((x * q[0] + y * q[1] + z * q[2]) ** 2 - 1 / 3);
    for (const d of pits) {
      const t = ((x - d.c[0]) ** 2 + (y - d.c[1]) ** 2 + (z - d.c[2]) ** 2) / (2 * d.s * d.s);
      if (t < 12) v -= d.a * (1 - 0.6 * t) * Math.exp(-t);
    }
    return v;
  };
  // the outline: the height along the rim (a ball seen from the front has its outline at z = 0)
  const rim = new Float32Array(NRIM + 1);
  for (let i = 0; i <= NRIM; i++) rim[i] = 1 + h(Math.cos((2 * Math.PI * i) / NRIM), Math.sin((2 * Math.PI * i) / NRIM), 0);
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
// a smooth hollow, to a sleeve round the stick that ends a little way down it, not quite level. Ball and sleeve are solids (the
// stick lies in the picture's plane, and most go in off the ball's centre), joined by a smooth union of their distance fields, so
// the hollow is a rounded fillet, not a corner; the visible surface is found along each pixel's line of sight. All in the file's
// pixels, from the ball's centre. In BALLS a ball's sleeve can be made longer or shorter (sleeve), its hollow tighter (fillet)
// and its drip smaller (drip): the far-left pop's neck is kept short and tight, or it shows as a flat shelf and a sliver beside
// the pop in front of it; the far-right pop's, seen side-on next to the front blueberry, is a longer, plain funnel.
function neckOf(b, S) {
  const st = STICKS.find((t) => t.ball === b.id);
  if (!st) return null;
  const [kc, cc] = axis(st), len = Math.hypot(kc, 1), ax = kc / len, ay = 1 / len;
  const qc = (b.x - cc) * ay - b.y * ax; // the ball's centre, across from the stick's centre line
  const rs = rimR(b, S, ax, ay), te = Math.sqrt(rs * rs - qc * qc); // the ball's radius down the stick; where the stick goes in
  const cw = st.half + 3; // the sleeve's radius: a little more than the stick's
  const k = (0.27 + 0.12 * S.rand()) * b.r * (b.fillet ?? 1), Lc = (0.16 + 0.08 * S.rand()) * b.r * (b.sleeve ?? 1), ph = S.rand() * 2 * Math.PI, dq = S.rand() * 1.4 - 0.7;
  // where the sleeve ends: not quite level, longer where a drop ran a little further, and beaded along its edge
  const bq = [S.rand() * 1.6 - 0.8, S.rand() * 1.6 - 0.8];
  const end = (q) =>
    te + Lc * (1 + 0.1 * Math.sin((2.2 * q) / cw + ph) + 0.28 * (b.drip ?? 1) * Math.exp(-(((q / cw - dq) / 0.4) ** 2))) +
    0.06 * cw * bq.reduce((s, c) => s + Math.exp(-(((q / cw - c) / 0.14) ** 2)), 0);
  // a smooth minimum whose curvature is continuous too (cubic), so the hollow shows no crease where it starts; and how much of
  // it is a's
  const smin = (a, c, k) => {
    const h = Math.max(k - Math.abs(a - c), 0) / k;
    return [Math.min(a, c) - (h * h * h * k) / 6, ss(c - a, -k, k)];
  };
  // The distance field at (dx, dy, z), with the ball's radius R there, and how much of it is the ball's (1) or the sleeve's (0).
  const field = (dx, dy, z, R) => {
    const t = dx * ax + dy * ay, q = dx * ay - dy * ax + qc; // along the stick and across it
    const sleeve = Math.max(-smin(-(Math.hypot(q, z) - cw), -(t - end(q)), 2.5)[0], -t); // its end rounded off a little
    return smin(Math.hypot(dx, dy, z) - R, sleeve, k);
  };
  return {
    yEnd: (te + 1.6 * Lc) * ay + cw + 10, // how far below the ball's centre it reaches
    // only near the stick can the sleeve change anything
    near: (dx, dy) => Math.abs(dx * ay - dy * ax + qc) < cw + k + 4 && dx * ax + dy * ay > 0.5 * te,
    field,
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
// speckles there are squeezed, and came out as long smears), the next nearest patch shows through.
// t folded back and forth into lo..hi (a mirror at each end)
const fold = (t, lo, hi) => {
  const w = hi - lo, m = (((t - lo) % (2 * w)) + 2 * w) % (2 * w);
  return lo + (m > w ? 2 * w - m : m);
};
const NSEED = 44, PATCH_RHO = 0.5, FEATHER = 0.014, PICKS = 7, FACING = 0.6, CRISP = 0.5;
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
  const { W, H, cx, cy, R, levels, grain, ok } = SPK, ns = cs.length, near = [0, 0, 0], dist = [0, 0, 0];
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
//   keeps its brightness but only BLEED of its colour (section 6); on the sticks it keeps its colour.
// A point's light is then one number for the key, and a colour for the rest.
const KEY = norm3(-0.42, -0.6, 0.68), HUB = [880, 560, -380], KEY_DIST = 2400, KEY_R = 950, WRAP = 0.15;
const AMB = 0.16, AMB_F = norm3(-0.15, -0.55, 0.82), AMB_DIR = 0.8, BOUNCE = 0.8, WHITE = 0.8;
const NK = 64, NA = 64, SHADE_R = 0.82, SHADE_BOX = 0.5;
function lightRig(balls) {
  const Lp = HUB.map((v, i) => v + KEY[i] * KEY_DIST), [a1, a2] = frame(KEY);
  const kp = new Float64Array(NK * 3), hl = new Float64Array(NA * 3);
  for (let k = 0; k < NK; k++) {
    const rr = KEY_R * Math.sqrt((k + 0.5) / NK), t = k * GOLDEN;
    for (let i = 0; i < 3; i++) kp[k * 3 + i] = Lp[i] + rr * (Math.cos(t) * a1[i] + Math.sin(t) * a2[i]);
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
  // sticks, whose shade is as it was), or -2 for none.
  const sample = (self, px, py, pz, nx, ny, nz, o, whole = -2) => {
    const box = whole === -1 ? 1 : SHADE_BOX;
    let eK = 0, eF = 0, vis = 0;
    for (let k = 0; k < NK; k++) {
      let wx = kp[k * 3] - px, wy = kp[k * 3 + 1] - py, wz = kp[k * 3 + 2] - pz;
      const il = 1 / Math.sqrt(wx * wx + wy * wy + wz * wz);
      wx *= il; wy *= il; wz *= il;
      // is that point of the softbox in view? (looked for nearer the softbox's middle: SHADE_BOX)
      let sx = Lp[0] + box * (kp[k * 3] - Lp[0]) - px, sy = Lp[1] + box * (kp[k * 3 + 1] - Lp[1]) - py, sz = Lp[2] + box * (kp[k * 3 + 2] - Lp[2]) - pz;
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
      const hx = hl[k * 3], hy = hl[k * 3 + 1], hz = hl[k * 3 + 2];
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

// ---- 6. One ball, as a layer of its own (linear light, premultiplied by its cover), over its box of the canvas.
// The surface is lit a little less lumpy than it is (TILT of its slope; the full slope made every swell a dent), but mirrors
// with all of it (TILT_SPEC), so the reflection sits a little differently on each hand-dipped pop.
const TILT = 0.4, TILT_SPEC = 1;
// A neighbour's light darkens or lifts a pop's shade, but must not dye it: a shade in the neighbour's colour reads as one pop's
// colour bleeding into the next. Only BLEED of the colour of the light that is not the key's is kept.
const BLEED = 0.08;
// Below the lit side's brightness the light is eased by a power of MID (the mid-tones a little lighter, as in the owner's
// favourite earlier version; the lit side and the reflection untouched).
const MID = 0.88;
// The photo's fine grain is strengthened (a ball is drawn at about half the photo's size, which averages much of it away, and
// the guide pops' is about twice the source's as well): by TEX before the lens, so it is part of the picture, and by TEX_FINE
// after it, crisp, as the finest grain of the guide's pops is. MARK and MARK_OWN are the speckles' strength (below).
const TEX = 0.8, TEX_FINE = 1.7, GRAIN_SHADE = 0.8, MARK = 0.95, MARK_OWN = 0.45, BROWN = [-0.2, 0, 0.14];
// The softbox's reflection in the coating, which is satin, not glass: no patch with an edge but one broad lobe, strongest in
// its middle and falling away smoothly (a bell, SHEEN_W by SHEEN_H wide as tangents, turned by BOX_ROT), in a wider, fainter
// glow (GLOW, GLOW_S). It adds SPEC to the coating's light at its brightest, nearly white (SPEC_TINT of it takes the coating's
// colour), and only as far as the softbox is in view from there. On a dark coating the same reflection stands out more, so the
// raspberry's is held back (SHEEN) to stand to its coating as the guide's sheen does. The grain tips the surface a little
// (MICRO) and makes the reflection glitter (SPARK times the grain), gently. Under it a speckle fades out (CLEAR of it at the
// lobe's middle): the reflection lies over it, and a dark speck in a highlight reads as a hole.
const SPEC = 0.17, GLOW = 0.05, SHEEN_W = 0.17, SHEEN_H = 0.22, GLOW_S = 0.6, BOX_ROT = 0.2, SPEC_TINT = 0.3, MICRO = 0.5, SPARK = 3.5;
const SHEEN = { raspberry: 0.5, blueberry: 1.05 }, CLEAR = 0.92, CALM = 0.45;
// The lens: nothing in the photograph is sharper than about LENS px (a blur), and the pops further back are softer (soft).
const LENS = 0.5;
// The coating's end on the stick throws a shadow LIP px long, LIP_SHADE dark where it starts.
const LIP = 5, LIP_SHADE = 0.45;
// Under the headline's end (the wide file only) the far-left pop stands in the shade of a flag: the key is cut off there, and
// the room's light is down to AMB_FLAG of itself, so the pop keeps its roundness and colour, only deep in shade. What is left
// of the softbox's reflection there is cut to FLAG_SHEEN (it sits right behind the headline's last letters).
const AMB_FLAG = 0.44, FLAG_SHEEN = 0.25;
// light over 0.72 rolls off under 0.89 (level 242) instead of clipping: the saturated channels in the reflection, and the pale
// pops, which so never reach white
const shoulder = (v) => (v <= 0.72 ? v : 0.72 + 0.17 * (1 - Math.exp(-(v - 0.72) / 0.17)));
function drawBall(b, n, S, nk, SPK, colour, rig, flagX) {
  const blur = Math.hypot(LENS, b.soft || 0), pad = Math.ceil(3 * blur) + 2;
  const x0 = Math.max(0, Math.floor(b.x - 1.06 * b.r) - pad), x1 = Math.min(CW - 1, Math.ceil(b.x + 1.06 * b.r) + pad);
  const y0 = Math.max(0, Math.floor(b.y - 1.06 * b.r) - pad), y1 = Math.min(CH - 1, Math.ceil(Math.max(b.y + 1.06 * b.r, nk ? b.y + nk.yEnd + 6 : 0)) + pad);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, n2 = w * h;
  // The shape. Away from the stick a pixel's point on the ball is its offset over the outline's radius there; near it, the
  // surface of the ball-and-sleeve solid is found along the line of sight (bisection: the field grows with z), and its facing is
  // the field's gradient. Per pixel: its cover, the point's direction from the ball's centre (U, V, Z), its facing before the
  // ball's lumps (GX, GY, GZ), how much of it is the ball's and not the sleeve's (HB), and how far towards us it is (ZA).
  const [cov, U, V, Z, GX, GY, GZ, HB, ZA, lip] = Array.from({ length: 10 }, () => new Float32Array(n2));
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
      [U[j], V[j], Z[j]] = norm3(dx, dy, lo + 1e-3);
      [GX[j], GY[j], GZ[j]] = g;
      HB[j] = hb; ZA[j] = lo;
    } else {
      cov[j] = Math.min(1, Math.max(0, 0.5 - (Math.hypot(dx, dy) - R)));
      if (cov[j] <= 0) continue;
      let u = dx / R, v = dy / R;
      const rho = Math.hypot(u, v);
      if (rho > 0.999) { u *= 0.999 / rho; v *= 0.999 / rho; }
      const z = Math.sqrt(1 - u * u - v * v);
      U[j] = GX[j] = u; V[j] = GY[j] = v; Z[j] = GZ[j] = z;
      HB[j] = 1; ZA[j] = z * R;
    }
  }
  // The photo's detail there: the coating's colour as a ratio (DR, DG, DB) and its grain (GG), which fades towards the rim,
  // where it is seen too edge-on to show.
  // Seen through a coloured coating a speckle is not black but a deep shade of the coating: the ratio is eased by a power
  // (MARK), more in the coating's own strongest channel and the more colourful the coating is (MARK_OWN), so on raspberry a
  // speckle is crimson. On a pale coating it is the brown of vanilla pod (BROWN: its red eased, its blue deepened, the more the
  // paler the coating), as on the guide's pops; drawn in and deepened (section 1) it had gone grey there.
  const lit = b.gain * colour.lit, tint = colour.at(lit, [0, 0, 0]), tmax = Math.max(...tint), chroma = (tmax - Math.min(...tint)) / tmax;
  const ease = tint.map((v, ch) => MARK * (1 - (MARK_OWN * chroma * v) / tmax) * (1 + (1 - chroma) * BROWN[ch]));
  const [DR, DG, DB, GG] = Array.from({ length: 4 }, () => new Float32Array(n2)), detail = detailOf(SPK, b, n), dt = [0, 0, 0, 0];
  for (let j = 0; j < n2; j++) {
    if (!cov[j]) continue;
    detail(U[j], V[j], Z[j], SPK.R / b.r / Math.sqrt(Math.max(Z[j], 0.03)), dt);
    DR[j] = dt[0] ** ease[0]; DG[j] = dt[1] ** ease[1]; DB[j] = dt[2] ** ease[2]; GG[j] = dt[3] * ss(Z[j], 0.08, 0.45);
  }
  // The light, and the picture.
  const Lb = norm3(rig.Lp[0] - b.x, rig.Lp[1] - b.y, rig.Lp[2] - b.z);
  // the softbox's two sides, as seen from this ball
  const t1 = norm3(Lb[2], 0, -Lb[0]), t2 = cross(Lb, t1), ca = Math.cos(BOX_ROT + S.turn), sa = Math.sin(BOX_ROT + S.turn);
  const b1 = t1.map((v, i) => ca * v + sa * t2[i]), b2 = t1.map((v, i) => ca * t2[i] - sa * v);
  const specCol = tint.map((v) => 1 - SPEC_TINT + (SPEC_TINT * v) / tmax);
  const px = new Float32Array(n2 * 4), fine = new Float32Array(n2), o = new Float64Array(7), sl = [0, 0, 0], col = [0, 0, 0], sheen = SHEEN[b.flavour] ?? 1;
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
    rig.sample(hb < 0.98 ? -1 : n, Px, Py, Pz, nx, ny, nz, o, hb < 0.98 ? n : -2);
    const fl = flagX ? flagX[x] : 1, af = flagX ? AMB_FLAG + (1 - AMB_FLAG) * fl : 1;
    // the room's and the neighbours' light: all of its brightness, BLEED of its colour
    const aY = 0.2126 * o[3] + 0.7152 * o[4] + 0.0722 * o[5], aR = aY + BLEED * (o[3] - aY), aG = aY + BLEED * (o[4] - aY), aB = aY + BLEED * (o[5] - aY);
    const Tr = o[0] * fl + aR * af, Tg = o[0] * fl + aG * af, Tb = o[0] * fl + aB * af, e = 0.2126 * Tr + 0.7152 * Tg + 0.0722 * Tb;
    // the softbox's reflection: how far into its lobe and its glow this point is, and how much of it is to be seen from here
    const gx = j % w > 0 && j % w < w - 1 ? (GG[j + 1] - GG[j - 1]) / 2 : 0, gy = j >= w && j < n2 - w ? (GG[j + w] - GG[j - w]) / 2 : 0;
    let sx = GX[j] - TILT_SPEC * hb * sl[0] - MICRO * gx, sy = GY[j] - TILT_SPEC * hb * sl[1] - MICRO * gy, sz = GZ[j] - TILT_SPEC * hb * sl[2];
    il = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz);
    sx *= il; sy *= il; sz *= il;
    const rx = 2 * sz * sx, ry = 2 * sz * sy, rz = 2 * sz * sz - 1, cs = rx * Lb[0] + ry * Lb[1] + rz * Lb[2];
    let lobe = 0, glow = 0;
    if (cs > 0.2) {
      const a = (rx * b1[0] + ry * b1[1] + rz * b1[2]) / cs, c = (rx * b2[0] + ry * b2[1] + rz * b2[2]) / cs;
      lobe = Math.exp(-((a / SHEEN_W) ** 2 + (c / SHEEN_H) ** 2) / 2);
      glow = Math.exp(-(a * a + c * c) / (2 * GLOW_S * GLOW_S));
    }
    const seen = o[2] * fl * (flagX ? FLAG_SHEEN : 1) * (0.4 + 0.6 * hb) * sheen, veil = lobe * seen;
    fine[j] = (1 + GRAIN_SHADE * (1 - Math.min(1, e))) * (1 - CALM * veil);
    // the coating's colour at that brightness, tinted by the colour of the light, with the photo's detail; a speckle fades out
    // under the reflection
    colour.at(lit * (e < 1 ? e ** MID : e) * S.tone(u, v, z), col);
    const tex = 1 + TEX * GG[j], clear = 1 - CLEAR * Math.min(1, lobe ** 0.6 * o[2] * fl), far = clear < 0.999;
    const dr = far ? DR[j] ** clear : DR[j], dg = far ? DG[j] ** clear : DG[j], db = far ? DB[j] ** clear : DB[j];
    col[0] *= (Tr / e) * dr * tex; col[1] *= (Tg / e) * dg * tex; col[2] *= (Tb / e) * db * tex;
    // what is left of a speckle is matt and mirrors less, so it stays a deeper shade of the coating and never goes grey
    const sp = (SPEC * lobe + GLOW * glow) * seen * Math.min(1, 0.2126 * dr + 0.7152 * dg + 0.0722 * db) * Math.max(0, 1 + SPARK * GG[j]);
    col[0] += sp * specCol[0]; col[1] += sp * specCol[1]; col[2] += sp * specCol[2];
    for (let ch = 0; ch < 3; ch++) px[j * 4 + ch] = shoulder(col[ch]) * cov[j];
    px[j * 4 + 3] += cov[j];
  }
  // the lens
  for (let ch = 0; ch < 4; ch++) {
    const a = gauss(Float32Array.from({ length: n2 }, (_, j) => px[j * 4 + ch]), w, h, blur);
    for (let j = 0; j < n2; j++) px[j * 4 + ch] = a[j];
  }
  // the finest grain goes on after it, crisp (less so the further out of focus the ball is), stronger in the shade, as a
  // camera's is (GRAIN_SHADE more in the deepest; the file formats also smooth the dark parts most), and calmer under the
  // reflection (CALM less at its middle)
  const crisp = TEX_FINE * Math.sqrt(LENS / blur);
  for (let j = 0; j < n2; j++) {
    const k = 1 + crisp * fine[j] * GG[j];
    px[j * 4] *= k; px[j * 4 + 1] *= k; px[j * 4 + 2] *= k;
  }
  return { x0, y0, w, h, px };
}

// ---- 7. The picture.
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
// How much the old cut darkened the far-left pop under the headline's end, column by column of the big file: measured as the old
// cut over the old lit file, and followed with a smooth ramp, lo + (1 - lo) ss(x, a, b). The flag's shade follows it.
async function headlineFlag() {
  const { data, info } = await sharp(`${SRC}/pop-06-hero-vase-cut.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, litFile = await sharp(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`).resize(W, info.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
  const meas = [];
  for (let x = 0; x < 360; x++) {
    const v = [];
    for (let y = 380; y < 820; y++) {
      const i = (y * W + x) * 4;
      if (data[i + 3] < 250 || litFile[i + 3] < 250) continue;
      const b = lum([LUT[litFile[i]], LUT[litFile[i + 1]], LUT[litFile[i + 2]]]);
      if (b > 0.01) v.push(lum([LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]]) / b);
    }
    if (v.length > 20) meas.push([x, Math.min(1, quantile(v, 0.5))]);
  }
  const lo = Math.min(...meas.map((m) => m[1]));
  let best = [Infinity, 0, 0];
  for (let a = 0; a <= 400; a += 5) for (let b = a + 40; b <= 900; b += 5) {
    let e = 0;
    for (const [x, v] of meas) e += (lo + (1 - lo) * ss(x, a, b) - v) ** 2;
    if (e < best[0]) best = [e, a, b];
  }
  console.log(`headline flag over the far-left pop: ${lo.toFixed(2)} at the edge, back to 1 from x ${best[1]} to ${best[2]}`);
  return Float32Array.from({ length: CW }, (_, x) => lo + (1 - lo) * ss(x, best[1], best[2]));
}
// One file: the photo's vase and sticks, the sticks carried up into the balls and shaded by them, and the pops (drawn at the big
// file's size; made smaller for the other) over them.
const STICK_FACE = norm3(-0.3, -0.2, 0.93); // a stick's lit side faces us and a little up and left
async function assemble(file, sc, pops, rig) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = Math.round(STICK_END * sc), Hp = Math.round(BOTTOM * sc), N = W * H;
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
  // is smoothed along the stick, and fades out towards STICK_END, just above the vase, where the photo is as it was.
  const seen = new Uint8Array(N);
  for (const st of STICKS) {
    const t0 = st.top + 40, m = 14, b = ballOf(st.ball), [kc, cc] = axis(st);
    let yEnd = t0;
    while (yEnd > 0 && Math.hypot(kc * yEnd + cc - b.x, yEnd - b.y) > b.r - 30) yEnd--;
    const Ya = Math.round(yEnd * sc), shade = [0, 1, 2].map(() => new Float32Array(H - Ya));
    for (let Y0 = Ya; Y0 < H; Y0++) {
      const y = Y0 / sc, z = b.z + (HUB[2] - b.z) * Math.min(1, Math.max(0, (y - b.y - 0.9 * b.r) / (1080 - b.y - 0.9 * b.r)));
      rig.sample(-1, kc * y + cc, y, z, ...STICK_FACE, o, -1);
      for (let c = 0; c < 3; c++) shade[c][Y0 - Ya] = 1 + (1 - ss(y, 930, STICK_END - 2)) * ((o[0] + o[3 + c]) / (o[1] + o[6]) - 1);
    }
    for (let c = 0; c < 3; c++) shade[c] = gblur(shade[c], 1, H - Ya, 5 * sc);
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
        const a = (1 - f) * pm(x0, 3) + f * pm(x0 + 1, 3);
        if (seen[Y0 * W + Xd] && a <= L[d + 3]) continue;
        seen[Y0 * W + Xd] = 1;
        for (let c = 0; c < 3; c++) L[d + c] = ((1 - f) * pm(x0, c) + f * pm(x0 + 1, c)) * shade[c][Y0 - Ya];
        L[d + 3] = a;
      }
    }
  }

  // the pops over them
  const P = sc === 1 ? pops : shrink(pops, CW, CH, 4, W, Hp), NP = W * Hp;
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
  return sharp(outBuf, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const t00 = Date.now();
const SPK = await sourcePhoto();
const COL = await guideColours(await guideOutline());
const surfaces = Object.fromEntries(BALLS.map((b, n) => [b.id, surface(b, n)]));
await stickHalfWidths();
const necks = Object.fromEntries(BALLS.map((b) => [b.id, neckOf(b, surfaces[b.id])]));
// what each ball throws on its neighbours: its lit colour, as a share of a white card's
for (const b of BALLS) b.bounce = COL[b.flavour].at(b.gain * COL[b.flavour].lit, [0, 0, 0]).map((v) => (v * BOUNCE) / WHITE);
const rig = lightRig(BALLS), flagX = await headlineFlag();
const draw = (b, flag) => drawBall(b, BALLS.indexOf(b), surfaces[b.id], necks[b.id], SPK, COL[b.flavour], rig, flag);
const layers = BALLS.map((b) => {
  const t = Date.now(), l = draw(b, null);
  console.log(`${b.id} ${b.flavour}: ${((Date.now() - t) / 1000).toFixed(1)} s`);
  return l;
});
// the far-left pop a second time, under the flag, for the wide file
const flagged = layers.map((l, n) => (BALLS[n].id === 'E' ? draw(BALLS[n], flagX) : l));
const cut = await assemble(`${SRC}/pop-06-hero-vase-cut.webp`, 1, stack(flagged), rig);
const lit = await assemble(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, stack(layers), rig);
console.log(`drawn in ${((Date.now() - t00) / 1000).toFixed(0)} s`);

if (PREVIEW) {
  const { mkdir } = await import('node:fs/promises');
  await mkdir(PREVIEW, { recursive: true });
  await sharp(cut).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/cut.png`);
  await sharp(lit).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/lit.png`);
  console.log(`previews in ${PREVIEW}`);
} else {
  // a little above the site's usual quality (80 and 60): at those the coating's fine grain was smoothed away
  const webp = { quality: 86, alphaQuality: 100, effort: 6, smartSubsample: true, preset: 'photo' };
  const avif = { quality: 66, effort: 9, chromaSubsampling: '4:4:4' };
  // the sizes components/Home.tsx declares, all encoded side by side (the AVIFs are slow)
  const jobs = [];
  const save = (png, size, name) => {
    for (const [ext, opts] of [['webp', webp], ['avif', avif]])
      jobs.push((size ? sharp(png).resize(size[0], size[1], { fit: 'fill' }) : sharp(png))[ext](opts).toFile(`${OUT}/${name}.${ext}`).then((i) => `${name}.${ext}  ${i.width}x${i.height}  ${Math.round(i.size / 1024)} KB`));
  };
  save(cut, null, 'pop-11-hero-smooth');
  save(cut, [1200, 1588], 'pop-11-hero-smooth-1200');
  save(cut, [880, 1164], 'pop-11-hero-smooth-880');
  save(lit, null, 'pop-11-hero-smooth-lit-1200');
  save(lit, [800, 1058], 'pop-11-hero-smooth-lit-800');
  for (const line of await Promise.all(jobs)) console.log(line);

  // The link preview's bouquet (app/[locale]/og-image.jpg): the wide-screen cut at 600 wide, 36 px down a 600x630 page-coloured
  // panel, cut off at the foot.
  const og = await sharp(cut).flatten({ background: PAGE }).resize({ width: 600 }).extract({ left: 0, top: 0, width: 600, height: 594 }).toBuffer();
  await sharp({ create: { width: 600, height: 630, channels: 3, background: PAGE } })
    .composite([{ input: og, left: 0, top: 36 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile('assets/og/hero-bouquet.jpg');
  console.log('assets/og/hero-bouquet.jpg  600x630');
}
