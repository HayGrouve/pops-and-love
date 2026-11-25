// Makes the hero bouquet (public/img/pop-11-hero-smooth*, assets/og/hero-bouquet.jpg): the vase and sticks of prototype 07's
// chocolate bouquet (design/assets/img/pop-06-hero-vase-cut.webp and its -lit-1200 twin), holding eight pops in the flavour
// guide's colours, each drawn new, as a dipped ball whose surface comes from real photographs.
//
//   node scripts/hero-bouquet.mjs                  writes the five WebP files, their AVIF twins and the link-preview bouquet
//   node scripts/hero-bouquet.mjs --preview <dir>  only flattened PNG previews of both crops, nothing else (a quick look)
//
// Why new balls and not the photo's own pops: those are flattened drums under a spread-on, folded coating, with sugar crystals
// and a hole or two. Taking the swirl out of them (a blur of each pop on its own, tried at 8 and 20 px) leaves lumpy clay or a
// smear, and the odd shapes stay. So each pop is a new ball, a little out of round, and gets its look from photographs:
// - Colour: its flavour's pop in the guide (public/img/pop-flavour-*-cut.webp), fitted over the coating (drizzle and speckles
//   left out) as a smooth function of the surface's direction. Mirrored, so the guide's key light is at the upper left, where
//   the bouquet photo's is (the vase's rim and the sticks are lit from that side).
// - Grain: the real coating of the guide's source photo (design/assets/img/pop-flavour-source-crop.jpg, the white pop the guide
//   was recoloured from, 423 px in radius, so sharper than any ball here): its fine grain, mottle and faint flecks, from the
//   evenly lit part of that ball, spread over each ball in overlapping windows, so no two balls share a pattern. It breaks up
//   the gloss too, as a satin coating's grain does.
// - Relief: the soft dips and lumps of a hand-dipped coating, from the middle pop of the How to order photo
//   (design/assets/img/pop-06-row-rose.webp), laid over each ball the same way, at that pop's scale.
// - Speckles: real ones, cut out of the guide's source photo and scattered afresh over each ball.
// - Light, over the guide's: the key from the upper left wrapped round the ball, so its far side falls into shade, where the
//   colour deepens; the bottom a little darker; a faint bounce from below right; and a satin gloss, the softbox seen in the
//   coating (a soft highlight with a brighter core, a broad sheen round it) and a dim fill card near the right edge.
// - Depth: each ball shades what is behind it (softly where they nearly touch, and a shadow cast down and to the right), the back
//   row is a little out of focus, and where its stick goes in each has a collar that flares smoothly into the ball.
// Each ball is drawn whole, in its own colours only, so neighbours meet in a clean anti-aliased edge, darkened only by shadow.
// The sticks are the photograph's, below the old coating; above that each is carried on, straight, up into its ball. The vase and
// everything from BOTTOM down are untouched. Which ball gets which flavour, and where each sits, is BALLS below.
import sharp from 'sharp';

const SRC = 'design/assets/img';
const OUT = 'public/img';
const arg = (flag) => (process.argv.includes(flag) ? process.argv[process.argv.indexOf(flag) + 1] : null);
const PREVIEW = arg('--preview');
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };

// The bouquet, back to front: centre and radius in the pixels of the 1760x2328 file, a brightness (the pops at the back are a
// little darker), and for the back row how far out of focus (a blur, in px). A, the top; B, back left; D, back right; C, the
// middle; E, far left (the headline's end lies over it on wide screens, and the cut darkens it there as the chocolate one did);
// H, far right; G and F, the two big pops in front.
const BALLS = [
  { id: 'A', flavour: 'vanilla', x: 880, y: 300, r: 230, k: 0.9, focus: 2 },
  { id: 'B', flavour: 'caramel', x: 505, y: 425, r: 220, k: 0.85, focus: 2 },
  { id: 'D', flavour: 'strawberry', x: 1340, y: 405, r: 225, k: 0.88, focus: 2 },
  { id: 'C', flavour: 'lemon', x: 950, y: 470, r: 225, k: 0.82, focus: 1.2 },
  { id: 'E', flavour: 'blueberry', x: 262, y: 605, r: 250, k: 0.97 },
  { id: 'H', flavour: 'raspberry', x: 1478, y: 628, r: 225, k: 0.95 },
  { id: 'G', flavour: 'blueberry', x: 1105, y: 672, r: 258, k: 1 },
  { id: 'F', flavour: 'raspberry', x: 585, y: 628, r: 282, k: 1 },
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

const norm3 = (v) => {
  const l = Math.hypot(...v);
  return v.map((c) => c / l);
};
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// The light, as directions towards it (x right, y down, z towards the viewer): the key at the upper left; the softbox it comes
// from, as the coating mirrors it (its highlight sits a third of the way out, up and left of the middle), with two axes across
// it; light bounced up from below right; and a fill card to the right, a little behind.
const KEY = norm3([-0.38, -0.48, 0.79]);
const BOX = norm3([-0.53, -0.636, 0.559]);
const BX = norm3(cross([0, 1, 0], BOX)), BY = cross(BOX, BX);
const BOUNCE = norm3([0.45, 0.8, 0.2]);
const FILL = norm3([0.9, -0.15, -0.35]);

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
  let p = Float32Array.from(a), q = new Float32Array(a.length);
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

// ---- 1. The guide's source photo (the white pop on the cup rim): its speckles, and the fine grain of its real coating.
// (All in the photo's own orientation: the grain is spread in windows turned over at random, and the speckles are turned one by
// one, so it does not matter which way up it is.)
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
  const blur = (a, s) => gblur(a, W, H, s);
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
  // stamps: every clear speckle wholly in the good part, with a 2 px margin, its colour over the coating (faint mottle let go)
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
    const w = x1 - x0 + 1, h = y1 - y0 + 1, px = new Float32Array(w * h * 3);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * W + x, k = 0.85 * ss(dl(i), 0.03, 0.12), o = ((y - y0) * w + x - x0) * 3;
      for (let ch = 0; ch < 3; ch++) px[o + ch] = 1 + (rr[ch][i] - 1) * k;
    }
    stamps.push({ w, h, px });
  }
  // The coating's own fine grain and mottle, as colour over the clean coating around it (1 is plain coating), from the evenly lit
  // part of the ball right of the drizzle and above the neck, where the photo's noise is lowest. Its faint marks stay; the clear
  // speckles, which are scattered afresh below, are taken out with a 2 px margin and filled with the plain coating round them.
  const strong = blur(Float32Array.from({ length: N }, (_, i) => (dl(i) >= 0.2 ? 1 : 0)), 1.5);
  const ok = Float32Array.from(good, (g, i) => (g && strong[i] < 0.02 ? 1 : 0));
  const okB = blur(ok, 3);
  const x0 = Math.round(cx + 0.12 * R), y0 = Math.round(cy - 0.54 * R), eW = Math.round(0.56 * R), eH = Math.round(0.58 * R);
  const grain = rr.map((a) => {
    const fill = blur(mul(a, ok), 3), e = new Float32Array(eW * eH);
    for (let y = 0; y < eH; y++) for (let x = 0; x < eW; x++) {
      const i = (y + y0) * W + x + x0;
      e[y * eW + x] = Math.min(1.1, Math.max(0.7, ok[i] ? a[i] : okB[i] > 0.05 ? fill[i] / okB[i] : 1));
    }
    return e;
  });
  console.log(`speckles: ${stamps.length} cut out of the source ball (r ${R.toFixed(0)} px), ${(stamps.length / area).toFixed(1)} per R^2 of surface`);
  return { R, density: stamps.length / area, stamps, grain: { W: eW, H: eH, ch: grain, fits: () => true } };
}

// A ball's speckles: stamps scattered evenly over its front half, each turned and flipped at random and squeezed where the surface
// turns away. 1.8 times as many as the source has clear ones, which is about as many as the guide's pops show (the source's
// fainter ones are in the grain). The layer over the box (x0, y0, w, h); 1 is coating.
function speckles(SPK, b, n, sc, x0, y0, w, h) {
  const lay = [0, 1, 2].map(() => new Float32Array(w * h).fill(1));
  const rand = rng(1000 + n * 7919), r = b.r * sc, cx = b.x * sc, cy = b.y * sc, s = r / SPK.R;
  const count = Math.round(1.8 * SPK.density * 2 * Math.PI);
  for (let k = 0; k < count; k++) {
    const nz = rand(), az = rand() * 2 * Math.PI, st = SPK.stamps[Math.floor(rand() * SPK.stamps.length)];
    const turn = Math.floor(rand() * 4), flip = rand() < 0.5;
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
      const at = (X, Y, c) => st.px[(Math.min(st.h - 1, Y) * st.w + Math.min(st.w - 1, X)) * 3 + c];
      const j = ly * w + lx;
      for (let c = 0; c < 3; c++) {
        const val = (1 - ty) * ((1 - tx) * at(ix, iy, c) + tx * at(ix + 1, iy, c)) + ty * ((1 - tx) * at(ix, iy + 1, c) + tx * at(ix + 1, iy + 1, c));
        lay[c][j] = Math.min(lay[c][j], val);
      }
    }
  }
  return lay;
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
  const pts = [];
  for (let a = 0; a < 360; a += 2) {
    if (a > 55 && a < 125) continue; // the neck
    const t = (a * Math.PI) / 180;
    for (let r = 60; r < 330; r++) {
      const x = Math.round(sx / n + Math.cos(t) * r), y = Math.round(sy / n + Math.sin(t) * r);
      if (x < 0 || y < 0 || x >= W || y >= info.height || alpha[y * W + x] < 128) { pts.push([x, y]); break; }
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

// ---- 2b. The relief of a hand-dipped coating, from the How to order photo (pop-06-row-rose.webp, before its recolouring): the
// middle pop's coating inside an ellipse clear of its pearls and its paper case, as brightness at the scale of its dips and lumps
// over that at the scale of the whole pop (1 is the plain curve of the ball). The photo's noise and its stray specks are left out.
const RELIEF = { cx: 1500, cy: 580, ax: 400, ay: 230, popR: 490 }; // the ellipse, and that pop's radius, in the file's pixels
async function dippedRelief() {
  const left = RELIEF.cx - RELIEF.ax, top = RELIEF.cy - RELIEF.ay;
  const { data, info } = await sharp(`${SRC}/pop-06-row-rose.webp`).extract({ left, top, width: 2 * RELIEF.ax, height: 2 * RELIEF.ay }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = info.height, N = W * H;
  const inEll = (x, y) => ((x - RELIEF.ax) / RELIEF.ax) ** 2 + ((y - RELIEF.ay) / RELIEF.ay) ** 2 < 1;
  const Y = new Float32Array(N);
  for (let i = 0; i < N; i++) Y[i] = lum([LUT[data[i * 3]], LUT[data[i * 3 + 1]], LUT[data[i * 3 + 2]]]);
  const loc = gblur(Y, W, H, 6);
  const okb = gblur(Y.map((v, i) => (v < 1.12 * loc[i] && inEll(i % W, (i / W) | 0) ? 1 : 0)), W, H, 2.5);
  const ok = okb.map((v) => (v > 0.97 ? 1 : 0));
  const fit = (sg) => {
    const a = gblur(Y.map((v, i) => v * ok[i]), W, H, sg), b = gblur(ok, W, H, sg);
    return a.map((v, i) => v / Math.max(b[i], 1e-4));
  };
  const near = fit(14), far = fit(80);
  const a = near.map((v, i) => v / far[i]);
  let m = 0, d = 0, n = 0;
  for (let i = 0; i < N; i++) if (ok[i]) { m += a[i]; n++; }
  m /= n;
  for (let i = 0; i < N; i++) if (ok[i]) d += (a[i] - m) ** 2;
  console.log(`relief: the How to order pop's coating, ${n} px; brightness varies by ${(100 * Math.sqrt(d / n)).toFixed(1)}% over its dips and lumps`);
  // a window may be taken from anywhere it lies wholly in the ellipse
  const fits = (x, y, w) => [[x, y], [x + w, y], [x, y + w], [x + w, y + w], [x + w / 2, y], [x + w / 2, y + w], [x, y + w / 2], [x + w, y + w / 2]].every(([px, py]) => inEll(px, py));
  return { W, H, ch: [a.map((v) => v / m)], fits };
}

// A texture over a square of side n, in a ball's own surface coordinates, made of overlapping windows of an exemplar taken from
// the photo at random places (each wholly in the exemplar's clean part), and turned over left to right at random. The windows sit
// on a jittered grid and are blended so that the blend keeps the photo's contrast: each window's departure from 1 is weighted
// by a smooth bump, and the sum divided by the root of the sum of the squared weights. sc is texture pixels per exemplar pixel,
// P the grid's step.
function quilt(ex, n, sc, P, seed) {
  const rand = rng(seed), win = Math.ceil((2 * P) / sc), out = ex.ch.map(() => new Float32Array(n * n));
  const wsq = new Float32Array(n * n).fill(1e-6);
  for (let gy = -P; gy < n; gy += P) for (let gx = -P; gx < n; gx += P) {
    let ox = 0, oy = 0;
    for (let k = 0; k < 200; k++) {
      ox = rand() * (ex.W - win - 1);
      oy = rand() * (ex.H - win - 1);
      if (ex.fits(ox, oy, win)) break;
    }
    const jx = gx + (rand() - 0.5) * 0.5 * P, jy = gy + (rand() - 0.5) * 0.5 * P, flip = rand() < 0.5;
    for (let y = Math.max(0, Math.floor(jy)); y < Math.min(n, jy + 2 * P); y++) for (let x = Math.max(0, Math.floor(jx)); x < Math.min(n, jx + 2 * P); x++) {
      const w = Math.sin((Math.PI * (x - jx)) / (2 * P)) ** 2 * Math.sin((Math.PI * (y - jy)) / (2 * P)) ** 2;
      const sx = ox + (flip ? 2 * P - (x - jx) : x - jx) / sc, sy = oy + (y - jy) / sc;
      ex.ch.forEach((a, c) => (out[c][y * n + x] += w * (bil(a, ex.W, ex.H, sx, sy) - 1)));
      wsq[y * n + x] += w * w;
    }
  }
  return out.map((o) => o.map((v, i) => 1 + v / Math.sqrt(wsq[i])));
}

// ---- 3. The picture.
// A ball's outline is not quite round: its radius wobbles a few per cent round it (seeded), like a hand-rolled pop's, and is a
// little fuller at the bottom, where the coating settles. Its shading follows the outline.
function outline(n) {
  const rand = rng(77 + n * 131), terms = [];
  for (let k = 2; k <= 5; k++) terms.push([k, (0.028 / k) * (0.6 + 0.8 * rand()), rand() * 2 * Math.PI]);
  return (t) => 1 + terms.reduce((s, [k, a, p]) => s + a * Math.cos(k * t + p), 0) + 0.012 * ss(Math.sin(t), 0.4, 1);
}
// light over 0.8 rolls off under 1 instead of clipping (the pale flavours' highlights)
const shoulder = (v) => (v <= 0.8 ? v : 0.8 + 0.2 * (1 - Math.exp(-(v - 0.8) / 0.2)));
// The coating's light at a point of surface normal N (x right, y down, z towards the viewer), linear RGB: base is the flavour's
// colour there as its guide pop shows it, g the real coating's grain, rv its relief, sp its speckles, low how far down the ball.
function coatLight(base, N, g, rv, sp, low) {
  const wrap = Math.max(0, (dot(N, KEY) + 0.3) / 1.3);
  const form = (0.5 + 0.52 * wrap ** 0.8) * (1 - 0.18 * ss(low, 0, 1));
  const bounce = 0.2 * ss(dot(N, BOUNCE), 0.3, 0.95);
  // gloss, from where the coating mirrors the view (Rv): the softbox, soft as on a satin coating, with a small brighter core of
  // its own shape, and a broad sheen round it; all broken up by the grain and the relief
  const Rv = [2 * N[2] * N[0], 2 * N[2] * N[1], 2 * N[2] * N[2] - 1];
  const c3 = dot(Rv, BOX), ax = Math.atan2(dot(Rv, BX), c3), ay = Math.atan2(dot(Rv, BY), c3);
  const hot = Math.exp(-((ax / 0.2) ** 2 + (ay / 0.28) ** 2) / 2);
  const sheen = Math.exp(-(ax * ax + ay * ay) / (2 * 0.55 * 0.55));
  const core = 1 - ss(Math.sqrt(Math.sqrt((ax / 0.07) ** 4 + (ay / 0.11) ** 4)), 0.5, 1.6);
  // a fill card on the right, dim and broad, seen in the coating as a soft lighter band near that edge
  const fillR = ss(dot(Rv, FILL), 0.7, 0.97);
  const grain = Math.max(0.75, Math.min(1.3, lum(g) ** 5)); // the gloss shows the coating's grain far more than its colour does
  const spec = ((0.13 * hot + 0.06 * sheen + 0.07 * core) * grain + 0.04 * fillR) * rv ** 1.3;
  // in shade the coating's colour deepens (light that goes into it comes back out more coloured)
  const d0 = base.map((c, ch) => c * g[ch] * rv ** 0.5 * sp[ch]), y0 = Math.max(lum(d0), 1e-5), sat = 1 + 0.5 * (1 - Math.min(1, form));
  return d0.map((c) => y0 * (c / y0) ** sat * (form + bounce) + spec);
}

async function render(file, sc, headlineShade, SPK, shades, REL) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const W = info.width, H = Math.min(info.height, Math.round(BOTTOM * sc)), N = W * H;
  const L = new Float32Array(N * 4); // linear, premultiplied; starts empty (transparent)
  const ballOf = (id) => BALLS.find((b) => b.id === id);
  const axis = (st) => [(st.l[0] + st.r[0]) / 2, (st.l[1] + st.r[1]) / 2]; // the stick's centre line, x = k y + c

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

  // Depth of field: the back row a little out of focus, as in a photograph focused on the front pair. Once the last ball of a row
  // is in, what lies round that row's balls is blurred (premultiplied, so their edges soften into the dark too), feathered off at
  // the edge. The rows in front are drawn over it, sharp.
  const defocus = (row, sigma) => {
    const pad = 3 * sigma + 4;
    const bx0 = Math.max(0, Math.floor(Math.min(...row.map((b) => (b.x - 1.06 * b.r) * sc)) - pad)), bx1 = Math.min(W - 1, Math.ceil(Math.max(...row.map((b) => (b.x + 1.06 * b.r) * sc)) + pad));
    const by0 = Math.max(0, Math.floor(Math.min(...row.map((b) => (b.y - 1.06 * b.r) * sc)) - pad)), by1 = Math.min(H - 1, Math.ceil(Math.max(...row.map((b) => (b.y + 1.06 * b.r) * sc)) + pad));
    const bw = bx1 - bx0 + 1, bh = by1 - by0 + 1;
    const m = new Float32Array(bw * bh);
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      const X = x + bx0 + 0.5, Y = y + by0 + 0.5;
      m[y * bw + x] = Math.max(...row.map((b) => 1 - ss(Math.hypot(X - b.x * sc, Y - b.y * sc) - 1.05 * b.r * sc, sigma, 3 * sigma)));
    }
    for (let c = 0; c < 4; c++) {
      const ch = new Float32Array(bw * bh);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) ch[y * bw + x] = L[((y + by0) * W + x + bx0) * 4 + c];
      const bl = gblur(ch, bw, bh, sigma);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const k = m[y * bw + x], i = ((y + by0) * W + x + bx0) * 4 + c;
        L[i] = L[i] * (1 - k) + bl[y * bw + x] * k;
      }
    }
  };
  const drawBall = (b, n) => {
    const shade = shades[b.flavour], dim = (x) => (shadeX && b.id === 'E' ? shadeX[x] : 1);
    const cx = b.x * sc, cy = b.y * sc, r = b.r * sc, soft = 0.14 * r, fr = outline(n);
    const x0 = Math.max(0, Math.floor(cx - r * 1.05 - 3 * soft)), x1 = Math.min(W - 1, Math.ceil(cx + r * 1.05 + 3 * soft));
    const y0 = Math.max(0, Math.floor(cy - r * 1.05 - 3 * soft)), y1 = Math.min(H - 1, Math.ceil(cy + r * 1.05 + 3 * soft));
    // its shadow on what is behind it: a soft dark rim where it nearly touches, and a shadow cast down and to the right, away
    // from the key
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy) - r * fr(Math.atan2(dy, dx));
      const contact = 1 - ss(d, -0.02 * r, 0.16 * r);
      const cast = 1 - ss(Math.hypot(dx - 0.05 * r, dy - 0.08 * r) - r, -soft, 1.6 * soft);
      if (contact <= 0 && cast <= 0) continue;
      const i = (y * W + x) * 4, k = (1 - 0.4 * contact) * (1 - 0.6 * cast);
      L[i] *= k; L[i + 1] *= k; L[i + 2] *= k;
    }
    // The ball. The guide's colour is trusted to 0.96 of the radius; past that it keeps the colour there, darkening to the edge.
    // Its grain and relief are laid on its surface: a texture point at arc length s from the middle shows at sin s, so both
    // narrow towards the rim.
    const sw = x1 - x0 + 1, spk = speckles(SPK, b, n, sc, x0, y0, sw, y1 - y0 + 1);
    const half = Math.ceil((Math.PI / 2) * r + 2), tn = 2 * half;
    const rel = quilt(REL, tn, r / RELIEF.popR, 0.3 * r, 900 + n * 53)[0], grain = quilt(SPK.grain, tn, r / SPK.R, 0.12 * r, 300 + n * 71);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, dist = Math.hypot(dx, dy), Rl = r * fr(Math.atan2(dy, dx));
      const cov = Math.min(1, Math.max(0, Rl - dist + 0.5));
      if (cov <= 0) continue;
      const u = dx / Rl, v = dy / Rl, rho = Math.min(0.999, Math.hypot(u, v)), k = rho > 0.96 ? 0.96 / rho : 1;
      const nz = Math.sqrt(1 - rho * rho), Nn = [u, v, nz];
      const base = shade(-u * k, v * k);
      const arc = rho > 1e-4 ? Math.asin(rho) / rho : 1, tx = half + u * arc * r, ty = half + v * arc * r;
      const g = grain.map((a) => bil(a, tn, tn, tx, ty)), rv = bil(rel, tn, tn, tx, ty);
      const j = (y - y0) * sw + (x - x0), f = b.k * (1 - 0.25 * ss(rho, 0.96, 1)) * dim(x), i = (y * W + x) * 4;
      const c = coatLight(base, Nn, g, rv, [spk[0][j], spk[1][j], spk[2][j]], v);
      for (let ch = 0; ch < 3; ch++) L[i + ch] = L[i + ch] * (1 - cov) + shoulder(c[ch] * f) * cov;
      L[i + 3] = L[i + 3] * (1 - cov) + cov;
    }
    // The collar: from under the ball the coating runs a quarter of its radius down the stick, flaring out to meet the ball
    // and narrowing to a thin, not quite level edge on the stick. Its outline is measured across the stick (q) and along it
    // (t, down), in the pixels of the wide file: the flare's width falls off with the distance below the ball's surface at that q,
    // so it meets the ball on both sides even where the stick goes in off-centre. It is lit as the ball is, as a cylinder that
    // faces a little downwards where it flares, in the ball's shadow at the top.
    const stk = STICKS.find((t) => t.ball === b.id);
    if (!stk) return;
    const [kc, cc] = axis(stk), hw = (stk.r[1] - stk.l[1] + (stk.r[0] - stk.l[0]) * 900) / 2 + 3, cosA = 1 / Math.sqrt(1 + kc * kc);
    const toQT = (x, y) => [(x - cc - kc * y) * cosA, (kc * (x - cc) + y) * cosA];
    const [qc, tc] = toQT(b.x, b.y);
    const t0 = (q) => tc + Math.sqrt(Math.max(0, b.r * b.r - (q - qc) ** 2)) - 0.03 * b.r; // the ball's underside (a little inside)
    const A = 0.15 * b.r, tau = 0.065 * b.r, Lc = 0.25 * b.r, tEnd0 = t0(0) + 0.03 * b.r + Lc;
    const wq = (q, t) => hw * 1.06 + A * Math.exp(-Math.max(0, t - t0(q)) / tau);
    const ext = (hw * 1.06 + A + 4) / cosA;
    for (let Y0 = Math.floor((b.y + 0.6 * b.r) * sc); Y0 <= Math.ceil((tEnd0 / cosA + 0.1 * b.r) * sc) && Y0 < H; Y0++) {
      const yc = (Y0 + 0.5) / sc, xa = kc * yc + cc;
      for (let X = Math.max(0, Math.floor((xa - ext) * sc)); X <= Math.min(W - 1, Math.ceil((xa + ext) * sc)); X++) {
        const [q, t] = toQT((X + 0.5) / sc, yc);
        if (t < t0(q) - 0.02 * b.r) continue;
        const w = wq(q, t), tEnd = tEnd0 + Lc * 0.1 * (Math.sin((1.6 * q) / w + b.x) - 1); // its lower edge, not quite level
        const dX = X + 0.5 - cx, dY = Y0 + 0.5 - cy, dBall = Math.hypot(dX, dY) - r * fr(Math.atan2(dY, dX));
        const covU = Math.max(Math.min(1, Math.max(0, 0.5 - Math.max(Math.abs(q) - w, t - tEnd) * sc)), Math.min(1, Math.max(0, 0.5 - dBall)));
        // what it covers beyond what the ball already does
        const covB = Math.min(1, Math.max(0, 0.5 - dBall)), cov = (covU - covB) / Math.max(1e-3, 1 - covB);
        if (cov <= 0.002) continue;
        const sN = Math.max(-1, Math.min(1, q / w)), down = 0.6 * Math.exp(-Math.max(0, t - t0(q)) / tau);
        const Nn = norm3([sN * Math.cos(down), Math.sin(down), Math.sqrt(Math.max(0, 1 - sN * sN)) * Math.cos(down)]);
        const g = grain.map((a2) => bil(a2, tn, tn, half + (q - qc) * sc, 2 * half - 1 - (t - t0(q)) * sc));
        const c = coatLight(shade(-0.7 * sN, 0.6), Nn, g, 1, [1, 1, 1], 0.6), f = b.k * (0.55 + 0.45 * ss(t, t0(q), tEnd0)) * dim(X);
        const i = (Y0 * W + X) * 4;
        for (let ch = 0; ch < 3; ch++) L[i + ch] = L[i + ch] * (1 - cov) + shoulder(c[ch] * f) * cov;
        L[i + 3] = L[i + 3] * (1 - cov) + cov;
      }
    }
  };
  let row = [];
  BALLS.forEach((b, n) => {
    drawBall(b, n);
    row.push(b);
    if (BALLS[n + 1]?.focus !== b.focus) {
      if (b.focus) defocus(row, b.focus * sc);
      row = [];
    }
  });

  // back to sRGB, over the untouched rest
  const out = Buffer.from(data);
  for (let i = 0; i < N; i++) {
    const a = L[i * 4 + 3];
    out[i * 4 + 3] = Math.round(a * 255);
    for (let c = 0; c < 3; c++) out[i * 4 + c] = a > 0 ? toS(L[i * 4 + c] / a) : 0;
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } }).png().toBuffer();
}

const SPK = await sourcePhoto();
const gOutline = await guideOutline();
const shades = {};
for (const f of new Set(BALLS.map((b) => b.flavour))) shades[f] = await guideShade(f, gOutline);
const REL = await dippedRelief();
const cut = await render(`${SRC}/pop-06-hero-vase-cut.webp`, 1, true, SPK, shades, REL);
const lit = await render(`${SRC}/pop-06-hero-vase-cut-lit-1200.webp`, 1200 / 1760, false, SPK, shades, REL);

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
