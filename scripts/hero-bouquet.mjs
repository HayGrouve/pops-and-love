// Makes the hero bouquet (public/img/pop-11-hero-smooth*, assets/og/hero-bouquet.jpg): the vase and sticks of prototype 07's
// chocolate bouquet (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin), holding eight pops with the smooth,
// speckled coating of the flavour guide in place of the photo's rough, swirled ones.
//
//   node scripts/hero-bouquet.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-bouquet.mjs --preview <dir>  only flattened PNG previews of both crops, nothing else (a quick look)
//
// Each pop is drawn new, as a ball: nothing of the old coating is kept, so neighbouring pops meet in a clean edge. A perfect,
// evenly lit sphere reads as an illustration, though, so each is drawn as the photographed object it stands for:
// - Its colour is its flavour's pop in the guide (public/img/pop-flavour-*-cut.webp), fitted over the coating (the chocolate
//   drizzle and speckles left out) as a smooth function of the surface's direction, so it fits a ball of any size. It is lit
//   from the upper left, where the bouquet photo's light is (the guide's light, on its right, mirrored and turned), with each
//   pop's mid-tones kept as light and as colourful as in the owner's favourite earlier version, and the side away from the
//   light falling into a warm, less saturated shade.
// - It is not quite round. A seeded height field over each ball (slow swells, a squash, a few soft dents and pinholes, a fine
//   ripple) bends its outline and tilts its surface, and the guide's lighting is looked up at the tilted surface, so the lumps
//   are lit as the guide's light would light them.
// - Its coating is satin: the key light shows in it as one broad, feathered sheen above and left of its middle, broken up a
//   little by the coating's grain; every edge darkens as the coating turns away (Fresnel), and a very faint light behind
//   catches the upper right edges.
// - Its texture is real: the fine grain of the coating in the guide's source photo (design/assets/img/pop-flavour-source-crop.jpg,
//   sharper than the guide's own files), laid over each ball in overlapping windows from random places, so nothing repeats; and
//   speckles cut out of the same photo, each only the speckle itself (no cloud of faint dots round it), scattered afresh over
//   each ball at twice the photo's density and in several sizes, coloured as vanilla bean, with fruit flecks on the berry
//   flavours. The back row's surface is very slightly out of focus; its outline is not.
// - Each casts a soft shadow on whatever is behind it, down and right, darkest close to its edge. Where its stick goes in, the
//   coating curves in to a sleeve round the stick, in one smooth piece with the ball, and ends a little way down it in an
//   uneven, beaded edge, as on the guide's pops.
// The sticks are the photograph's, below the old coating; above that each is carried on, straight, up into its ball. The vase and
// everything from BOTTOM down are untouched. Which ball gets which flavour, and where each sits, is BALLS below. Everything
// random is seeded, so a re-run makes the same picture.
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const PREVIEW = arg('--preview');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// The bouquet, back to front: centre and radius in the pixels of the 1760x2328 file, a brightness (the pops at the back are a
// little darker), its lift (where in its guide pop's lighting its middle is looked up, from the shaded side, negative, to the lit
// one, see section 4; set so that each pop's mid-tones are as light and as colourful as in the owner's favourite earlier version:
// the back pops show mostly their tops, which face the key, so they are lifted less), and for the back row how far its surface
// is out of focus (a blur of its flecks and grain, in px; never of its outline, which stays crisp against its neighbours). A,
// the top; B, back left; D, back right; C, the middle; E, far left (the headline's end lies over it on wide screens, and the cut
// darkens it there as the chocolate one did); H, far right; G and F, the two big pops in front.
const BALLS = [
  { id: 'A', flavour: 'vanilla', x: 880, y: 300, r: 230, k: 0.9, lift: -0.55, focus: 1.2 },
  { id: 'B', flavour: 'caramel', x: 505, y: 425, r: 220, k: 0.85, lift: -0.5, focus: 1.2 },
  { id: 'D', flavour: 'strawberry', x: 1340, y: 405, r: 225, k: 0.88, lift: 0.12, focus: 1.2 },
  { id: 'C', flavour: 'lemon', x: 950, y: 470, r: 225, k: 0.82, lift: -0.24, focus: 0.7 },
  { id: 'E', flavour: 'blueberry', x: 262, y: 605, r: 250, k: 0.97, lift: 0.25 },
  { id: 'H', flavour: 'raspberry', x: 1478, y: 628, r: 225, k: 0.95, lift: 0.8 },
  { id: 'G', flavour: 'blueberry', x: 1105, y: 672, r: 258, k: 1, lift: 0.62 },
  { id: 'F', flavour: 'raspberry', x: 585, y: 628, r: 282, k: 1, lift: 0.62 },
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
const BOTTOM = 1010; // nothing is changed from here down (the vase starts at about 1080)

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
// bilinear lookup in a float image (edges clamped)
function bil(a, W, H, x, y) {
  x = Math.min(W - 1.001, Math.max(0, x));
  y = Math.min(H - 1.001, Math.max(0, y));
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy, i = iy * W + ix;
  return (1 - ty) * ((1 - tx) * a[i] + tx * a[i + 1]) + ty * ((1 - tx) * a[i + W] + tx * a[i + W + 1]);
}
// A texture over a square of side n, made of overlapping windows of an exemplar (ex: W, H, a) taken from it at random places and
// turned over left to right at random, so nothing repeats. The windows sit on a jittered grid and are blended so that the blend
// keeps the exemplar's contrast: each window's departure from 1 is weighted by a smooth bump, and the sum divided by the root of
// the sum of the squared weights. sc is texture pixels per exemplar pixel, P the grid's step.
function quilt(ex, n, sc, P, seed) {
  const rand = rng(seed), win = Math.ceil((2 * P) / sc), out = new Float32Array(n * n), wsq = new Float32Array(n * n).fill(1e-6);
  for (let gy = -P; gy < n; gy += P) for (let gx = -P; gx < n; gx += P) {
    const ox = rand() * Math.max(0, ex.W - win - 1), oy = rand() * Math.max(0, ex.H - win - 1);
    const jx = gx + (rand() - 0.5) * 0.5 * P, jy = gy + (rand() - 0.5) * 0.5 * P, flip = rand() < 0.5;
    for (let y = Math.max(0, Math.floor(jy)); y < Math.min(n, jy + 2 * P); y++) for (let x = Math.max(0, Math.floor(jx)); x < Math.min(n, jx + 2 * P); x++) {
      const w = Math.sin((Math.PI * (x - jx)) / (2 * P)) ** 2 * Math.sin((Math.PI * (y - jy)) / (2 * P)) ** 2;
      const sx = ox + (flip ? 2 * P - (x - jx) : x - jx) / sc, sy = oy + (y - jy) / sc;
      out[y * n + x] += w * (bil(ex.a, ex.W, ex.H, sx, sy) - 1);
      wsq[y * n + x] += w * w;
    }
  }
  return out.map((v, i) => 1 + v / Math.sqrt(wsq[i]));
}

// ---- 1. The guide's source photo (the white pop on the cup rim): its speckles, and the fine grain of its real coating.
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
  // Stamps: every clear speckle wholly in the good part, as how much of each pixel it covers. Only the speckle itself is kept
  // (the pixels joined to its dark core, edged by a pixel's blur), not the photo's faint mottle round it, which on a coloured
  // coating showed as a dirty cloud of dots. Its colour is not kept either: each is given one when it is placed.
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
    const w = x1 - x0 + 1, h = y1 - y0 + 1, raw = new Float32Array(w * h);
    for (const i of comp) raw[(((i / W) | 0) - y0) * w + (i % W) - x0] = Math.min(1, Math.max(0, (dl(i) - 0.06) / 0.75));
    // smoothed (a binomial blur, twice) and thresholded, so a ragged cluster becomes one solid fleck with a soft edge, and a
    // stray faint pixel near it goes
    let sm = raw, sm1 = raw;
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        let v = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += sm[(y + dy) * w + x + dx] * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
        o[y * w + x] = v / 16;
      }
      sm = o;
      if (!pass) sm1 = o;
    }
    // its own shading kept inside that: darker at the core, lighter towards the edge, as a real fleck is
    stamps.push({ w, h, a: sm.map((v, i) => ss(v, 0.1, 0.42) * (0.45 + 0.5 * Math.min(1, 1.5 * sm1[i]))) });
  }
  // The coating's own fine grain and mottle, as brightness over the clean coating around it (1 is plain coating), from the evenly
  // lit part of the ball right of the drizzle and above the neck, where the photo's noise is lowest. Every mark darker than the
  // coating by more than 8% is taken out with a margin and filled with the plain coating round it, so only the grain is left.
  const blurS = (a, s) => gblur(a, W, H, s);
  const marks = blurS(Float32Array.from({ length: N }, (_, i) => (dl(i) >= 0.08 ? 1 : 0)), 1.5);
  const ok = Float32Array.from(good, (g, i) => (g && marks[i] < 0.02 ? 1 : 0)), okB = blurS(ok, 3);
  const Yr = Float32Array.from({ length: N }, (_, i) => lum([rr[0][i], rr[1][i], rr[2][i]])), fill = blurS(mul(Yr, ok), 3);
  const gx0 = Math.round(cx + 0.12 * R), gy0 = Math.round(cy - 0.54 * R), gW = Math.round(0.56 * R), gH = Math.round(0.58 * R);
  const grain = new Float32Array(gW * gH);
  for (let y = 0; y < gH; y++) for (let x = 0; x < gW; x++) {
    const i = (y + gy0) * W + x + gx0;
    grain[y * gW + x] = Math.min(1.1, Math.max(0.9, ok[i] ? Yr[i] : okB[i] > 0.05 ? fill[i] / okB[i] : 1));
  }
  console.log(`speckles: ${stamps.length} cut out of the source ball (r ${R.toFixed(0)} px), ${(stamps.length / area).toFixed(1)} per R^2 of surface`);
  return { R, density: stamps.length / area, stamps, grain: { W: gW, H: gH, a: grain } };
}

// The flecks' own colours (linear, as lit by the guide's key light at its brightest): the vanilla bean of the guide's pops, from
// dark to a lighter brown, on every flavour; and on the berry flavours a few fruit flecks and stains as well, as the guide's
// raspberry and blueberry pops show (red-pink on raspberry and strawberry, deep violet on blueberry): how many, and their colour.
const BEAN = [[0.075, 0.036, 0.02], [0.2, 0.105, 0.05]];
const FLECK_MAX = [0.5, 0.36, 0.3], FLECK_DARK = [0.3, 0.24, 0.22];
const FRUIT = {
  raspberry: { n: 45, col: [0.42, 0.006, 0.045] },
  strawberry: { n: 45, col: [0.62, 0.06, 0.1] },
  blueberry: { n: 40, col: [0.09, 0.03, 0.2] },
};
// A ball's flecks: stamps scattered evenly over its front half, each turned and flipped at random, a little larger or smaller,
// and squeezed where the surface turns away. Twice as many as the source has clear ones, which is about as many as the guide's
// pops show. The layer over the box (x0, y0, w, h): how much of each pixel is fleck (a), its colour, and how much of it is fruit
// rather than bean (its colour then taken as it is); focus blurs it (in px), for the back row.
function speckles(SPK, b, n, sc, x0, y0, w, h, focus) {
  const a0 = new Float32Array(w * h), col = [0, 1, 2, 3].map(() => new Float32Array(w * h));
  const r = b.r * sc, cx = b.x * sc, cy = b.y * sc;
  const scatter = (rand, count, size, colour, strength, fruit) => {
    for (let k = 0; k < count; k++) {
      const nz = rand(), az = rand() * 2 * Math.PI, st = SPK.stamps[Math.floor(rand() * SPK.stamps.length)];
      const turn = Math.floor(rand() * 4), flip = rand() < 0.5, s = (r / SPK.R) * size(rand), fc = colour(rand), op = strength(rand);
      if (nz < 0.08) continue; // too side-on to see
      const rho = Math.sqrt(1 - nz * nz), u = rho * Math.cos(az), v = rho * Math.sin(az);
      const px = cx + u * r, py = cy + v * r;
      const ex = rho > 1e-3 ? u / rho : 1, ey = rho > 1e-3 ? v / rho : 0; // the way the surface turns away
      const ext = (Math.max(st.w, st.h) / 2 + 1) * s;
      for (let y = Math.floor(py - ext); y <= Math.ceil(py + ext); y++) for (let x = Math.floor(px - ext); x <= Math.ceil(px + ext); x++) {
        const lx = x - x0, ly = y - y0;
        if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
        const dx = x + 0.5 - px, dy = y + 0.5 - py;
        const a = (dx * ex + dy * ey) / nz, t = -dx * ey + dy * ex; // across the turn (unsqueezed), and along it
        let sx = (a * ex - t * ey) / s, sy = (a * ey + t * ex) / s;
        for (let q = 0; q < turn; q++) [sx, sy] = [-sy, sx];
        if (flip) sx = -sx;
        const fx = sx + st.w / 2 - 0.5, fy = sy + st.h / 2 - 0.5;
        if (fx < 0 || fy < 0 || fx > st.w - 1 || fy > st.h - 1) continue;
        const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
        const at = (X, Y) => st.a[Math.min(st.h - 1, Y) * st.w + Math.min(st.w - 1, X)];
        const an = op * ((1 - ty) * ((1 - tx) * at(ix, iy) + tx * at(ix + 1, iy)) + ty * ((1 - tx) * at(ix, iy + 1) + tx * at(ix + 1, iy + 1)));
        if (an <= 0.002) continue;
        // over what is there already
        const j = ly * w + lx, ao = a0[j], au = ao + an * (1 - ao);
        for (let c = 0; c < 4; c++) col[c][j] = (col[c][j] * ao * (1 - an) + (c < 3 ? fc[c] : fruit) * an) / au;
        a0[j] = au;
      }
    }
  };
  const vary = (lo, hi) => (rand) => lo * (hi / lo) ** rand(); // a size, spread evenly in its logarithm
  scatter(rng(1000 + n * 7919), Math.round(2.2 * SPK.density * 2 * Math.PI), vary(0.4, 1.15), (rand) => {
    const t = rand();
    return BEAN[0].map((c, i) => c + (BEAN[1][i] - c) * t);
  }, () => 1, 0);
  const fr = FRUIT[b.flavour];
  if (fr) scatter(rng(5000 + n * 7919), fr.n, vary(0.9, 2.4), () => fr.col, (rand) => 0.45 + 0.4 * rand(), 1);
  if (!focus) return { a: a0, col };
  // out of focus: blur the cover, and the colour weighted by it
  const ab = gblur(a0, w, h, focus);
  return { a: ab, col: col.map((c) => gblur(c.map((v, j) => v * a0[j]), w, h, focus).map((v, j) => (ab[j] > 1e-4 ? v / ab[j] : 0))) };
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
async function guideShade(id, { cx, cy, R }) {
  const { data, info } = await sharp(`public/img/pop-flavour-${id}-cut.webp`).flatten({ background: PAGE }).raw().toBuffer({ resolveWithObject: true });
  const px = [];
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const u = (x + 0.5 - cx) / R, v = (y + 0.5 - cy) / R;
    if (Math.hypot(u, v) > 0.97 || (v > 0.7 && Math.abs(u) < 0.4)) continue;
    const i = (y * info.width + x) * 3;
    px.push({ c: [LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]], f: phi(u, v), w: 1 });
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
  console.log(`${id}: lighting fitted over ${Math.round((100 * px.filter((p) => p.w).length) / px.length)}% of the guide pop's coating`);
  return (u, v) => {
    const f = phi(u, v);
    return coef.map((k) => Math.max(0, k.reduce((t, c, j) => t + c * f[j], 0)));
  };
}

// ---- 3. Each ball's surface. A dipped pop is never a true sphere: the cake ball is rolled by hand and the coating runs and
// settles before it sets, so it has a slow swell here and there, a slight squash, a soft dent or two where it was pressed, the
// odd pinhole where a bubble burst, and a fine ripple like orange peel (the coating that ran down to the stick is the neck's,
// below). That is a height over the unit sphere, in radii, seeded per ball, and it does three things. Its rim is the ball's
// outline, so no outline is a perfect circle. Its slope tilts the surface the guide's lighting is looked up by, so the swells
// and dents are lit as the guide's light lights a ball. And it breaks up the reflection of the light, as on a real coating.
const norm3 = (x, y, z) => {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
};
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
  const big = perlin(seed + 1), mid = perlin(seed + 2), fine = perlin(seed + 3), mot = perlin(seed + 4), o = Array.from({ length: 9 }, () => rand() * 50);
  // a slight squash along a random axis, not quite in the picture's plane
  const qa = rand() * Math.PI, q = norm3(Math.cos(qa), Math.sin(qa), rand() - 0.5), squash = 0.012 + 0.014 * rand();
  // two to four soft dents, each with a faint raised lip, on the side facing us; and up to three pinholes, where a bubble burst
  const pits = [];
  const on = (zmin) => {
    for (;;) {
      const v = norm3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (v[2] > zmin) return v;
    }
  };
  for (let k = 2 + Math.floor(rand() * 3); k > 0; k--) pits.push({ c: on(0.3), s: 0.07 + 0.09 * rand(), a: 0.005 + 0.007 * rand(), fine: false });
  for (let k = Math.floor(rand() * 4); k > 0; k--) pits.push({ c: on(0.35), s: 0.005 + 0.004 * rand(), a: 0.0025, fine: true });
  const h = (x, y, z, detail) => {
    let v =
      0.026 * big(1.5 * x + o[0], 1.5 * y + o[1], 1.5 * z + o[2]) +
      0.004 * mid(4.2 * x + o[3], 4.2 * y + o[4], 4.2 * z + o[5]) +
      squash * ((x * q[0] + y * q[1] + z * q[2]) ** 2 - 1 / 3);
    for (const d of pits) {
      if (d.fine && !detail) continue;
      const t = ((x - d.c[0]) ** 2 + (y - d.c[1]) ** 2 + (z - d.c[2]) ** 2) / (2 * d.s * d.s);
      if (t < 12) v -= d.a * (1 - 0.6 * t) * Math.exp(-t);
    }
    if (detail) v += 0.00035 * ss(z, 0.15, 0.45) * fine(24 * x + o[6], 24 * y + o[7], 24 * z + o[8]); // (not where it would bunch up, edge on)
    return v;
  };
  // the outline: the height along the rim (a ball seen from the front has its outline at z = 0)
  const rim = new Float32Array(NRIM + 1);
  for (let i = 0; i <= NRIM; i++) rim[i] = 1 + h(Math.cos((2 * Math.PI * i) / NRIM), Math.sin((2 * Math.PI * i) / NRIM), 0, false);
  // the surface's normal at the point p of the unit sphere: p tilted against the slope of the height (its gradient, less its
  // part along p)
  const E = 0.0015;
  const normal = (x, y, z) => {
    const h0 = h(x, y, z, true);
    const gx = (h(x + E, y, z, true) - h0) / E, gy = (h(x, y + E, z, true) - h0) / E, gz = (h(x, y, z + E, true) - h0) / E;
    const gp = gx * x + gy * y + gz * z;
    return norm3(x - (gx - gp * x), y - (gy - gp * y), z - (gz - gp * z));
  };
  // a faint, slow mottle in the coating's colour, as the guide's photographs have: about 1.5% either way (the fine grain is the
  // real coating's, laid on in render)
  const tone = (x, y, z) =>
    1 + 0.06 * mot(5 * x + o[2], 5 * y + o[5], 5 * z + o[8]) + 0.04 * mot(13 * x + o[1], 13 * y + o[4], 13 * z + o[7]);
  return { rim, normal, tone, rand };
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
// pixels, from the ball's centre.
function neckOf(b, S) {
  const st = STICKS.find((t) => t.ball === b.id);
  if (!st) return null;
  const [kc, cc] = axis(st), len = Math.hypot(kc, 1), ax = kc / len, ay = 1 / len;
  const qc = (b.x - cc) * ay - b.y * ax; // the ball's centre, across from the stick's centre line
  const rs = rimR(b, S, ax, ay), te = Math.sqrt(rs * rs - qc * qc); // the ball's radius down the stick; where the stick goes in
  const cw = st.half + 3; // the sleeve's radius: a little more than the stick's
  const k = (0.27 + 0.12 * S.rand()) * b.r, Lc = (0.24 + 0.1 * S.rand()) * b.r, ph = S.rand() * 2 * Math.PI, dq = S.rand() * 1.4 - 0.7;
  // where the sleeve ends: not quite level, longer where a drop ran a little further, and beaded along its edge
  const bq = [S.rand() * 1.6 - 0.8, S.rand() * 1.6 - 0.8];
  const end = (q) =>
    te + Lc * (1 + 0.06 * Math.sin((2.2 * q) / cw + ph) + 0.16 * Math.exp(-(((q / cw - dq) / 0.4) ** 2))) +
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
    yEnd: (te + 1.25 * Lc) * ay + cw + 4, // how far below the ball's centre it reaches
    // only near the stick can the sleeve change anything
    near: (dx, dy) => Math.abs(dx * ay - dy * ax + qc) < cw + k + 4 && dx * ax + dy * ay > 0.5 * te,
    field,
    // the light reaching it, by how much of it is the ball's (h): less in the hollow, and on the sleeve close under the ball
    occlusion: (dx, dy, h) => (1 - h * (1 - h)) * (h + (1 - h) * (0.8 + 0.2 * ss(dx * ax + dy * ay - te, 0, 0.8 * Lc))),
  };
}

// ---- 4. The light. The bouquet photograph is lit from the upper left and a little in front (its vase's rim and the sticks are
// brightest on that side), while the guide's pops are lit from their right, at the height of their middle (the fitted shading is
// brightest where the surface faces about (0.65, 0)). So the guide's lighting is looked up mirrored and turned by TURN, which
// puts its key light at the upper left, as KEY. Its far side falls away to near black, which made the balls darker than the
// owner's favourite earlier version, and its lit side washes the colour out; so the look-up is squeezed to the middle of that
// range (FILL of it, round each ball's lift in BALLS, the point its middle looks up), where each flavour is most colourful, and
// the depth comes from FORM instead: the key wrapped round the ball, so the side away from it darkens, and in deeper shade turns
// a little less saturated and a little warmer, as shade on a coloured coating does.
const TURN = (42 * Math.PI) / 180, CT = Math.cos(TURN), ST = Math.sin(TURN);
const KEY = norm3(-0.65 * CT, -0.65 * ST, 0.76);
const FILL = 0.5, LIFT_V = -0.11;
const FORM = 0.38; // how much darker the side away from the key is
const WARM = [1.05, 1, 0.92]; // the grey that shade drifts towards, a warm one
// The sheen and the grain take a little of each colour's saturation, so every flavour starts a touch (SAT) more saturated than
// its fit, and its mid-tones keep the chroma of the favoured version.
const SAT = 1.08;
// The coating is satin: the key, a large softbox about 4000 px off (so each ball sees it from a slightly different angle), shows in
// it as one broad, feathered sheen above and left of the middle, about 40% of the ball across and about 11% brighter at its peak
// (the guide's pops show hardly any; the How to order photo's, glossier, a broad soft one). The real coating's grain breaks it up
// a little. A coating reflects more as it turns away (Fresnel), which darkens every edge, and a very faint light behind, upper
// right, catches the edges turned that way.
const LIGHT = [880 + 4000 * KEY[0], 470 + 4000 * KEY[1], 4000 * KEY[2]];
const BACK = norm3(0.78, -0.42, -0.46);
const SPEC = [1, 0.97, 0.94]; // the light's colour
const F0 = 0.04; // the coating's reflectance, face on (as for any glossy food coating)
// A ball's coating, lit: from the surface normal n, the coating's grain g (1 is plain), its flecks (a, how much of the pixel,
// their colour, and how much of them is fruit: fc), its mottle, and how strongly it shows the gloss (gloss, 1 on the ball); linear RGB.
function coating(b, shade) {
  const K = norm3(LIGHT[0] - b.x, LIGHT[1] - b.y, LIGHT[2]), ref = lum(shade(0.65, 0)), out = [0, 0, 0];
  const LU = b.lift;
  return (nx, ny, nz, g, a, fc, tone, gloss) => {
    nz = Math.max(nz, 1e-3);
    // the guide's colour and lighting there (trusted to about 0.96 of the way to edge-on, so the last part is eased in)
    let gu = -(nx * CT + ny * ST), gv = -nx * ST + ny * CT;
    gu = LU + FILL * (gu - LU);
    gv = LIFT_V + FILL * (gv - LIFT_V);
    const rn = Math.hypot(gu, gv), kk = rn > 0.88 ? (0.88 + 0.085 * (1 - Math.exp(-(rn - 0.88) / 0.085))) / rn : 1;
    const c = shade(gu * kk, gv * kk), Y = lum(c);
    const wrap = Math.max(0, (nx * K[0] + ny * K[1] + nz * K[2] + 0.4) / 1.4), form = 1 - FORM * (1 - wrap ** 0.9), sh = 1 - form;
    const F = F0 + (1 - F0) * (1 - nz) ** 5, kd = (1 - F) / (1 - F0); // Schlick's Fresnel term, and what it leaves of the colour
    const grain = 1 + Math.max(-0.035, Math.min(0.035, 1.6 * (g - 1))), f = form * kd * tone * grain;
    const cmax = Math.max(...c), dark = (0.7 * (cmax - Math.min(...c))) / Math.max(cmax, 1e-5); // the more colourful, the more
    for (let ch = 0; ch < 3; ch++) {
      const cs = Math.max(0, Y + (c[ch] - Y) * SAT);
      const v = cs + (Y * WARM[ch] - cs) * 0.5 * ss(sh, 0.1, 0.38); // deeper shade: less saturated, warmer
      // the flecks, in the same light: their own brown, never lighter in any channel than a darkened coating (so it stays brown
      // on a dark or saturated colour, not khaki), and on a colourful coating partly the coating's own, darkened warm
      const own = Math.min(fc[ch] * (Y / ref), v * FLECK_MAX[ch]), bean = own + (v * FLECK_DARK[ch] - own) * dark;
      out[ch] = (v * (1 - a) + (bean + (fc[ch] * (Y / ref) - bean) * fc[3]) * a) * f;
    }
    const rx = 2 * nz * nx, ry = 2 * nz * ny, rz = 2 * nz * nz - 1; // the direction the view reflects to
    const ang = Math.acos(Math.max(-1, Math.min(1, rx * K[0] + ry * K[1] + rz * K[2])));
    // the sheen: a satin coating scatters part of it back through its colour, so it is half the light's colour, half the
    // coating's own (a white one alone washes a saturated colour out)
    const sheen = 0.27 * Math.exp(-(ang * ang) / (2 * 0.6 * 0.6)) * Math.max(0.55, Math.min(1.45, 1 + 7 * (g - 1))) * gloss, Yo = lum(out);
    const kick = 0.05 * F * ss(rx * BACK[0] + ry * BACK[1] + rz * BACK[2], 0.6, 0.95) * gloss;
    for (let ch = 0; ch < 3; ch++) out[ch] += sheen * (0.3 * Yo * SPEC[ch] + 0.7 * out[ch]) + kick * SPEC[ch];
    return out;
  };
}
// light over 0.8 rolls off under 1 instead of clipping (the pale flavours' sheen)
const shoulder = (v) => (v <= 0.8 ? v : 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)));

// ---- 5. The picture.
async function render(file, sc, headlineShade, SPK, shades, surfaces, necks) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = Math.min(info.height, Math.round(BOTTOM * sc)), N = W * H;
  const L = new Float32Array(N * 4); // linear, premultiplied; starts empty (transparent)
  const G = new Float32Array(N); // how much of each pixel is a drawn pop (for the grain, last)
  const ballOf = (id) => BALLS.find((b) => b.id === id);

  // Sticks. Below where each came out of the old coating (and 40 px more, past its dark collar), as photographed; above, that
  // row carried on up the stick's line, a fraction of a pixel at a time, to 30 px inside its ball.
  for (const st of STICKS) {
    const t0 = st.top + 40, m = 14, b = ballOf(st.ball), [kc, cc] = axis(st);
    let yEnd = t0;
    while (yEnd > 0 && Math.hypot(kc * yEnd + cc - b.x, yEnd - b.y) > b.r - 30) yEnd--;
    for (let Y0 = Math.round(yEnd * sc); Y0 < H; Y0++) {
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
        if (a <= L[d + 3]) continue;
        for (let c = 0; c < 3; c++) L[d + c] = (1 - f) * pm(x0, c) + f * pm(x0 + 1, c);
        L[d + 3] = a;
      }
    }
  }

  // The cut darkens the far-left pop under the headline's end. How much, column by column, is measured as the old cut over the
  // old lit file, and followed with a smooth ramp: lo + (1 - lo) ss(x, a, b).
  let shadeX = null;
  if (headlineShade) {
    const litFile = await sharp(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`).resize(W, info.height, { fit: 'fill' }).ensureAlpha().raw().toBuffer();
    const meas = [];
    for (let x = 0; x < Math.round(360 * sc); x++) {
      const v = [];
      for (let y = Math.round(380 * sc); y < Math.round(820 * sc); y++) {
        const i = (y * W + x) * 4;
        if (data[i + 3] < 250 || litFile[i + 3] < 250) continue;
        const b = lum([LUT[litFile[i]], LUT[litFile[i + 1]], LUT[litFile[i + 2]]]);
        if (b > 0.01) v.push(lum([LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]]) / b);
      }
      if (v.length > 20) meas.push([x / sc, Math.min(1, quantile(v, 0.5))]);
    }
    const lo = Math.min(...meas.map((m) => m[1]));
    let best = [Infinity, 0, 0];
    for (let a = 0; a <= 400; a += 5) for (let b = a + 40; b <= 900; b += 5) {
      let e = 0;
      for (const [x, v] of meas) e += (lo + (1 - lo) * ss(x, a, b) - v) ** 2;
      if (e < best[0]) best = [e, a, b];
    }
    shadeX = Float32Array.from({ length: W }, (_, x) => lo + (1 - lo) * ss(x / sc, best[1], best[2]));
    console.log(`headline shade over the far-left pop: ${lo.toFixed(2)} at the edge, back to 1 from x ${best[1]} to ${best[2]}`);
  }

  BALLS.forEach((b, n) => {
    const shade = shades[b.flavour], S = surfaces[b.id], nk = necks[b.id], coat = coating(b, shade), focus = (b.focus || 0) * sc;
    const dim = (x) => (shadeX && b.id === 'E' ? shadeX[x] : 1);
    const cx = b.x * sc, cy = b.y * sc, r = b.r * sc, soft = 0.14 * r;
    const yBot = nk ? Math.max(cy + r + 3 * soft, (b.y + nk.yEnd + 6) * sc) : cy + r + 3 * soft;
    const x0 = Math.max(0, Math.floor(cx - 1.08 * r - 3 * soft)), x1 = Math.min(W - 1, Math.ceil(cx + 1.08 * r + 3 * soft));
    const y0 = Math.max(0, Math.floor(cy - 1.08 * r - 3 * soft)), y1 = Math.min(H - 1, Math.ceil(yBot));

    // Its shadow on whatever is behind it: a broad soft one, a little right and down (away from the light), and a tight, darker
    // one hugging its outline, where little light gets in between.
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) / sc - b.x, dy = (y + 0.5) / sc - b.y, e = Math.hypot(dx, dy) - rimR(b, S, dx, dy);
      const sx = dx - 0.04 * b.r, sy = dy - 0.07 * b.r, es = (Math.hypot(sx, sy) - rimR(b, S, sx, sy)) * sc;
      const s = (1 - ss(es, -soft, 2 * soft)) * 0.68, t = (1 - ss(e * sc, 0, 0.07 * r)) * 0.55;
      if (s <= 0 && t <= 0) continue;
      const i = (y * W + x) * 4, k = (1 - s) * (1 - t);
      L[i] *= k; L[i + 1] *= k; L[i + 2] *= k;
    }

    // The ball, and its neck where there is one. Away from the stick a pixel's point on the ball is its offset over the outline's
    // radius there; near it, the surface of the ball-and-sleeve solid is found along the line of sight (bisection: the field
    // grows with z), and its normal is the field's gradient, with the ball's own lumps added in as far as it is the ball.
    const sw = x1 - x0 + 1, spk = speckles(SPK, b, n, sc, x0, y0, sw, y1 - y0 + 1, focus), fc = [0, 0, 0, 0];
    // the real coating's grain, laid on the ball's surface: a texture point at arc length s from the middle shows at sin s, so it
    // narrows towards the rim
    const half = Math.ceil((Math.PI / 2) * r + 2), tn = 2 * half;
    let grain = quilt(SPK.grain, tn, r / SPK.R, 0.12 * r, 300 + n * 71);
    if (focus) grain = gblur(grain, tn, tn, focus);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) / sc - b.x, dy = (y + 0.5) / sc - b.y, R = rimR(b, S, dx, dy);
      let cov, u, v, z, nx, ny, nz, occ = 1, gloss = 1;
      if (nk && nk.near(dx, dy)) {
        const [f0] = nk.field(dx, dy, 0, R);
        cov = Math.min(1, Math.max(0, 0.5 - f0 * sc));
        if (cov <= 0) continue;
        let lo = 0, hi = R + b.r * 0.3;
        if (f0 < 0) for (let it = 0; it < 22; it++) {
          const m = (lo + hi) / 2;
          if (nk.field(dx, dy, m, R)[0] > 0) hi = m;
          else lo = m;
        }
        z = lo;
        const e = 0.5, [, h] = nk.field(dx, dy, z, R);
        const g = norm3(
          nk.field(dx + e, dy, z, R)[0] - nk.field(dx - e, dy, z, R)[0],
          nk.field(dx, dy + e, z, R)[0] - nk.field(dx, dy - e, z, R)[0],
          nk.field(dx, dy, z + e, R)[0] - nk.field(dx, dy, z - e, R)[0],
        );
        [u, v, z] = norm3(dx, dy, z);
        const nb = S.normal(u, v, z);
        [nx, ny, nz] = norm3(g[0] + h * (nb[0] - u), g[1] + h * (nb[1] - v), Math.max(0, g[2]) + h * (nb[2] - z));
        occ = nk.occlusion(dx, dy, h);
        gloss = 0.5 + 0.5 * h; // the sleeve, narrow and turned away, shows half the sheen
      } else {
        cov = Math.min(1, Math.max(0, 0.5 - (Math.hypot(dx, dy) - R) * sc));
        if (cov <= 0) continue;
        u = dx / R; v = dy / R;
        const rho = Math.hypot(u, v);
        if (rho > 0.999) { u *= 0.999 / rho; v *= 0.999 / rho; }
        z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        [nx, ny, nz] = S.normal(u, v, z);
      }
      const rho = Math.min(0.9999, Math.hypot(u, v)), arc = rho > 1e-4 ? Math.asin(rho) / rho : 1;
      const g = bil(grain, tn, tn, half + u * arc * r, half + v * arc * r), j = (y - y0) * sw + (x - x0), i = (y * W + x) * 4;
      for (let ch = 0; ch < 4; ch++) fc[ch] = spk.col[ch][j];
      const c = coat(nx, ny, nz, g, spk.a[j], fc, S.tone(u, v, z), gloss), f = b.k * dim(x) * occ;
      for (let ch = 0; ch < 3; ch++) L[i + ch] = L[i + ch] * (1 - cov) + shoulder(c[ch] * f) * cov;
      L[i + 3] = L[i + 3] * (1 - cov) + cov;
      G[y * W + x] = G[y * W + x] * (1 - cov) + cov;
    }
  });

  // Grain, as a photograph has, over the pops only (the vase and sticks keep the photo's own): fine luminance noise of about
  // 1.5%, as measured on the guide's source photo and the How to order one, a little clumped.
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
  for (let i = 0; i < N; i++) {
    if (!G[i]) continue;
    const k = 1 + (0.008 * grain[i] + 0.005 * white[i]) * G[i];
    L[i * 4] *= k; L[i * 4 + 1] *= k; L[i * 4 + 2] *= k;
  }

  // back to sRGB, over the untouched rest
  const outBuf = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    const a = L[i * 4 + 3];
    outBuf[i * 4 + 3] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) outBuf[i * 4 + c] = a > 0 ? toS(L[i * 4 + c] / a) : 0;
  }
  return sharp(outBuf, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}


const SPK = await sourcePhoto();
const outline = await guideOutline();
const shades = {};
for (const f of new Set(BALLS.map((b) => b.flavour))) shades[f] = await guideShade(f, outline);
const surfaces = Object.fromEntries(BALLS.map((b, n) => [b.id, surface(b, n)]));
await stickHalfWidths();
const necks = Object.fromEntries(BALLS.map((b) => [b.id, neckOf(b, surfaces[b.id])]));
const cut = await render(`${SRC}/pop-06-hero-vase-cut.webp`, 1, true, SPK, shades, surfaces, necks);
const lit = await render(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, false, SPK, shades, surfaces, necks);

if (PREVIEW) {
  const { mkdir } = await import('node:fs/promises');
  await mkdir(PREVIEW, { recursive: true });
  await sharp(cut).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/cut.png`);
  await sharp(lit).flatten({ background: PAGE }).png().toFile(`${PREVIEW}/lit.png`);
  console.log(`previews in ${PREVIEW}`);
} else {
  const webp = { quality: 80, alphaQuality: 100, effort: 6, smartSubsample: true };
  const avif = { quality: 60, effort: 9, chromaSubsampling: '4:4:4' };
  // the sizes components/Home.tsx declares
  const save = async (png, size, name) => {
    for (const [ext, opts] of [['webp', webp], ['avif', avif]]) {
      const i = await (size ? sharp(png).resize(size[0], size[1], { fit: 'fill' }) : sharp(png))[ext](opts).toFile(`${OUT}/${name}.${ext}`);
      console.log(`${name}.${ext}  ${i.width}x${i.height}  ${Math.round(i.size / 1024)} KB`);
    }
  };
  await save(cut, null, 'pop-11-hero-smooth');
  await save(cut, [1200, 1588], 'pop-11-hero-smooth-1200');
  await save(cut, [880, 1164], 'pop-11-hero-smooth-880');
  await save(lit, null, 'pop-11-hero-smooth-lit-1200');
  await save(lit, [800, 1058], 'pop-11-hero-smooth-lit-800');

  // The link preview's bouquet (app/[locale]/og-image.jpg): the wide-screen cut at 600 wide, 36 px down a 600x630 page-coloured
  // panel, cut off at the foot.
  const og = await sharp(cut).flatten({ background: PAGE }).resize({ width: 600 }).extract({ left: 0, top: 0, width: 600, height: 594 }).toBuffer();
  await sharp({ create: { width: 600, height: 630, channels: 3, background: PAGE } })
    .composite([{ input: og, left: 0, top: 36 }])
    .jpeg({ quality: 88, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toFile('assets/og/hero-bouquet.jpg');
  console.log('assets/og/hero-bouquet.jpg  600x630');
}
