// Makes the hero bouquet (public/img/pop-11-hero-smooth*, assets/og/hero-bouquet.jpg): the vase and sticks of prototype 07's
// chocolate bouquet (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin), holding eight pops with the smooth,
// speckled coating of the flavour guide in place of the photo's rough, swirled ones.
//
//   node scripts/hero-bouquet.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-bouquet.mjs --preview <dir>  only flattened PNG previews of both crops, nothing else (a quick look)
//
// Each pop is drawn new, as a ball: nothing of the old coating is kept, so neighbouring pops meet in a clean edge. Its look is
// not modelled but taken from photographs, in layers:
// - Colour and light: its flavour's pop in the guide (public/img/pop-flavour-*-cut.webp), a real photo relit for a dark set. A
//   ball under one light is lit the same either side of the plane through the light, so the guide pop's light is read as a
//   function of how far from the middle a point is and how far round from the sheen's side: the median of its clean coating
//   (no drizzle, speckles or neck) in cells of those two. That keeps the guide's real light, its broad satin sheen at full
//   strength, its lit edge (no dark rim there) and its fall into a deep shade, and each ball looks it up by the direction each
//   point faces, turned so the sheen is at the upper left, where the bouquet photo's light is. The mid-tones are eased a little
//   lighter, as in the owner's favourite earlier version; each flavour's exposure and saturation are set in BALLS and SAT.
// - Fine detail: only the finest grain of the coating, its one- and two-pixel satin tooth, from the guide's high-resolution
//   source photo (design/assets/img/pop-flavour-source-crop.jpg), laid over each ball in overlapping windows from random places,
//   so no two pops match. Its softer mottle is left out (it read as smoke). The grain shows most in the highlight, least in
//   shade.
// - On top, the light's own reflection: a smooth, broad highlight at about half past ten, a third of the way out, lighter and a
//   little whiter than the coating round it but never white, its outline bent by a few very broad, gentle swells.
// - Flecks of vanilla bean and fruit under the coating, of three kinds (tiny dark cores in a faint halo, soft dots in a deep
//   shade of the pop's own colour, a few longer flakes), shaped as real speckles cut out of the source photo, some lying deeper
//   in the coating; the highlight brightens them, in their own colour. A few lie on the collar too.
// - Each ball is a little out of round: a seeded height field (slow swells, a squash, a few soft dents) bends its outline and
//   tilts the surface a little. The side away from the light darkens a little more at its edge; a faint rim of light catches the
//   right-hand edges. The far-left pop, which the headline's end overlaps on wide screens, is darkened there evenly, its
//   outline crisp and its left edge catching a faint rim of light.
// - Each casts a soft shadow on whatever is behind it, down and right, away from the light, tight where balls nearly touch.
//   Where its stick goes in, the coating curves in to a sleeve round the stick, in one smooth piece with the ball, and ends a
//   little way down it in an uneven, beaded drip edge, as on the guide's pops. The stick below is in the ball's shade, as is a
//   stick close behind another ball.
// The sticks are the photograph's, below the old coating; above that each is carried on, straight, up into its ball. The vase and
// everything from STICK_BOTTOM down are untouched. Which ball gets which flavour, and where each sits, is BALLS below. Everything
// random is seeded, so a re-run makes the same picture.
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const PREVIEW = arg('--preview');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// The bouquet, back to front: centre and radius in the pixels of the 1760x2328 file, its exposure (gain, linear: how much lighter
// or darker than its guide pop it is printed, set so that each pop's mid-tones are as light and as colourful as in the owner's
// favourite earlier version, a little more), whether it is in the back row (its highlight a touch dimmer), and for the far-left
// one the size of its hollow and sleeve (see the neck). A, the top; B, back left; D, back right; C, the middle; E, far left
// (the headline's end lies over it on wide screens, and the cut darkens it there as the chocolate one did); H, far right; G and
// F, the two big pops in front.
const BALLS = [
  { id: 'A', flavour: 'vanilla', x: 880, y: 300, r: 230, gain: 0.75, back: true },
  { id: 'B', flavour: 'caramel', x: 505, y: 425, r: 220, gain: 0.62, back: true },
  { id: 'D', flavour: 'strawberry', x: 1340, y: 405, r: 225, gain: 0.7, back: true },
  { id: 'C', flavour: 'lemon', x: 950, y: 470, r: 225, gain: 0.62, back: true },
  { id: 'E', flavour: 'blueberry', x: 262, y: 605, r: 250, gain: 1.0, fillet: 0.1, sleeve: 0.44 },
  { id: 'H', flavour: 'raspberry', x: 1478, y: 628, r: 225, gain: 1.15 },
  { id: 'G', flavour: 'blueberry', x: 1105, y: 672, r: 258, gain: 1.1 },
  { id: 'F', flavour: 'raspberry', x: 585, y: 628, r: 282, gain: 1.1 },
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
const BOTTOM = 1010; // no ball reaches below this
const STICK_BOTTOM = 1060; // nothing is changed from here down (the vase's rim starts at about 1068; above it there are only sticks)

const LUT = Float32Array.from({ length: 256 }, (_, i) => {
  const v = i / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
});
const toS = (v) => {
  v = Math.min(1, Math.max(0, v));
  return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
};
// linear to an sRGB level (0..255, unrounded) and back, for changes measured in levels
const toLevel = (v) => {
  v = Math.max(0, v);
  return 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
};
const fromLevel = (s) => {
  const v = Math.max(0, s) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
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
// a 3x3 binomial blur of a square float image of side n, at pixel i (edges clamped)
function gblur1(a, n, i) {
  const x = i % n, y = (i / n) | 0, at = (dx, dy) => a[Math.min(n - 1, Math.max(0, y + dy)) * n + Math.min(n - 1, Math.max(0, x + dx))];
  return (4 * at(0, 0) + 2 * (at(-1, 0) + at(1, 0) + at(0, -1) + at(0, 1)) + at(-1, -1) + at(1, -1) + at(-1, 1) + at(1, 1)) / 16;
}
// bilinear lookup in a float image (edges clamped)
function bil(a, W, H, x, y) {
  x = Math.min(W - 1.001, Math.max(0, x));
  y = Math.min(H - 1.001, Math.max(0, y));
  const ix = Math.floor(x), iy = Math.floor(y), tx = x - ix, ty = y - iy, i = iy * W + ix;
  return (1 - ty) * ((1 - tx) * a[i] + tx * a[i + 1]) + ty * ((1 - tx) * a[i + W] + tx * a[i + W + 1]);
}
// A texture over a square of side n, made of overlapping windows of an exemplar (ex: W, H, d its departure from plain coating,
// m where it is clean) taken from it at random clean places, each turned or flipped one of eight ways, so nothing repeats. The
// windows sit on a jittered grid and are blended so that the blend keeps the exemplar's contrast: each window's d is weighted by
// a smooth bump times its own cleanness, and the sum divided by the root of the sum of the squared weights (with a floor, so a
// pixel only a hole's edge reaches fades to plain coating instead of being blown up). sc is texture pixels per exemplar pixel,
// P the grid's step. The exemplar is first blurred to the texture's scale, so it is shrunk without aliasing.
function quilt(ex, n, sc, P, seed) {
  const pre = 0.5 * Math.sqrt(Math.max(0, 1 / (sc * sc) - 1));
  const d = pre > 0.2 ? nblur(ex.d, ex.m, ex.W, ex.H, pre).v.map((v, i) => v * ex.m[i]) : ex.d;
  // how clean each window would be, from a summed-area table of the mask
  const win = Math.ceil((2 * P) / sc) + 2, S = new Float64Array((ex.W + 1) * (ex.H + 1));
  for (let y = 0; y < ex.H; y++) for (let x = 0; x < ex.W; x++)
    S[(y + 1) * (ex.W + 1) + x + 1] = ex.m[y * ex.W + x] + S[y * (ex.W + 1) + x + 1] + S[(y + 1) * (ex.W + 1) + x] - S[y * (ex.W + 1) + x];
  const clean = (x, y) => (S[(y + win) * (ex.W + 1) + x + win] - S[y * (ex.W + 1) + x + win] - S[(y + win) * (ex.W + 1) + x] + S[y * (ex.W + 1) + x]) / (win * win);
  const rand = rng(seed), out = new Float32Array(n * n), wm2 = new Float32Array(n * n), w2 = new Float32Array(n * n);
  for (let gy = -P; gy < n; gy += P) for (let gx = -P; gx < n; gx += P) {
    let ox = 0, oy = 0;
    for (let t = 0; t < 60; t++) {
      ox = Math.floor(rand() * (ex.W - win));
      oy = Math.floor(rand() * (ex.H - win));
      if (clean(ox, oy) > 0.72) break;
    }
    const jx = gx + (rand() - 0.5) * 0.5 * P, jy = gy + (rand() - 0.5) * 0.5 * P, o = Math.floor(rand() * 8);
    for (let y = Math.max(0, Math.floor(jy)); y < Math.min(n, jy + 2 * P); y++) for (let x = Math.max(0, Math.floor(jx)); x < Math.min(n, jx + 2 * P); x++) {
      const w = Math.sin((Math.PI * (x - jx)) / (2 * P)) ** 2 * Math.sin((Math.PI * (y - jy)) / (2 * P)) ** 2;
      let lx = (x - jx) / sc, ly = (y - jy) / sc;
      if (o & 1) lx = win - 2 - lx;
      if (o & 2) ly = win - 2 - ly;
      if (o & 4) [lx, ly] = [ly, lx];
      const m = bil(ex.m, ex.W, ex.H, ox + lx, oy + ly), wm = w * m, j = y * n + x;
      out[j] += wm * bil(d, ex.W, ex.H, ox + lx, oy + ly);
      wm2[j] += wm * wm;
      w2[j] += w * w;
    }
  }
  return out.map((v, j) => v / Math.sqrt(Math.max(wm2[j], 0.3 * w2[j], 1e-6)));
}

// ---- 1. The guide's source photo (the white pop on the cup rim): its speckles, and the real texture of its coating.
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
  const geo = (i) => {
    const u = ((i % W) - cx) / R, v = (((i / W) | 0) - cy) / R;
    return { u, v, rho: Math.hypot(u, v), ang: (Math.atan2(v, u) * 180) / Math.PI };
  };
  const inside = new Float32Array(N);
  for (let i = 0; i < N; i++) inside[i] = geo(i).rho * R < R - 4 ? 1 : 0;
  // dark = darker than the coating around it (speckles and drizzle)
  let L = norm(blurS(mul(Y, inside), 14), blurS(inside, 14));
  const lit = inside.map((v, i) => (v && Y[i] > 0.8 * L[i] ? 1 : 0));
  L = norm(blurS(mul(Y, lit), 8), blurS(lit, 8));
  const dark = inside.map((v, i) => (v && Y[i] < 0.93 * L[i] ? 1 : 0));
  // the drizzle: dark areas too wide to be speckles (they survive an erosion), grown back out past their raised, lit edges
  const er = blurS(dark, 8);
  const dz = blurS(er.map((v) => (v > 0.9 ? 1 : 0)), 12);
  const drizzle = dz.map((v) => (v > 0.01 ? 1 : 0));
  const db = blurS(dark, 1.2);
  const clean = inside.map((v, i) => (v && db[i] < 0.08 && !drizzle[i] ? 1 : 0));
  // each pixel over the clean coating around it: 1 is coating, darker is speckle
  const rr = lin.map((a) => {
    const loc = norm(blurS(mul(a, clean), 10), blurS(clean, 10));
    return a.map((v, i) => (inside[i] ? Math.min(1.04, Math.max(0.04, v / Math.max(loc[i], 1e-4))) : 1));
  });
  // the good part of the ball: not the drizzle, the neck (lower right) or near the rim
  const good = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const { rho, ang } = geo(i);
    if (!inside[i] || rho > 0.88 || drizzle[i] || (rho > 0.65 && ang > 5 && ang < 95)) continue;
    good[i] = 1;
  }
  // Stamps: the shape of every clear speckle wholly in the good part (the pixels joined to its dark core, smoothed and edged
  // by a pixel's blur), not the photo's faint mottle round it, which on a coloured coating showed as a dirty cloud of dots. Only
  // the rounder ones are kept (no more than twice as long as wide): a long one reads as a rod or a scratch. Neither its colour
  // nor its size is kept: each is given both when it is placed, so its equivalent diameter (eq, in its own pixels) is noted.
  const dl = (i) => 1 - lum([rr[0][i], rr[1][i], rr[2][i]]);
  const seen = new Uint8Array(N), stamps = [];
  let found = 0;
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
    found++;
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (const i of comp) {
      const x = i % W, y = (i / W) | 0;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 -= 3; y0 -= 3; x1 += 3; y1 += 3;
    const w = x1 - x0 + 1, h = y1 - y0 + 1, raw = new Float32Array(w * h);
    for (const i of comp) raw[(((i / W) | 0) - y0) * w + (i % W) - x0] = Math.min(1, Math.max(0, (dl(i) - 0.06) / 0.75));
    // smoothed (a binomial blur, twice), so a ragged cluster becomes one solid fleck, and a stray faint pixel near it goes
    let sm = raw;
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(w * h);
      for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
        let v = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) v += sm[(y + dy) * w + x + dx] * (2 - Math.abs(dx)) * (2 - Math.abs(dy));
        o[y * w + x] = v / 16;
      }
      sm = o;
    }
    // scaled so its core is 1, however faint the speckle was
    let top = 0;
    for (let i = 0; i < w * h; i++) top = Math.max(top, sm[i]);
    sm = sm.map((v) => v / top);
    // its shape: area, centre and spread (second moments) of the part over the edge level
    let n = 0, mx = 0, my = 0;
    for (let i = 0; i < w * h; i++) if (sm[i] > STAMP_EDGE) { n++; mx += i % w; my += (i / w) | 0; }
    if (n < 6) continue;
    mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < w * h; i++) if (sm[i] > STAMP_EDGE) {
      const dx = (i % w) - mx, dy = ((i / w) | 0) - my;
      sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
    }
    const tr = (sxx + syy) / n, det = (sxx * syy - sxy * sxy) / (n * n), l1 = tr / 2 + Math.sqrt(Math.max(0, (tr * tr) / 4 - det)), l2 = tr - l1;
    const aspect = Math.sqrt(l1 / Math.max(l2, 1e-6));
    if (aspect > 2) continue;
    stamps.push({ w, h, a: sm, cx: mx + 0.5, cy: my + 0.5, eq: 2 * Math.sqrt(n / Math.PI), aspect });
  }
  // The coating's real texture: each pixel over a smooth version of the coating round it (a blur of 4% of the radius that skips
  // marks), so its slow shading goes and its satin grain stays (only the finest of it is used, in section 6). Taken from the
  // evenly lit part right of the drizzle and above the neck, well inside the rim (where it is seen face on, not squeezed), and
  // with every mark more than 5% darker or lighter than the coating (speckles, the drizzle's edge) taken out with a margin.
  const Ys = blurS(Y, 0.8);
  let ok = Float32Array.from(inside), base;
  for (let it = 0; it < 3; it++) {
    base = nblur(Ys, ok, W, H, 0.03 * R).v;
    ok = inside.map((v, i) => (v && Math.abs(Ys[i] / base[i] - 1) < 0.05 ? 1 : 0));
  }
  const near = blurS(inside.map((v, i) => (v && !ok[i] ? 1 : 0)), 2.5);
  ok = inside.map((v, i) => (v && near[i] < 0.03 && !drizzle[i] && good[i] && geo(i).rho < 0.82 ? 1 : 0));
  const smooth = nblur(Y, ok, W, H, 0.04 * R).v;
  const ex0 = Math.round(cx + 0.02 * R), ey0 = Math.round(cy - 0.62 * R), eW = Math.round(0.66 * R), eH = Math.round(1.0 * R);
  const d = new Float32Array(eW * eH), m = new Float32Array(eW * eH);
  let s1 = 0, s2 = 0, sn = 0;
  for (let y = 0; y < eH; y++) for (let x = 0; x < eW; x++) {
    const i = (y + ey0) * W + x + ex0;
    if (!ok[i]) continue;
    const v = Math.min(0.1, Math.max(-0.1, Y[i] / smooth[i] - 1));
    d[y * eW + x] = v;
    m[y * eW + x] = 1;
    s1 += v; s2 += v * v; sn++;
  }
  // The holes (marks) are filled with the clean texture a set distance away, so that only the photo's own grain is left
  // anywhere in it: a hole's edge, high-passed, showed as a faint ring.
  const d0 = Float32Array.from(d), m0 = Float32Array.from(m);
  const offs = [[37, 11], [-29, 23], [17, -41], [-45, -13], [53, 31], [-11, 47], [61, -19], [-57, 37], [29, 59], [-37, -53], [73, 7], [-71, -29]];
  for (let y = 0; y < eH; y++) for (let x = 0; x < eW; x++) {
    const j = y * eW + x;
    if (m0[j]) continue;
    for (const [ox, oy] of offs) {
      const xx = x + ox, yy = y + oy;
      if (xx < 0 || yy < 0 || xx >= eW || yy >= eH || !m0[yy * eW + xx]) continue;
      d[j] = d0[yy * eW + xx];
      m[j] = 1;
      break;
    }
  }
  console.log(`source ball r ${R.toFixed(0)} px: ${stamps.length} of ${found} speckles kept as stamps; texture ${eW}x${eH} px, ${Math.round((100 * sn) / (eW * eH))}% clean, ${(100 * Math.sqrt(s2 / sn - (s1 / sn) ** 2)).toFixed(1)}% rms`);
  return { R, stamps, detail: { W: eW, H: eH, d, m } };
}
const STAMP_EDGE = 0.3; // where a stamp's smoothed field is its edge

// ---- 2. Each flavour's colour and light, from its pop in the guide. All six guide pops are one photo in one place, so the
// outline is found once, and the marks (drizzle, speckles) are found on all of them together.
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
// A ball under one light is lit the same either side of the plane through the light, so the guide's light is read as a
// function of two things only: how far a point is from the middle (rho) and how far round it is from the sheen's side (alpha,
// 0 to 180 degrees, either way). Each flavour's colour is the median of the clean coating's pixels in each of GR by GA cells of
// those two, then smoothed a little across the cells. The median shrugs off the speckles, and folding the two sides together
// fills in what the drizzle (above) and the neck (below) hide; what it keeps is the guide's real light: its broad satin sheen at
// full strength, its lit edge and its fall into a deep shade.
const GR = 26, GA = 24, GRHO = 0.955;
async function guideMaps(outline) {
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
  const clean = coat.map((v, i) => (v && near[i] < 0.15 && drizzle[i] < 0.02 ? 1 : 0));
  // where the sheen is: the middle of the brightest tenth of the raspberry's coating (the most colourful), blurred, as an
  // angle (0 is right, positive is down) and a distance from the centre
  const Yr = nblur(Float32Array.from({ length: N }, (_, i) => lum([lin.raspberry[0][i], lin.raspberry[1][i], lin.raspberry[2][i]])), clean, W, H, 0.06 * R).v;
  const q = quantile(Yr.filter((_, i) => coat[i]), 0.9);
  let su = 0, sv = 0, sw = 0;
  for (let i = 0; i < N; i++) {
    if (!coat[i] || Yr[i] <= q) continue;
    const [u, v] = uv(i), w = Yr[i] - q;
    su += w * u; sv += w * v; sw += w;
  }
  const lobe = { ang: Math.atan2(sv, su), rho: Math.hypot(su, sv) / sw };
  // the cells, and the clean pixels in each
  const cells = Array.from({ length: GR * GA }, () => []);
  for (let i = 0; i < N; i++) {
    if (!clean[i]) continue;
    const [u, v] = uv(i), rho = Math.hypot(u, v);
    let al = Math.abs(Math.atan2(v, u) - lobe.ang);
    if (al > Math.PI) al = 2 * Math.PI - al;
    cells[Math.min(GR - 1, Math.floor((rho / GRHO) * GR)) * GA + Math.min(GA - 1, Math.floor((al / Math.PI) * GA))].push(i);
  }
  const maps = {};
  for (const f of flavours) maps[f] = lin[f].map((a) => {
    let g = Float32Array.from(cells, (c) => (c.length >= 10 ? quantile(c.map((i) => a[i]), 0.5) : NaN));
    // an empty cell (too few clean pixels) takes the mean of its filled neighbours, until none is left
    for (let left = true; left; ) {
      left = false;
      const h = Float32Array.from(g);
      for (let k = 0; k < g.length; k++) {
        if (!Number.isNaN(g[k])) continue;
        const ir = Math.floor(k / GA), ia = k % GA;
        let t = 0, n = 0;
        for (const [dr, da] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
          const jr = ir + dr, ja = ia + da;
          if (jr < 0 || jr >= GR || ja < 0 || ja >= GA || Number.isNaN(g[jr * GA + ja])) continue;
          t += g[jr * GA + ja]; n++;
        }
        if (n) h[k] = t / n;
        else left = true;
      }
      g = h;
    }
    // smoothed with a 1-2-1 kernel each way (alpha reflected at both ends: the light is the same either side)
    for (let pass = 0; pass < 3; pass++) {
      const h = new Float32Array(g.length);
      for (let ir = 0; ir < GR; ir++) for (let ia = 0; ia < GA; ia++) {
        const A = (j) => g[ir * GA + (j < 0 ? -1 - j : j >= GA ? 2 * GA - 1 - j : j)];
        h[ir * GA + ia] = (A(ia - 1) + 2 * A(ia) + A(ia + 1)) / 4;
      }
      for (let ir = 0; ir < GR; ir++) for (let ia = 0; ia < GA; ia++) {
        const Rr = (j) => h[Math.min(GR - 1, Math.max(0, j)) * GA + ia];
        g[ir * GA + ia] = (Rr(ir - 1) + 2 * Rr(ir) + Rr(ir + 1)) / 4;
      }
    }
    return g;
  });
  let cl = 0, co = 0;
  for (let i = 0; i < N; i++) { co += coat[i]; cl += clean[i]; }
  console.log(`guide pops: ${Math.round((100 * cl) / co)}% of the coating clean; sheen at ${((lobe.ang * 180) / Math.PI).toFixed(0)} deg, ${lobe.rho.toFixed(2)} of the radius out`);
  return { maps, lobe };
}
// a guide map at rho from the middle and alpha (radians) round from the sheen's side
function guideAt(map, rho, al, out) {
  const r = Math.min(GR - 1, Math.max(0, (Math.min(rho, GRHO) / GRHO) * GR - 0.5)), a = Math.min(GA - 1, Math.max(0, (al / Math.PI) * GA - 0.5));
  for (let ch = 0; ch < 3; ch++) out[ch] = bil(map[ch], GA, GR, a, r);
  return out;
}

// ---- 3. Each ball's surface. A dipped pop is never a true sphere: the cake ball is rolled by hand and the coating runs and
// settles before it sets, so it has a slow swell here and there, a slight squash, and a soft dent or two where it was pressed
// (the coating that ran down to the stick is the neck's, below; its fine texture is the photo's, section 1). That is a height
// over the unit sphere, in radii, seeded per ball. Its rim is the ball's outline, so no outline is a perfect circle; its slope
// tilts the surface the guide's light is looked up by, so the swells and dents are lit as the guide's light lights a ball.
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
const TILT = 0.4;
function surface(b, n) {
  const seed = 4099 + n * 104729, rand = rng(seed);
  const big = perlin(seed + 1), mid = perlin(seed + 2), o = Array.from({ length: 9 }, () => rand() * 50);
  // a slight squash along a random axis, not quite in the picture's plane
  const qa = rand() * Math.PI, q = norm3(Math.cos(qa), Math.sin(qa), rand() - 0.5), squash = 0.012 + 0.014 * rand();
  // two to four soft dents, each with a faint raised lip, on the side facing us
  const pits = [];
  const on = (zmin) => {
    for (;;) {
      const v = norm3(rand() * 2 - 1, rand() * 2 - 1, rand() * 2 - 1);
      if (v[2] > zmin) return v;
    }
  };
  for (let k = 2 + Math.floor(rand() * 3); k > 0; k--) pits.push({ c: on(0.3), s: 0.07 + 0.09 * rand(), a: 0.004 + 0.006 * rand() });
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
  // the surface's normal at the point p of the unit sphere: p tilted against the slope of the height (its gradient, less its
  // part along p), by TILT of it: the guide's real light falls off steeply enough that the full slope made every swell a dent
  const E = 0.0015;
  const normal = (x, y, z) => {
    const h0 = h(x, y, z);
    const gx = (TILT * (h(x + E, y, z) - h0)) / E, gy = (TILT * (h(x, y + E, z) - h0)) / E, gz = (TILT * (h(x, y, z + E) - h0)) / E;
    const gp = gx * x + gy * y + gz * z;
    return norm3(x - (gx - gp * x), y - (gy - gp * y), z - (gz - gp * z));
  };
  // its own small variation of the guide's light: a few degrees of turn and a slow warp of where the guide is looked up, so no
  // two sheens have quite the same shape
  const look = { turn: (rand() - 0.5) * 0.16, warp: perlin(seed + 5), wo: [rand() * 40, rand() * 40] };
  return { rim, normal, rand, look };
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
  let k = (0.27 + 0.12 * S.rand()) * b.r, Lc = (0.24 + 0.1 * S.rand()) * b.r;
  const ph = S.rand() * 2 * Math.PI;
  let dq = S.rand() * 1.4 - 0.7;
  // where the sleeve ends: not quite level, longer where a drop ran a little further, and beaded and rippled along its edge, a
  // few pixels either way (never a ruler-straight cut); the drop always where it can be seen
  const bq = [S.rand() * 1.6 - 0.8, S.rand() * 1.6 - 0.8], ph2 = S.rand() * 2 * Math.PI, ph3 = S.rand() * 2 * Math.PI;
  dq = Math.max(-0.55, Math.min(0.55, dq));
  // a ball whose stick goes in far off its middle (the far-left one) has only a small hollow, so its round bottom stays round
  if (b.fillet) k = b.fillet * b.r;
  // the far-left one's sleeve is longer, so that its end shows below the front pop that hides most of it; and no sleeve may run
  // past BOTTOM, below which no ball is drawn (one that did ended in a ruler-straight cut)
  if (b.sleeve) Lc = b.sleeve * b.r;
  Lc = Math.min(Lc, ((BOTTOM - 14 - b.y) / ay - te - 7) / 1.24);
  const end = (q) =>
    te + Lc * (1 + 0.06 * Math.sin((2.2 * q) / cw + ph) + 0.16 * Math.exp(-(((q / cw - dq) / 0.4) ** 2))) +
    2.2 * Math.sin((5.3 * q) / cw + ph2) + 1.2 * Math.sin((9.1 * q) / cw + ph3) +
    3 * bq.reduce((s, c) => s + Math.exp(-(((q / cw - c) / 0.16) ** 2)), 0);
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
    ax, ay, qc, te, Lc, cw, // the stick's direction, its offset, where it goes in, the sleeve's length and radius
    yEnd: (te + 1.25 * Lc) * ay + cw + 4, // how far below the ball's centre it reaches
    // only near the stick can the sleeve change anything
    near: (dx, dy) => Math.abs(dx * ay - dy * ax + qc) < cw + k + 4 && dx * ax + dy * ay > 0.5 * te,
    field,
    // the light reaching it, by how much of it is the ball's (h): less in the hollow, and on the sleeve close under the ball
    occlusion: (dx, dy, h) => (1 - h * (1 - h)) * (h + (1 - h) * (0.8 + 0.2 * ss(dx * ax + dy * ay - te, 0, 0.8 * Lc))),
  };
}

// ---- 4. Flecks: vanilla bean and fruit, under the coating, of three kinds, as on the guide's pops (sizes are for a front pop,
// radius about 270 px in the 1760-wide file, and scale with the radius):
// - six in ten are tiny cores, 2.4 to 4 px across, near black (a warm brown on the pale flavours), mostly at 80 to 95%, most in
//   a faint halo of the pop's own colour, deepened (the speck's colour bled into the coating);
// - three in ten are soft dots, 4 to 8 px, in a deep shade of the pop's own colour, at 40 to 60%, each in a faint halo twice
//   its radius (the colour bleeding into the coating round it);
// - one in ten is a flake, 8 to 14 px long and about half as wide: amber on the pale flavours, a deep red-brown or violet-brown
//   on the berries.
// A fifth of them lie deeper under the coating, at 30 to 50%. Each is a stamp (section 1) of a real speckle's shape, turned to
// any angle, perhaps flipped, opaque in its core and fading to nothing over a pixel or two, and squeezed where the surface turns
// away. They are scattered evenly over the half of the ball we see, the cores with a slight clumping, FLECKS in all (as dense as
// on the guide's pops), and a few more on the collar. The layer over the box (x0, y0, w, h): how much of each
// pixel is fleck (a) and its colour (col, linear, as lit at the lit side's plateau: the coating's light scales it).
const FLECKS = 420;
const CORE = { vanilla: [96, 58, 34], lemon: [90, 54, 24], caramel: [70, 40, 20], strawberry: [82, 32, 36], other: [42, 16, 24] };
const DOT = { raspberry: [122, 12, 42], strawberry: [160, 70, 92], blueberry: [58, 42, 122], lemon: [156, 112, 34], caramel: [120, 66, 28], vanilla: [116, 68, 34] };
const FLAKE = { raspberry: [96, 26, 34], blueberry: [62, 40, 82], other: [176, 112, 42] };
const PALE = ['vanilla', 'lemon', 'strawberry'];
function flecks(SPK, b, n, sc, x0, y0, w, h, nk) {
  const a0 = new Float32Array(w * h), col = [0, 1, 2].map(() => new Float32Array(w * h));
  const r = b.r * sc, cx = b.x * sc, cy = b.y * sc, rand = rng(1000 + n * 7919), px1 = (r / 270) * 1; // a front pop's pixel
  const ofLevel = (c) => c.map(fromLevel);
  const core = ofLevel(CORE[b.flavour] || CORE.other), dot = ofLevel(DOT[b.flavour]), flake = ofLevel(FLAKE[b.flavour] || FLAKE.other);
  const round = SPK.stamps.filter((st) => st.aspect < 1.5), any = SPK.stamps;
  const pale = PALE.includes(b.flavour); // on a pale coating a dark core is a sharper step: softer and a little lighter there
  // one fleck, at picture position (px, py), its surface turning away along (ex, ey) by nz; d its size across in picture px,
  // stretch how much longer than wide, op its opacity, and between which levels of the stamp it fades in (lo, hi: a core's edge
  // is crisp, a dot's soft)
  const put = (px, py, ex, ey, nz, d, stretch, fc, op, [lo, hi], pool) => {
    const st = pool[Math.floor(rand() * pool.length)], ang = rand() * 2 * Math.PI, flip = rand() < 0.5;
    const s = d / st.eq, sx = s * Math.sqrt(stretch), sy = s / Math.sqrt(stretch); // picture px per stamp px, along and across
    const ca = Math.cos(ang), sa = Math.sin(ang), ext = (Math.max(st.w, st.h) / 2 + 1) * Math.max(sx, sy);
    for (let y = Math.floor(py - ext); y <= Math.ceil(py + ext); y++) for (let x = Math.floor(px - ext); x <= Math.ceil(px + ext); x++) {
      const lx = x - x0, ly = y - y0;
      if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
      // three by three samples in the pixel, each as dense as the stamp is there
      let cov = 0;
      for (let qy = 0; qy < 3; qy++) for (let qx = 0; qx < 3; qx++) {
        const dx = x + (qx + 0.5) / 3 - px, dy = y + (qy + 0.5) / 3 - py;
        const al = (dx * ex + dy * ey) / nz, tr = -dx * ey + dy * ex; // across the turn (unsqueezed), and along it
        const ux = al * ex - tr * ey, uy = al * ey + tr * ex;
        let fx = (ux * ca - uy * sa) / sx, fy = (ux * sa + uy * ca) / sy;
        if (flip) fx = -fx;
        fx += st.cx - 0.5; fy += st.cy - 0.5;
        if (fx < 0 || fy < 0 || fx > st.w - 1 || fy > st.h - 1) continue;
        cov += ss(bil(st.a, st.w, st.h, fx, fy), lo, hi);
      }
      if (cov > 0) over(ly * w + lx, (op * cov) / 9, fc);
    }
  };
  const over = (j, an, fc) => {
    const ao = a0[j], au = ao + an * (1 - ao);
    for (let c = 0; c < 3; c++) col[c][j] = (col[c][j] * ao * (1 - an) + fc[c] * an) / au;
    a0[j] = au;
  };
  // a faint round halo of radius hr round (px, py), squeezed as the fleck is
  const halo = (px, py, ex, ey, nz, hr, fc, op) => {
    for (let y = Math.floor(py - 2 * hr); y <= Math.ceil(py + 2 * hr); y++) for (let x = Math.floor(px - 2 * hr); x <= Math.ceil(px + 2 * hr); x++) {
      const lx = x - x0, ly = y - y0;
      if (lx < 0 || ly < 0 || lx >= w || ly >= h) continue;
      const dx = x + 0.5 - px, dy = y + 0.5 - py, al = (dx * ex + dy * ey) / nz, tr = -dx * ey + dy * ex;
      const an = op * Math.exp(-(al * al + tr * tr) / (2 * (0.55 * hr) ** 2));
      if (an > 0.004) over(ly * w + lx, an, fc);
    }
  };
  const vary = (c) => {
    const k = 0.8 + 0.4 * rand();
    return c.map((v) => v * k);
  };
  const deeper = () => rand() < 0.2;
  // one fleck of a kind at a point (u, v, nz) of the ball, or at a picture point on the collar (flat: nz 1)
  const fleck = (kind, px, py, ex, ey, nz) => {
    if (kind < 0.6) {
      const op = deeper() ? 0.3 + 0.2 * rand() : (pale ? 0.68 : 0.8) + 0.15 * rand(), d = (2.4 + 1.6 * rand()) * px1, fc = vary(core);
      if (rand() < 0.8) halo(px, py, ex, ey, nz, 2 * d, vary(dot), 0.5 * op);
      put(px, py, ex, ey, nz, d, 1, fc, op, pale ? [0.05, 0.6] : [0.07, 0.6], round);
    } else if (kind < 0.9) {
      const d = (4 + 4 * rand()) * px1, op = deeper() ? 0.3 + 0.1 * rand() : 0.42 + 0.18 * rand(), fc = vary(dot);
      halo(px, py, ex, ey, nz, d, fc, 0.45 * op);
      put(px, py, ex, ey, nz, d, 1, fc, op, [0.04, 0.6], round);
    } else {
      const op = deeper() ? 0.35 + 0.15 * rand() : 0.6 + 0.25 * rand();
      put(px, py, ex, ey, nz, (8 + 6 * rand()) * px1 * 0.7, 2 + 0.5 * rand(), vary(flake), op, [0.12, 0.7], any);
    }
  };
  let count = 0;
  const total = FLECKS * (pale ? 0.8 : 1);
  while (count < total) {
    const z = rand(), az = rand() * 2 * Math.PI, rho = Math.sqrt(1 - z * z), kind = rand();
    const pts = [[rho * Math.cos(az), rho * Math.sin(az), z]];
    if (kind < 0.6 && rand() < 0.25) for (let k = 1 + Math.floor(rand() * 2); k > 0; k--) {
      const d = 0.02 + 0.03 * rand(), t = rand() * 2 * Math.PI;
      pts.push(norm3(pts[0][0] + d * Math.cos(t), pts[0][1] + d * Math.sin(t), pts[0][2] + d * (rand() - 0.5)));
    }
    for (const [u, v, nz] of pts) {
      count++;
      if (nz < 0.06) continue; // too side-on to see
      const q = Math.hypot(u, v), ex = q > 1e-3 ? u / q : 1, ey = q > 1e-3 ? v / q : 0; // the way the surface turns away
      fleck(kind, cx + u * r, cy + v * r, ex, ey, nz);
    }
  }
  // a few on the collar, down the stick from where it goes in
  if (nk) for (let k = 0; k < 7; k++) {
    const t = nk.te + (0.1 + 0.8 * rand()) * nk.Lc, q = (rand() * 1.4 - 0.7) * nk.cw;
    const dx = t * nk.ax + (q - nk.qc) * nk.ay, dy = t * nk.ay - (q - nk.qc) * nk.ax;
    fleck(rand() * 0.9, cx + dx * sc, cy + dy * sc, nk.ay, -nk.ax, Math.sqrt(Math.max(0.2, 1 - (q / nk.cw) ** 2)));
  }
  return { a: a0, col };
}

// ---- 5. The light. The bouquet photograph is lit from the upper left and a little in front (its vase's rim and the sticks are
// brightest on that side), while the guide's pops are lit from their right: the guide's light, read round its sheen (section
// 2), is looked up round KEY_ANG, half past ten, so the sheen sits there, at the distance from the middle it has in the guide.
const KEY_ANG = -0.75 * Math.PI; // the key's direction in the picture: up and to the left
// The coating's texture is only the photo's finest grain, its one- and two-pixel satin tooth (its softer mottle read as smoke):
// GRAIN of the coating's brightness at the lit side, half that in shade and GRAIN_HL times it inside the highlight, as a satin
// coating shows its tooth most where it catches the light; on the pale coatings GRAIN_PALE of that (the same share of a brighter
// coating is more contrast).
const GRAIN = 0.022, GRAIN_HL = 2.5, GRAIN_PALE = 0.62;
// The highlight: the reflection of the key, a large softbox, on the satin coating. It is centred HL_AT of the radius out
// towards the key and HL_SIZE of the radius across at half its strength, and raises the coating by HL_GAIN of its brightness
// (in sRGB levels) at its peak (the back row's a touch less), rolling off towards HL_CAP so the pale pops never clip, and takes
// HL_WHITE of the coating's colour out there (the light's own white). Its outline is bent by a few very broad, gentle swells of
// the coating (each about a third of the ball across), which also lift or lower it a little.
const HL_AT = 0.37, HL_SIZE = 0.5, HL_GAIN = 0.24, HL_CAP = 238, HL_WHITE = 0.22;
// The edges: on the side away from the key the coating darkens a little more as it turns away (the guide's own edge is only
// trusted to 95% of its radius); on the lit side it does not. A faint light from behind and to the right catches the
// right-hand edges in a rim two or three pixels wide, RIM_LEVELS lighter (more read as a cut-out's halo).
const SHADE_EDGE = 0.2, RIM_LEVELS = 7, RIM_DIR = [0.86, 0.5];
// Deep shade drifts towards a warmer colour of the same brightness where the guide's own shade turns olive (lemon), inky
// (blueberry) or grey (vanilla, whose shade should be a warm mauve brown): how far, and towards what (linear, its brightness 1).
const SHADE_TINT = {
  lemon: [0.3, [1.06, 1, 0.88]],
  blueberry: [0.12, [1.06, 1, 0.88]],
  caramel: [0.1, [1.06, 1, 0.88]],
  vanilla: [0.55, [1.34, 0.93, 0.73]],
  strawberry: [0.2, [1.25, 0.95, 0.9]],
};
// How much more saturated than its guide pop each flavour is: vanilla and caramel (whose guide pops are paler than the
// favourite version's) clearly, the berries not at all.
const SAT = { raspberry: 1, blueberry: 1, lemon: 1.05, strawberry: 1.12, caramel: 1.2, vanilla: 1.35 };
// The guide's light, relit for a black set, falls from its lit side to its middle and into its shade faster than the owner's
// favourite version's, so below the lit side's brightness it is eased by a power of MID (the mid-tones lighter, the sheen and
// the highlight untouched), and the deepest shade gets a little fill light, FILL of the lit side's colour.
const MID = 0.8, FILL = 0.03;
// light over 0.72 rolls off under 0.89 (level 242) instead of clipping: the saturated channels in the highlight, and the pale
// pops, which so never reach white
const shoulder = (v) => (v <= 0.72 ? v : 0.72 + 0.17 * (1 - Math.exp(-(v - 0.72) / 0.17)));
// A ball's light, from its guide map: the colour at the surface normal (nx, ny, nz), its plateau (the lit side's colour, for
// the flecks), and a function that lights one pixel.
function lighting(b, G, S) {
  const map = G.maps[b.flavour], L = S.look, c = [0, 0, 0], sat = SAT[b.flavour], [tintK, tint] = SHADE_TINT[b.flavour] || [0, null];
  const at = (nx, ny, nz) => {
    const rho = Math.hypot(nx, ny), w1 = L.warp(1.8 * nx + L.wo[0], 1.8 * ny, 1.8 * nz), w2 = L.warp(1.8 * nx, 1.8 * ny + L.wo[1], 1.8 * nz);
    let al = Math.abs(Math.atan2(ny, nx) - KEY_ANG - L.turn - 0.1 * w1);
    while (al > Math.PI) al = Math.abs(al - 2 * Math.PI);
    guideAt(map, rho * (1 + 0.03 * w2), al, c);
    const Y = lum(c);
    for (let ch = 0; ch < 3; ch++) c[ch] = Math.max(0, Y + (c[ch] - Y) * sat);
    return c.map((v) => v * b.gain);
  };
  // the plateau: the guide's colour in the middle of its sheen, a little in from it
  const p = at(G.lobe.rho * 0.8 * Math.cos(KEY_ANG), G.lobe.rho * 0.8 * Math.sin(KEY_ANG), 0.8);
  const plateau = { c: p, Y: lum(p) }, grainK = GRAIN * (PALE.includes(b.flavour) ? GRAIN_PALE : 1);
  const hx = HL_AT * Math.cos(KEY_ANG), hy = HL_AT * Math.sin(KEY_ANG), hs = HL_SIZE / 2.355;
  const out = [0, 0, 0], fo = [0, 0, 0];
  // n: the surface normal; edge: how far into the outline's last pixels (0..1, 1 at the outline) and rim: the rim light's band
  // (rimDir: which way it faces, rimLevels: how much lighter); fa, fc: fleck cover and colour; grain: the photo's finest
  // texture (unit spread); gloss: how strongly it shows the highlight (1 on the ball, less on the sleeve)
  const light = (nx, ny, nz, edge, rim, rimDir, rimLevels, fa, fc, grain, gloss) => {
    const coat = at(nx, ny, nz);
    let Y = lum(coat);
    const deep = tintK * (1 - ss(Y / plateau.Y, 0.2, 0.75)), fill = FILL * (1 - ss(Y / plateau.Y, 0.1, 0.55));
    const lift = Y < plateau.Y ? (Y / plateau.Y) ** (MID - 1) : 1;
    for (let ch = 0; ch < 3; ch++) coat[ch] = coat[ch] * lift + (tint ? (Y * lift * tint[ch] - coat[ch] * lift) * deep : 0) + plateau.c[ch] * fill;
    Y = lum(coat);
    const lit = ss(Y / plateau.Y, 0.25, 1);
    // the highlight's strength here: a smooth soft spot, its outline bent and its strength nudged by broad swells
    const bx = nx + 0.07 * L.warp(1.6 * nx + 11, 1.6 * ny + 3, 1.6 * nz), by = ny + 0.07 * L.warp(1.6 * nx + 5, 1.6 * ny + 17, 1.6 * nz);
    const g = Math.exp(-((bx - hx) ** 2 + (by - hy) ** 2) / (2 * hs * hs)) * (1 + 0.12 * L.warp(1.4 * nx + 29, 1.4 * ny, 1.4 * nz + 7)) * gloss;
    // the coating's grain, over coating and flecks alike
    const t = 1 + grainK * grain * (0.5 + 0.5 * lit) * (1 + (GRAIN_HL - 1) * Math.min(1, g));
    for (let ch = 0; ch < 3; ch++) out[ch] = coat[ch] * t;
    // the highlight on the coating, in sRGB levels over its own brightness
    let rel = 0;
    if (g > 1e-3) {
      const Yt = Y * t, s0 = toLevel(Yt);
      let s1 = s0 * (1 + HL_GAIN * (b.back ? 0.85 : 1) * g);
      const knee = HL_CAP - 14;
      if (s1 > knee) s1 = Math.max(s0, knee + 14 * (1 - Math.exp(-(s1 - knee) / 14)));
      const dY = fromLevel(s1) - Yt;
      rel = dY / Math.max(Yt, 1e-5);
      for (let ch = 0; ch < 3; ch++) out[ch] += dY * (coat[ch] / Math.max(Y, 1e-5));
      const Yo = lum(out), k = HL_WHITE * Math.min(1, g);
      for (let ch = 0; ch < 3; ch++) out[ch] += (Yo - out[ch]) * k;
    }
    // flecks under the coating, in its light and grain; the highlight brightens them in their own colour, never greys them
    if (fa > 0) {
      const sh = (Y / plateau.Y) * t * (1 + 0.7 * rel);
      for (let ch = 0; ch < 3; ch++) {
        fo[ch] = fc[ch] * sh;
        out[ch] = out[ch] * (1 - fa) + fo[ch] * fa;
      }
    }
    // the side away from the key: darker at its edge
    const rho = Math.hypot(nx, ny), away = rho > 1e-4 ? -(nx * Math.cos(KEY_ANG) + ny * Math.sin(KEY_ANG)) / rho : 0;
    const dk = 1 - SHADE_EDGE * edge * ss(away, -0.1, 0.8);
    for (let ch = 0; ch < 3; ch++) out[ch] *= dk;
    // the rim light
    if (rim > 0) {
      const face = rho > 1e-4 ? ss((nx * rimDir[0] + ny * rimDir[1]) / rho, 0.2, 0.85) : 0, k = rim * face;
      if (k > 1e-3) {
        const Yo = lum(out), dY = fromLevel(toLevel(Yo) + rimLevels * k) - Yo;
        for (let ch = 0; ch < 3; ch++) out[ch] += dY * (0.5 * (coat[ch] / Math.max(Y, 1e-5)) + 0.5);
      }
    }
    return out;
  };
  return { light, plateau };
}

// ---- 6. The picture.
// The far-left pop's darkening in the wide-screen cut (linear: two stops, to a mean near (55, 50, 95)) and its left rim
// (how much lighter, linear: about 8% in sRGB levels).
const E_DIM = 0.25, E_RIM = 0.18;
// How much of the light reaches a stick just under its ball's collar (linear: about 63% as it reads), and how far down (px) it is
// back in the full light.
const STICK_SHADE = 0.36, STICK_FADE = 110;
// How strong a ball's shadow on what is behind it is on its upper left (the side the light comes from), against its lower right.
const SHADOW_UL = 0.4;
async function render(file, sc, headlineShade, SPK, G, surfaces, necks) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = Math.min(info.height, Math.round(STICK_BOTTOM * sc)), N = W * H;
  const L = new Float32Array(N * 4); // linear, premultiplied; starts empty (transparent)
  const Gm = new Float32Array(N); // how much of each pixel is a drawn pop (for the grain, last)
  const Sm = new Float32Array(N); // how much of each pixel is a stick still in view (for the balls' shade on them)
  const ballOf = (id) => BALLS.find((b) => b.id === id);

  // Sticks. Below where each came out of the old coating (and 40 px more, past its dark collar), as photographed; above, that
  // row carried on up the stick's line, a fraction of a pixel at a time, to 30 px inside its ball. Under its ball a stick is in
  // the ball's shade: just below the collar it gets STICK_SHADE of the light, all of it again STICK_FADE px further down.
  for (const st of STICKS) {
    const t0 = st.top + 40, m = 14, b = ballOf(st.ball), [kc, cc] = axis(st), nk = necks[b.id];
    const fade = Math.min(STICK_FADE, (STICK_BOTTOM - 4 - b.y) / nk.ay - (nk.te + nk.Lc)); // done before the untouched photo below
    const under = (X, Y) => {
      const t = (X / sc - b.x) * nk.ax + (Y / sc - b.y) * nk.ay - (nk.te + nk.Lc);
      return STICK_SHADE + (1 - STICK_SHADE) * ss(t, -10, fade);
    };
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
        const k = under(Xd + 0.5, Y0 + 0.5);
        for (let c = 0; c < 3; c++) L[d + c] = ((1 - f) * pm(x0, c) + f * pm(x0 + 1, c)) * k;
        L[d + 3] = a;
        Sm[Y0 * W + Xd] = a;
      }
    }
  }

  // The cut darkens the far-left pop, which the headline's end overlaps on wide screens: evenly, by E_DIM, its
  // outline left crisp, with a faint rim of light down its left edge so it still reads as a round ball behind the letters.
  BALLS.forEach((b, n) => {
    const S = surfaces[b.id], nk = necks[b.id], dimmed = headlineShade && b.id === 'E';
    const { light } = lighting(b, G, S);
    const cx = b.x * sc, cy = b.y * sc, r = b.r * sc, soft = 0.12 * r;
    const yBot = nk ? Math.max(cy + r + 3 * soft, (b.y + nk.yEnd + 6) * sc) : cy + r + 3 * soft;
    const x0 = Math.max(0, Math.floor(cx - 1.08 * r - 3 * soft)), x1 = Math.min(W - 1, Math.ceil(cx + 1.08 * r + 3 * soft));
    const y0 = Math.max(0, Math.floor(cy - 1.08 * r - 3 * soft)), y1 = Math.min(H - 1, Math.ceil(yBot));

    // Its shadow on whatever is behind it, cast away from the light: a broad soft one, offset right and down, and a tight one
    // hugging its outline (about a twenty-fifth of its radius wide), where little light gets in between; both at full strength
    // on its lower right and SHADOW_UL of it on its upper left. A stick behind it, beside or below it, is in its shade too, out to
    // half its radius from its outline (so a stick between two balls is darkest where they nearly meet).
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) / sc - b.x, dy = (y + 0.5) / sc - b.y, d = Math.hypot(dx, dy), e = d - rimR(b, S, dx, dy);
      const sx = dx - 0.05 * b.r, sy = dy - 0.08 * b.r, es = (Math.hypot(sx, sy) - rimR(b, S, sx, sy)) * sc;
      const away = SHADOW_UL + (1 - SHADOW_UL) * ss((dx * 0.55 + dy * 0.83) / Math.max(d, 1e-3), -0.5, 0.7);
      const s = (1 - ss(es, -soft, 2 * soft)) * 0.6 * (0.5 + 0.5 * away), t = (1 - ss(e * sc, 0, 0.04 * r)) * 0.5 * away;
      const i = (y * W + x) * 4, st = Sm[y * W + x] * (1 - ss(e * sc, 0, 0.5 * r)) * ss(dy, -0.4 * b.r, 0.1 * b.r) * ss((STICK_BOTTOM - 2) * sc - y, 0, 30 * sc) * 0.26;
      if (s <= 0 && t <= 0 && st <= 0) continue;
      const k = (1 - s) * (1 - t) * (1 - st);
      L[i] *= k; L[i + 1] *= k; L[i + 2] *= k;
    }

    // The ball, and its neck where there is one. Away from the stick a pixel's point on the ball is its offset over the outline's
    // radius there; near it, the surface of the ball-and-sleeve solid is found along the line of sight (bisection: the field
    // grows with z), and its normal is the field's gradient, with the ball's own lumps added in as far as it is the ball.
    const sw = x1 - x0 + 1, fl = flecks(SPK, b, n, sc, x0, y0, sw, y1 - y0 + 1, nk), fc = [0, 0, 0];
    // the photo's finest texture, laid on the ball's surface (a texture point at arc length s from the middle shows at sin s, so
    // it narrows towards the rim): the quilt less a one-pixel blur of itself, so only the one- and two-pixel grain is left (the
    // softer, 8 to 30 px mottle read as smoke), at unit spread
    const half = Math.ceil((Math.PI / 2) * r + 2), tn = 2 * half, q0 = quilt(SPK.detail, tn, r / SPK.R, 0.14 * r, 300 + n * 71);
    const unit = (a) => {
      let t2 = 0;
      for (let i = 0; i < a.length; i++) t2 += a[i] * a[i];
      const sd = Math.sqrt(t2 / a.length) || 1;
      return a.map((v) => v / sd);
    };
    const qb = gblur(q0, tn, tn, 1), real = unit(q0.map((v, i) => v - qb[i]));
    // mixed with a little even noise of the same fineness, so the photo's tooth does not read as cells on the pale coatings
    const nr = rng(500 + n * 31), wn = Float32Array.from({ length: tn * tn }, () => nr() - 0.5), wb = gblur(wn, tn, tn, 0.6);
    const even = unit(wb.map((v, i) => v - gblur1(wb, tn, i)));
    let tex = real.map((v, i) => 0.8 * v + 0.6 * even[i]);
    tex = unit(tex);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5) / sc - b.x, dy = (y + 0.5) / sc - b.y, R = rimR(b, S, dx, dy);
      let cov, u, v, z, nx, ny, nz, occ = 1, gloss = 1, e;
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
        const ee = 0.5, [, h] = nk.field(dx, dy, z, R);
        const g = norm3(
          nk.field(dx + ee, dy, z, R)[0] - nk.field(dx - ee, dy, z, R)[0],
          nk.field(dx, dy + ee, z, R)[0] - nk.field(dx, dy - ee, z, R)[0],
          nk.field(dx, dy, z + ee, R)[0] - nk.field(dx, dy, z - ee, R)[0],
        );
        [u, v, z] = norm3(dx, dy, z);
        const nb = S.normal(u, v, z);
        [nx, ny, nz] = norm3(g[0] + h * (nb[0] - u), g[1] + h * (nb[1] - v), Math.max(0, g[2]) + h * (nb[2] - z));
        occ = nk.occlusion(dx, dy, h);
        gloss = 0.4 + 0.6 * h; // the sleeve, narrow and turned away, shows less of the highlight
        e = h * ss(Math.hypot(dx, dy) / R, 0.9, 1);
      } else {
        cov = Math.min(1, Math.max(0, 0.5 - (Math.hypot(dx, dy) - R) * sc));
        if (cov <= 0) continue;
        u = dx / R; v = dy / R;
        const rho = Math.hypot(u, v);
        if (rho > 0.999) { u *= 0.999 / rho; v *= 0.999 / rho; }
        z = Math.sqrt(Math.max(0, 1 - u * u - v * v));
        [nx, ny, nz] = S.normal(u, v, z);
        e = ss(rho, 0.9, 1);
      }
      // the rim light's band: two or three pixels in from the outline
      const din = (R - Math.hypot(dx, dy)) * sc, band = nk && nk.near(dx, dy) ? 0 : ss(din, -0.5, 0.6) * (1 - ss(din, 1.2, 3));
      const rho = Math.min(0.9999, Math.hypot(u, v)), arc = rho > 1e-4 ? Math.asin(rho) / rho : 1;
      const tx = half + u * arc * r, ty = half + v * arc * r, j = (y - y0) * sw + (x - x0), i = (y * W + x) * 4;
      for (let ch = 0; ch < 3; ch++) fc[ch] = fl.col[ch][j];
      const c = light(nx, ny, nz, e, band, RIM_DIR, RIM_LEVELS, fl.a[j], fc, bil(tex, tn, tn, tx, ty), gloss);
      // the far-left pop's own rim, on its left edge, after its darkening
      const eBand = ss(din, -0.5, 0.6) * (1 - ss(din, 2, 3.5)); // two or three pixels in from the outline
      const f = occ * (dimmed ? E_DIM * (1 + E_RIM * eBand * ss(-nx / Math.max(Math.hypot(nx, ny), 1e-4), 0.3, 0.85)) : 1);
      for (let ch = 0; ch < 3; ch++) L[i + ch] = L[i + ch] * (1 - cov) + shoulder(c[ch] * f) * cov;
      L[i + 3] = L[i + 3] * (1 - cov) + cov;
      Gm[y * W + x] = Gm[y * W + x] * (1 - cov) + cov;
      Sm[y * W + x] *= 1 - cov;
    }
  });

  // Grain, as a photograph has, over the pops only (the vase and sticks keep the photo's own): faint luminance noise, a little
  // clumped; half what it was, now that the coating's own texture is the photo's.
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
    if (!Gm[i]) continue;
    const k = 1 + (0.004 * grain[i] + 0.0025 * white[i]) * Gm[i];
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
const G = await guideMaps(await guideOutline());
const surfaces = Object.fromEntries(BALLS.map((b, n) => [b.id, surface(b, n)]));
await stickHalfWidths();
const necks = Object.fromEntries(BALLS.map((b) => [b.id, neckOf(b, surfaces[b.id])]));
const cut = await render(`${SRC}/pop-06-hero-vase-cut.webp`, 1, true, SPK, G, surfaces, necks);
const lit = await render(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, false, SPK, G, surfaces, necks);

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
