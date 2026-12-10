// Makes the pictures of "Create your box" (#33 slice 3; the look is #26's): everything the browser layers into a filled box.
//
//   node scripts/box-pops.mjs        writes public/img/box-* and lib/box-art.ts
//   ONLY=12,14 node scripts/box-pops.mjs    just those boxes, for trying things (see the run at the end)
//   POPS_ONLY=/some/folder node scripts/box-pops.mjs    just the pops, as lossless PNGs in that folder, to look at
//   KEEP_BOXES=1 node scripts/box-pops.mjs    just the pops, written and put in lib/box-art.ts; the boxes kept as they are (no Blender)
//   FLAVOURS=a,b,... with any of these: those flavour ids instead of dictionaries/types.ts's
//
// What it writes (public/img; every name carries a hash of the file, since /img is cached for a year):
//   box-<n>-<hash>.webp          the empty box of n (any even number from 6 to 24, BOXES: a grid or a honeycomb) seen straight
//                                down, with its soft shadow on the page, transparent elsewhere. A Blender render
//                                (scripts/box-picture.py); the shadow is drawn here.
// and per box, the two layers of its one pop look (#52: every slot shows the same round pop, whatever its shape; each from the
// same scene with a probe ball in one slot):
//   box-<n>-shadow-<hash>.webp   the shadow a pop casts into and around its hole: black with alpha, half size (it is soft).
//                                Measured as the box rendered with an invisible ball in one slot, divided by the empty box.
//   box-<n>-rim-<hash>.webp      the hole's lip as it looks with a pop in it, laid OVER the pop: the insert's edge hides the rim
//                                of the ball all round, its cut edge catching the light as on an empty hole, with the contact
//                                shadow where the ball goes in. From the same scene: the empty box's lip, the board with the
//                                unseen ball's shadow, and a white ball with and without the box.
//   box-pop-<flavour>-<0-4>-<hash>.webp     one top-down pop per flavour and speckle variant, drawn by the hero's renderer.
// and lib/box-art.ts: per box the picture's size, where the box and its opening are in it, the ball, hole and clip radii, every
// slot centre, the speckle variant of each slot and its two layers; the pop files; the per-slot size table (+-2%).
//
// How the page lays a box out (all in percentages of the picture, so it scales smoothly): a wrapper the size of the box itself
// (box: [x0, y0, x1, y1] in the picture), the picture hung over it; then three layers, each centred on the filled slots' centres:
// ALL the shadows, then ALL the pops (2 * ballR * popSide / popBall wide, CSS `scale` from slotScale), then ALL the rims. Not
// slot by slot: a pop's shadow reaches its neighbours, so every shadow goes under every pop. Empty slots get none, and show the
// empty hole. The full rules are written into lib/box-art.ts's header.
//
// Until the pop shapes (#58) the box drew three pop sizes, a Mini sunk loose in its hole and a Large resting on the lip with its
// own rim and cast layers; those went with the box's one look (docs/adr/0001). scripts/box-picture.py still takes their settings
// (pop, depth, the catch pass), unused here.
//
// The pops: the hero's renderer, copied (the block marked COPIED below, unchanged) from scripts/hero-bouquet.mjs on
// feat/hero-smooth (PR #19, commit c539b09), so this script does not depend on that branch. Each flavour's colour and light are
// fitted from its pop in the guide (public/img/pop-flavour-*-cut.webp), and its speckles are real ones cut out of the guide's
// source photo (design/assets/img/pop-flavour-source-crop.jpg) and scattered afresh. The guide's pops are lit from the right, as
// seen from the front; here the fitted light is turned about the view axis so it comes from the upper left, where the box's sun
// is (LIGHT, the same as box-picture.py's), and a faint satin sheen and a little darkening towards the edge are added. Per variant
// the speckles are a new scatter, turned by SPECKLE_TURN (drawn turned, so the light stays put), and the coating a shade lighter
// or darker (TONE).
//
// Needs:
//   - Blender 4.2 LTS: the portable Linux tarball (download.blender.org/release/Blender4.2/blender-4.2.23-linux-x64.tar.xz)
//     unpacked into ~/.local/opt (no sudo). BLENDER=/path/to/blender if it is elsewhere. Cycles on the CPU.
//   - unzip, and the card texture, ambientCG Paper001 (2K JPG, CC0 1.0: https://ambientcg.com/view?id=Paper001,
//     https://docs.ambientcg.com/license/), downloaded on the first run into $TMPDIR/box-pops-tex and checked against its hash.
// Blender's renders are kept in $TMPDIR/box-pops-work, named by a hash of their settings, of scripts/box-picture.py and of the
// Blender version, so they are redone only when one of those changes (RERENDER=1 redoes them anyway). From scratch it takes about
// 80 minutes on 4 cores with the old pop sizes' ten renders a box; it is four now (the box picture and the shadow pass, the slow
// ones, among them), so less.
// Reproducing: Blender's denoiser isn't bit-exact from run to run (a value here and there is 1/65535 off), so a fresh render can
// come out a level different in a few pixels of any picture. A new file whose pixels are all within 2 levels of the one already
// committed for its role keeps the committed file and its name; only real changes get new files. The old files of a role are
// removed at the end, after everything is written.
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const SRC = 'design/assets/img';
const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = 'public/img';
const LIB = 'lib/box-art.ts';
const SCENE = 'scripts/box-picture.py';
const WORK = join(tmpdir(), 'box-pops-work');
const TEX = join(tmpdir(), 'box-pops-tex');
const BLENDER = process.env.BLENDER || join(homedir(), '.local/opt/blender-4.2.23-linux-x64/blender');
const TEX_ZIP = { url: 'https://ambientcg.com/get?file=Paper001_2K-JPG.zip', sha256: '21b3b955d9cd8bd6c83ebac6a71f7dcbaea819d28b6a0f82a1a3805f67793dcb' };
// the flavours in the guide's order, as dictionaries/types.ts lists them
// (FLAVOURS=a,b,... overrides it, for a branch where the art runs ahead of the dictionaries)
const FLAVOURS = process.env.FLAVOURS ? process.env.FLAVOURS.split(',')
  : JSON.parse(readFileSync('dictionaries/types.ts', 'utf8').match(/flavourIds = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const VARIANTS = 5;                         // see popVariant in lib/box-art.ts: no two pops near each other share a picture
const SPECKLE_TURN = [0, 72, 144, 216, 288]; // degrees, per variant
const TONE = [1, 0.97, 1.03, 0.985, 1.015];  // the coating's brightness, per variant
const POP_D = 380;                  // px across: a pop is up to about 150 css px, so 2x DPR (round 3: 256 was soft on a retina)
const MIRROR_BLEND = 0.3;           // how wide the pops' two halves are blended across the light's axis (see pop)
const POP_WEBP = { quality: 86, alphaQuality: 90, smartSubsample: true, effort: 6 }; // the pops' WebP: high enough, with sharp
// YUV, that the smooth coating keeps no blocks or streaks (78 left them in the saturated reds)
const POP_PAD = 2;                  // transparent margin round the ball
const LIGHT = { el: 50, az: 125 };  // the sun, degrees: elevation, and azimuth from right towards the top of the picture
const SHEEN = { k: 0.06, p: 10 };   // the pops' satin sheen: strength (linear) and spread
const SHEEN_K = { brownie: 0.1 };   // per flavour, where it differs: the dark brownie needs more to read as glossy fudge
// Every box: its rows' lengths, top first, slots numbered row by row from the top left. A grid where the rows are as long; a
// honeycomb (stagger) where they alternate, each row centred and the rows closer together, every hole as far from its six
// neighbours as along a row: 14 and 22 don't make a landscape grid (7x2, 11x2 are too long, a 16 of 4x4 is square), and a
// honeycomb reads as an insert made for that count, not a bigger box with holes missing.
const BOXES = {
  6: { rows: [3, 3] },
  8: { rows: [4, 4] },
  10: { rows: [5, 5] },
  12: { rows: [4, 4, 4] },
  14: { rows: [5, 4, 5], stagger: true },
  16: { rows: [5, 6, 5], stagger: true },
  18: { rows: [6, 6, 6] },
  20: { rows: [5, 5, 5, 5] },
  22: { rows: [6, 5, 6, 5], stagger: true },
  24: { rows: [6, 6, 6, 6] },
};
// The box picture's width (box + room for its shadow), by the box's own width in cm: through 1100 px for a box 3 wide, 1400 for 4
// and 1900 for 6 (2x #25's largest boxes), in a straight line between. The geometry is box-picture.py's.
const BOX_CM = (cols) => cols * (4 / 0.9) + (cols - 1) * 0.26 + 2 * 0.36 + 2 * 0.6;
const WIDTH_AT = [[BOX_CM(3), 1100], [BOX_CM(4), 1400], [BOX_CM(6), 1900]];
function pictureWidth(cols) {
  const w = BOX_CM(cols), k = w < WIDTH_AT[1][0] ? 0 : 1, [[a, pa], [b, pb]] = [WIDTH_AT[k], WIDTH_AT[k + 1]];
  return Math.round(pa + ((w - a) / (b - a)) * (pb - pa));
}
// The slot the shadows and rims are measured in: the middle of the second row where there are three rows or more (inside the
// insert, holes all round), else of the first (its shadow falls on the board towards the second)
function probeSlot(rows) {
  const r = rows.length >= 3 ? 1 : 0;
  return rows.slice(0, r).reduce((t, n) => t + n, 0) + Math.floor((rows[r] - 1) / 2);
}
// The pop's ball, by its radius over the slot's (box-picture.py's `pop`): 1, pushed into its hole with the lip over its edge (its
// ball_z).
const POP_K = 1;
const SHADOW_HALF = 2.6;                       // the shadow image reaches 2.6 pop radii each way
const RIM_HALF = 1.1;                          // the rim image 1.1
const POP_CLIP = 0.97;                         // a pop is clipped under the middle of the lip (see BoxArt.clipR)
const LIP_BEVEL = 0.12;                        // cm: the rounded lip of each hole (BEV in box-picture.py)

// ---------------------------------------------------------------- COPIED from scripts/hero-bouquet.mjs (PR #19), unchanged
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

// ---- 1. The speckles, cut out of the guide's source photo (the white pop on the cup rim).
async function speckleStamps() {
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
  console.log(`speckles: ${stamps.length} cut out of the source ball (r ${R.toFixed(0)} px), ${(stamps.length / area).toFixed(1)} per R^2 of surface`);
  return { R, density: stamps.length / area, stamps };
}

// How a flavour's speckles differ from the photo's (as the guide's pops, scripts/flavour-pops.mjs): funfetti's are sprinkles, each
// stamp tinted as a whole one colour of SPRINKLES (sRGB, by lot), drawn larger and more of them; oreo's are cookie crumbs, near
// black, larger and more; on the brown coatings (grey) they are only darker coating, as the photo's red-brown reads as rust there.
// grow: drawn that much larger; more: that many times as many; colour: what a speck's darkest part becomes, as a ratio to the
// coating (sprinkles: their colour over a white coating; crumbs: near black)
const SPRINKLES = [[244, 92, 150], [252, 206, 48], [72, 170, 236], [88, 210, 160], [250, 128, 44], [244, 92, 150], [252, 206, 48], [72, 170, 236], [160, 112, 226]];
const SPECKLE_STYLE = {
  funfetti: { grow: 1.35, more: 1.5, sprinkles: true },
  oreo: { grow: 1.45, more: 1.6, crumb: 0.035 },
  cocoa: { grey: 0.7 },
  brownie: { grey: 1 },
};
function styleStamp(st, style, rand) {
  if (!style) return st;
  const N = st.w * st.h, px = new Float32Array(N * 3);
  const tint = style.sprinkles ? SPRINKLES[Math.floor(rand() * SPRINKLES.length)].map((v) => Math.min(1.04, LUT[v] / 0.9)) : null;
  for (let i = 0; i < N; i++) {
    const c = [st.px[i * 3], st.px[i * 3 + 1], st.px[i * 3 + 2]], d = 1 - lum(c);
    for (let ch = 0; ch < 3; ch++) {
      if (tint) px[i * 3 + ch] = 1 + (tint[ch] - 1) * ss(d, 0.03, 0.22);
      else if (style.crumb) px[i * 3 + ch] = 1 + (style.crumb - 1) * ss(d, 0.04, 0.2);
      else px[i * 3 + ch] = c[ch] + (1 - d - c[ch]) * style.grey;
    }
  }
  return { w: st.w, h: st.h, px };
}

// A ball's speckles: stamps scattered evenly over its front half, at the source's density, each turned and flipped at random and
// squeezed where the surface turns away. The layer over the box (x0, y0, w, h); 1 is coating. style: SPECKLE_STYLE's, or none.
function speckles(SPK, b, n, sc, x0, y0, w, h, style) {
  const lay = [0, 1, 2].map(() => new Float32Array(w * h).fill(1));
  const rand = rng(1000 + n * 7919), r = b.r * sc, cx = b.x * sc, cy = b.y * sc, s = (r / SPK.R) * (style?.grow ?? 1);
  const count = Math.round(SPK.density * 2 * Math.PI * (style?.more ?? 1));
  for (let k = 0; k < count; k++) {
    const nz = rand(), az = rand() * 2 * Math.PI, st = styleStamp(SPK.stamps[Math.floor(rand() * SPK.stamps.length)], style, rand);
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
// The brownie's coating is dark and its grain, in linear light, a wider share of it: within the usual +-10% of the fit only a
// quarter of its coating counted, and the fit wandered (blotches, a black crescent on the shaded side). Its band is wider.
const DARK = new Set(); // see guideShade
// The brownie's coating is dark, its grain a wide share of it in linear light, and its guide pop carries a drawn gloss: a fit of
// its own wandered (blotches, a black crescent on the shaded side). It takes the cocoa's light instead, scaled per channel by the
// two guide pops' mean coating colours (BORROW_GAIN on top).
const BORROW = { brownie: 'cocoa' }, BORROW_GAIN = { brownie: 1 };
async function guideMean(id, { cx, cy, R }) {
  const { data, info } = await sharp(`public/img/pop-flavour-${id}-cut.webp`).flatten({ background: PAGE }).raw().toBuffer({ resolveWithObject: true });
  const m = [0, 0, 0];
  let n = 0;
  for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
    const u = (x + 0.5 - cx) / R, v = (y + 0.5 - cy) / R;
    if (Math.hypot(u, v) > 0.8 || DARK.has(y * info.width + x)) continue;
    const i = (y * info.width + x) * 3;
    for (let c = 0; c < 3; c++) m[c] += LUT[data[i + c]];
    n++;
  }
  return m.map((v) => v / n);
}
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
    if (DARK.has(y * info.width + x)) continue;
    px.push({ c: [LUT[data[i]], LUT[data[i + 1]], LUT[data[i + 2]]], f: phi(u, v), w: 1, at: y * info.width + x });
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
  // the palest pop's drizzle and speckles (darker than its fit) are where every pop's are, as they are one photo: left out of the
  // others' fits, where they are not always darker than the band (the brownie's drizzle)
  if (id === 'vanilla') for (const p of px) { const r = lum(p.c) / Math.max(lum(coef.map((k) => k.reduce((t, v, j) => t + v * p.f[j], 0))), 1e-4); if (r < 0.9) DARK.add(p.at); }
  console.log(`${id}: lighting fitted over ${Math.round((100 * px.filter((p) => p.w).length) / px.length)}% of the guide pop's coating`);
  return (u, v) => {
    const f = phi(u, v);
    return coef.map((k) => Math.max(0, k.reduce((t, c, j) => t + c * f[j], 0)));
  };
}
// ---------------------------------------------------------------- end of COPIED

const sha = (buf, n = 8) => createHash('sha256').update(buf).digest('hex').slice(0, n);
const rad = (d) => (d * Math.PI) / 180;
// the sun's direction in the picture's frame: x right, y down, z towards the camera
const SUN = [Math.cos(rad(LIGHT.el)) * Math.cos(rad(LIGHT.az)), -Math.cos(rad(LIGHT.el)) * Math.sin(rad(LIGHT.az)), Math.sin(rad(LIGHT.el))];

// ---- Writing files. Each role (box-12-rim-, box-pop-oreo-2-, ...) has one file. A new one within 2 levels of the committed one
// keeps the committed file (see Reproducing above); anything of a role not written this run is removed at the end.
// (any flavour's pops, so a flavour that is gone takes its pictures with it)
const MINE = /^box-(?:\d+(?:-shadow|-rim)?|pop-[a-z]+-[0-4])-[0-9a-f]{8}\.webp$/;
const before = readdirSync(OUT).filter((f) => MINE.test(f));
const keep = new Set();
let sameAsBefore = 0;
async function close(file, buf) {
  const a = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const b = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  if (a.info.width !== b.info.width || a.info.height !== b.info.height) return false;
  for (let i = 0; i < a.data.length; i++) if (Math.abs(a.data[i] - b.data[i]) > 2) return false;
  return true;
}
async function emit(role, buf) {
  const old = before.find((f) => f.startsWith(role) && /^[0-9a-f]{8}\.webp$/.test(f.slice(role.length)));
  if (old && (await close(`${OUT}/${old}`, buf))) {
    keep.add(old);
    sameAsBefore++;
    return { src: `/img/${old}`, bytes: readFileSync(`${OUT}/${old}`).length };
  }
  const name = `${role}${sha(buf)}.webp`;
  writeFileSync(`${OUT}/${name}`, buf);
  keep.add(name);
  return { src: `/img/${name}`, bytes: buf.length };
}

// ---- 1. The pops: a ball drawn as the hero draws one (render()'s ball loop), alone on a transparent square, with the guide's light
// turned to the upper left, a satin sheen, and its speckles turned.
// Where a guide pop's light comes from, as an angle in the picture: the brightness-weighted mean direction over its face
function lightAngle(shade) {
  let mean = 0, n = 0;
  const pts = [];
  for (let v = -0.95; v <= 0.95; v += 0.05) for (let u = -0.95; u <= 0.95; u += 0.05) {
    if (u * u + v * v > 0.9) continue;
    const L = lum(shade(u, v));
    pts.push([u, v, L]);
    mean += L;
    n++;
  }
  mean /= n;
  let x = 0, y = 0;
  for (const [u, v, L] of pts) { x += (L - mean) * u; y += (L - mean) * v; }
  return Math.atan2(y, x);
}

function pop(SPK, shade, guide, turnLight, n, turn, tone, style, sheenK = SHEEN.k) {
  const S = POP_D + 2 * POP_PAD, r = POP_D / 2, c0 = S / 2;
  const spk = speckles(SPK, { x: c0, y: c0, r }, n, 1, 0, 0, S, S, style);
  const cs = Math.cos(rad(turn)), sn = Math.sin(rad(turn)), cl = Math.cos(turnLight), sl = Math.sin(turnLight);
  const hl = Math.hypot(SUN[0], SUN[1], SUN[2] + 1), H = [SUN[0] / hl, SUN[1] / hl, (SUN[2] + 1) / hl]; // halfway to the camera
  // the speckle layer, read turned about the ball's centre (bilinear; 1, no speckle, off the edge)
  const at = (ch, fx, fy) => {
    const ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    const g = (X, Y) => (X < 0 || Y < 0 || X >= S || Y >= S ? 1 : spk[ch][Y * S + X]);
    return (1 - ty) * ((1 - tx) * g(ix, iy) + tx * g(ix + 1, iy)) + ty * ((1 - tx) * g(ix, iy + 1) + tx * g(ix + 1, iy + 1));
  };
  const out = Buffer.alloc(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const cov = Math.min(1, Math.max(0, r - Math.hypot(x + 0.5 - c0, y + 0.5 - c0) + 0.5));
    if (cov <= 0) continue;
    const u = (x + 0.5 - c0) / r, v = (y + 0.5 - c0) / r, rho = Math.min(0.999, Math.hypot(u, v)), k = rho > 0.96 ? 0.96 / rho : 1;
    const dx = x + 0.5 - c0, dy = y + 0.5 - c0, sx = c0 + cs * dx + sn * dy - 0.5, sy = c0 - sn * dx + cs * dy - 0.5;
    // the guide's colour for this surface direction once the light is turned: read the fit at the direction turned the other way
    let gu = u * k * cl - v * k * sl, gv = u * k * sl + v * k * cl;
    // the fit is good over the guide pop's upper half; its lower half has the neck and stick (left out of the fit), so there the
    // colour is read at the mirror image across the light's axis (a ball's shading is symmetric about it). Blended across the axis
    // over MIRROR_BLEND (a hard switch left a crease along it, where the two halves' slopes meet)
    const ax = Math.cos(guide), ay = Math.sin(guide), dot = gu * ax + gv * ay, mu = 2 * dot * ax - gu, mv = 2 * dot * ay - gv;
    const t = ss(gv - mv, -MIRROR_BLEND, MIRROR_BLEND), c0s = shade(gu, gv), c1s = shade(mu, mv);
    const nz = Math.sqrt(Math.max(0, 1 - u * u - v * v));
    const spec = sheenK * Math.max(0, u * H[0] + v * H[1] + nz * H[2]) ** SHEEN.p;
    const c = c0s.map((a, ch) => a + (c1s[ch] - a) * t), j = y * S + x;
    const f = tone * (1 - 0.25 * ss(rho, 0.96, 1)) * (1 - 0.14 * ss(rho, 0.5, 1));
    for (let ch = 0; ch < 3; ch++) out[j * 4 + ch] = toS(c[ch] * at(ch, sx, sy) * f + spec);
    out[j * 4 + 3] = Math.round(cov * 255);
  }
  return sharp(out, { raw: { width: S, height: S, channels: 4 } });
}

async function makePops() {
  const SPK = await speckleStamps();
  const outline = await guideOutline();
  const shades = {};
  for (const f of ['vanilla', ...FLAVOURS.filter((f) => f !== 'vanilla' && !BORROW[f])]) shades[f] = await guideShade(f, outline);
  for (const f of FLAVOURS.filter((f) => BORROW[f])) {
    const [a, b] = [await guideMean(f, outline), await guideMean(BORROW[f], outline)], k = a.map((v, c) => (BORROW_GAIN[f] * v) / b[c]);
    const from = shades[BORROW[f]];
    shades[f] = (u, v) => from(u, v).map((c, ch) => c * k[ch]);
    console.log(`${f}: the light of ${BORROW[f]}, times ${k.map((v) => v.toFixed(3))}`);
  }
  // all six guide pops are one photo under one light: turn them all by the same angle (the mean over the six)
  const angles = FLAVOURS.map((f) => lightAngle(shades[f]));
  const guide = Math.atan2(angles.reduce((t, a) => t + Math.sin(a), 0), angles.reduce((t, a) => t + Math.cos(a), 0));
  const turnLight = guide - Math.atan2(SUN[1], SUN[0]);
  console.log(`guide light from ${((guide * 180) / Math.PI).toFixed(0)} deg in the picture, the box's from ` +
    `${((Math.atan2(SUN[1], SUN[0]) * 180) / Math.PI).toFixed(0)} deg: turned by ${((turnLight * 180) / Math.PI).toFixed(0)} deg`);
  const files = {};
  let bytes = 0;
  for (const f of FLAVOURS) {
    files[f] = [];
    for (let v = 0; v < VARIANTS; v++) {
      const img = pop(SPK, shades[f], guide, turnLight, FLAVOURS.indexOf(f) * 10 + v, SPECKLE_TURN[v], TONE[v], SPECKLE_STYLE[f], SHEEN_K[f]);
      if (process.env.POPS_ONLY) {   // POPS_ONLY=<folder>: each pop as a lossless PNG there, to look at; nothing else is made
        await img.png().toFile(`${process.env.POPS_ONLY}/${f}-${v}.png`);
        continue;
      }
      const buf = await img.webp(POP_WEBP).toBuffer();
      const e = await emit(`box-pop-${f}-${v}-`, buf);
      files[f].push(e.src);
      bytes += e.bytes;
      console.log(`pop ${f} ${v}: ${POP_D + 2 * POP_PAD} px, ${(e.bytes / 1024).toFixed(1)} KB`);
    }
  }
  return { files, bytes };
}

// ---- 2. The boxes.
async function textures() {
  if (existsSync(`${TEX}/Paper001/Paper001_2K-JPG_Color.jpg`)) return;
  mkdirSync(`${TEX}/Paper001`, { recursive: true });
  const res = await fetch(TEX_ZIP.url);
  if (!res.ok) throw new Error(`ambientCG Paper001: ${res.status}`);
  const zip = Buffer.from(await res.arrayBuffer());
  if (sha(zip, 64) !== TEX_ZIP.sha256) throw new Error('ambientCG Paper001: the download is not the file these pictures were made with');
  writeFileSync(`${TEX}/Paper001.zip`, zip);
  execFileSync('unzip', ['-oq', `${TEX}/Paper001.zip`, '-d', `${TEX}/Paper001`]);
}

// One Blender picture, cached under a hash of its settings, the scene script and the Blender version
let blenderVersion;
function blender(cfg) {
  blenderVersion ??= execFileSync(BLENDER, ['--version']).toString().split('\n')[0];
  const key = sha(JSON.stringify(cfg) + readFileSync(SCENE, 'utf8') + TEX_ZIP.sha256 + blenderVersion, 16);
  const out = resolve(`${WORK}/${key}.png`), json = out.replace(/\.png$/, '.json');
  if (process.env.RERENDER || !existsSync(out) || !existsSync(json)) {
    // up to three tries: on a busy machine the kernel may kill Blender for memory (SIGKILL), which says nothing of the scene
    for (let tries = 1; ; tries++) {
      try {
        execFileSync(BLENDER, ['--background', '--factory-startup', '--python', SCENE, '--', JSON.stringify({ ...cfg, out, tex: TEX })], {
          stdio: ['ignore', 'ignore', 'inherit'],
        });
        break;
      } catch (e) {
        if (e.signal !== 'SIGKILL' || tries === 3) throw e;
        console.log(`Blender was killed (out of memory?): trying again (${cfg.pass})`);
      }
    }
  }
  return { file: out, meta: JSON.parse(readFileSync(json, 'utf8')) };
}

// 16-bit RGBA as linear RGB, luminance and alpha
async function linear16(file) {
  const { data, info } = await sharp(file).toColourspace('rgb16').raw({ depth: 'ushort' }).toBuffer({ resolveWithObject: true });
  const px = new Uint16Array(data.buffer, data.byteOffset, data.length / 2), N = info.width * info.height;
  const toL = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const C = [0, 1, 2].map(() => new Float32Array(N)), Y = new Float32Array(N), A = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    for (let c = 0; c < 3; c++) C[c][i] = toL(px[i * 4 + c] / 65535);
    Y[i] = 0.2126 * C[0][i] + 0.7152 * C[1][i] + 0.0722 * C[2][i];
    A[i] = px[i * 4 + 3] / 65535;
  }
  return { C, Y, A, W: info.width, H: info.height };
}
// bilinear read of a linear16 picture's channel
const sample = (P, arr, x, y) => {
  const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5), tx = x - 0.5 - ix, ty = y - 0.5 - iy;
  const g = (X, Y) => arr[Math.min(P.H - 1, Math.max(0, Y)) * P.W + Math.min(P.W - 1, Math.max(0, X))];
  return (1 - ty) * ((1 - tx) * g(ix, iy) + tx * g(ix + 1, iy)) + ty * ((1 - tx) * g(ix, iy + 1) + tx * g(ix + 1, iy + 1));
};

// The box's shadow on the page: the box's outline blurred wide and a little low and to the right, plus a tight contact shadow
// all round. Drawn rather than rendered: a sun's shadow of a deep box read as a hard slab.
async function tableShadow(alpha, W, H) {
  const mask = Buffer.alloc(W * H);
  for (let i = 0; i < W * H; i++) mask[i] = Math.round(255 * alpha[i]);
  const layer = async (dx, dy, sigma, opacity) => {
    const pad = Math.ceil(3 * sigma) + Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
    const big = await sharp(mask, { raw: { width: W, height: H, channels: 1 } })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background: '#000000' })
      .blur(sigma).extractChannel(0).raw().toBuffer();
    const BW = W + 2 * pad, o = new Float32Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = Math.round(x - dx) + pad, Y = Math.round(y - dy) + pad;
      o[y * W + x] = X < 0 || Y < 0 || X >= BW || Y >= H + 2 * pad ? 0 : (opacity * big[Y * BW + X]) / 255;
    }
    return o;
  };
  const wide = await layer(0.007 * W, 0.012 * W, 0.018 * W, 0.78), near = await layer(0.0015 * W, 0.003 * W, 0.005 * W, 0.5);
  return wide.map((a, i) => 1 - (1 - a) * (1 - near[i]));
}

// Which speckle variant each slot's pop uses (see popVariant in lib/box-art.ts). A grid: (column + 2 * row) mod 5, so no slot
// shares its variant with any one or two places away along its row, its column or either diagonal. A honeycomb: the rule of the
// same kind, (a * x + b * row) mod 5 with x in half slots, that keeps two slots sharing a variant furthest apart (no rule keeps all
// twelve nearest apart; this keeps the six touching ones).
function variants(rows, stagger) {
  const cols = Math.max(...rows), pos = [];
  rows.forEach((n, j) => { for (let i = 0; i < n; i++) pos.push([2 * i + cols - n, j]); });
  if (!stagger) return pos.map(([x, j]) => (x / 2 + 2 * j) % 5);
  const vp = Math.sqrt(3) / 2;
  let best = null;
  for (let a = 1; a < 5; a++) for (let b = 0; b < 5; b++) {
    const v = pos.map(([x, j]) => (a * x + b * j) % 5);
    let near = Infinity, count = 0;
    for (let p = 0; p < pos.length; p++) for (let q = p + 1; q < pos.length; q++) {
      if (v[p] !== v[q]) continue;
      const dd = Math.round(Math.hypot((pos[p][0] - pos[q][0]) / 2, (pos[p][1] - pos[q][1]) * vp) * 1000) / 1000;
      if (dd < near) [near, count] = [dd, 1];
      else if (dd === near) count++;
    }
    if (!best || near > best.near || (near === best.near && count < best.count)) best = { near, count, v };
  }
  return best.v;
}

async function makeBox(n) {
  const { rows, stagger = false } = BOXES[n], cols = Math.max(...rows), PROBE = probeSlot(rows), t0 = Date.now();
  const base = { rows, stagger, width: pictureWidth(cols), el: LIGHT.el, az: LIGHT.az };
  // (the settings as before the box's one look, so the renders already made are found in the cache)
  const probe = (pass, half) => blender({ ...base, pass, probe: PROBE, half, samples: 128, pop: POP_K });
  const pic = blender({ ...base, pass: 'picture', samples: 64 });
  const C = { shadow: probe('shadow', SHADOW_HALF), contact: probe('contact', RIM_HALF), alone: probe('alone', RIM_HALF) };
  const meta = pic.meta;
  const E = await linear16(pic.file);

  // the box picture: the render (the box alone) over its drawn shadow; then, as the shadow is cut off where the picture ends,
  // everything fades out over the outer 5%
  const sh = await tableShadow(E.A, E.W, E.H);
  const raw = Buffer.alloc(E.W * E.H * 4), fade = 0.05 * E.W;
  for (let y = 0; y < E.H; y++) for (let x = 0; x < E.W; x++) {
    const i = y * E.W + x, a = E.A[i] + (1 - E.A[i]) * sh[i];
    const d = Math.min(x, y, E.W - 1 - x, E.H - 1 - y);
    for (let c = 0; c < 3; c++) raw[i * 4 + c] = a > 0 ? toS((E.C[c][i] * E.A[i]) / a) : 0;
    raw[i * 4 + 3] = Math.round(255 * a * (d < fade ? ss(d, 0, fade) : 1));
  }
  // (quality 88 with sharp YUV: the board's faint grain and dark gradients showed blocks at 80)
  const picBuf = await sharp(raw, { raw: { width: E.W, height: E.H, channels: 4 } })
    .webp({ quality: 88, alphaQuality: 80, smartSubsample: true, effort: 6 }).toBuffer();

  const [bx, by] = meta.balls[PROBE], cx = Math.round(bx), cy = Math.round(by), R = meta.ballR;

  // the shadow: probe over empty, around the probe ball, as black with alpha (in sRGB: what darkens by that ratio in linear)
  const P = await linear16(C.shadow.file);
  const S = Math.round(SHADOW_HALF * R), side = 2 * S, alpha = new Float32Array(side * side);
  for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) {
    const X = cx - S + x, Y = cy - S + y;
    if (X < 0 || Y < 0 || X >= E.W || Y >= E.H) continue;
    const i = Y * E.W + X;
    // where the empty box is near black (deep in the holes) the ratio is render noise: it fades out there smoothly (a hard cut
    // drew a faint contour line round the pop)
    let ratio = 1;
    if (E.A[i] > 0.99 && P.A[i] > 0.99 && E.Y[i] > 1e-4) ratio = 1 + (Math.min(1, P.Y[i] / E.Y[i]) - 1) * ss(E.Y[i], 0.002, 0.006);
    // only the probe's own shadow: faded out well before the neighbouring holes (whose dark depths are mostly render noise here)
    const far = 1 - ss(Math.hypot(X + 0.5 - bx, Y + 0.5 - by) / R, 1.7, 2.3);
    alpha[y * side + x] = (1 - ratio ** (1 / 2.2)) * far;
  }
  const a8 = Buffer.alloc(side * side * 2);
  // what darkens by under 1.5% is let go: render noise, it read as a faint grain over the board
  for (let i = 0; i < side * side; i++) a8[i * 2 + 1] = Math.round(255 * Math.min(1, Math.max(0, (alpha[i] - 0.015) / 0.985)));
  const shadowBuf = await sharp(a8, { raw: { width: side, height: side, channels: 2 } }).blur(1.6).resize(side / 2, side / 2)
    .webp({ quality: 85, alphaQuality: 85, effort: 6 }).toBuffer();

  // the rim, laid over the pop, in three bands outwards from the ball's centre:
  // - where the ball shows: black with the contact shadow's alpha (the white ball in the box over the same ball alone, divided by
  //   its value in the middle of the ball, so only the darkening near the lip is kept), softened so it doesn't draw an outline;
  // - the lip, from the hole's edge out over its rounded bevel: the empty box's lip at the same angle (its grey cut edge catching
  //   the light; the opening the same size as an empty hole's, so filled and empty holes match), darkened a third as much as the
  //   pop's shadow darkens the board just outside it;
  // - beyond: the shadow render (the board with the pop's shadow on it, the ball itself unseen), opaque to just past the biggest
  //   pop's edge and fading after, so it never hides a neighbour's shadow.
  const Ct = await linear16(C.contact.file), Al = await linear16(C.alone.file);
  const hole = meta.holeR, bev = LIP_BEVEL / meta.cmPerPx, lipIn = hole, lipOut = hole + bev;
  const Q = Math.round(RIM_HALF * R), rs = 2 * Q, rim = Buffer.alloc(rs * rs * 4);
  const mid = [];
  for (let y = -Q; y < Q; y++) for (let x = -Q; x < Q; x++) {
    if (Math.hypot(x + 0.5 + cx - bx, y + 0.5 + cy - by) > 0.5 * R) continue;
    const i = (cy + y) * E.W + cx + x;
    if (Al.Y[i] > 1e-4) mid.push(Ct.Y[i] / Al.Y[i]);
  }
  const m0 = quantile(mid, 0.5);
  for (let y = 0; y < rs; y++) for (let x = 0; x < rs; x++) {
    const X = cx - Q + x, Y = cy - Q + y, i = Y * E.W + X, o = (y * rs + x) * 4;
    const ddx = X + 0.5 - bx, ddy = Y + 0.5 - by, d = Math.hypot(ddx, ddy), ex = ddx / (d || 1), ey = ddy / (d || 1);
    let col = [0, 0, 0], a = 0;
    if (d > lipOut - 0.5) {
      a = 1 - ss(d / R, 1.03, 1.08);
      col = [P.C[0][i], P.C[1][i], P.C[2][i]];
    }
    // the lip, antialiased at both edges
    const lipA = Math.min(1, Math.max(0, d - lipIn + 0.5)) * Math.min(1, Math.max(0, lipOut - d + 0.5));
    if (lipA > 0) {
      const rS = Math.min(d, lipOut), sxp = bx + ex * rS, syp = by + ey * rS;
      const ox = bx + ex * (lipOut + 3), oy = by + ey * (lipOut + 3);
      const shade = 0.7 + 0.3 * Math.min(1, sample(P, P.Y, ox, oy) / Math.max(1e-5, sample(E, E.Y, ox, oy)));
      const lc = [0, 1, 2].map((c) => sample(E, E.C[c], sxp, syp) * shade);
      col = col.map((v, c) => (v * a * (1 - lipA) + lc[c] * lipA) / Math.max(1e-6, a * (1 - lipA) + lipA));
      a = a + (1 - a) * lipA;
    }
    if (d < lipIn + 0.5) {   // the contact shadow on the ball, under the lip's antialiased edge
      const q = Al.Y[i] > 1e-4 && Al.A[i] > 0.5 ? Math.min(1, Ct.Y[i] / Al.Y[i] / m0) : 1;
      const aC = 0.6 * (1 - q ** (1 / 2.2));
      col = col.map((v) => (v * a) / Math.max(1e-6, a + (1 - a) * aC));
      a = a + (1 - a) * aC;
    }
    for (let c = 0; c < 3; c++) rim[o + c] = a > 0 ? toS(col[c]) : 0;
    rim[o + 3] = Math.round(255 * Math.min(1, a));
  }
  const rimBuf = await sharp(rim, { raw: { width: rs, height: rs, channels: 4 } }).webp({ quality: 85, alphaQuality: 95, effort: 6 }).toBuffer();

  const r1 = (v) => Math.round(v * 10) / 10;
  const files = {
    picture: await emit(`box-${n}-`, picBuf),
    shadow: await emit(`box-${n}-shadow-`, shadowBuf),
    rim: await emit(`box-${n}-rim-`, rimBuf),
  };
  const art = {
    width: meta.width, height: meta.height, cols, rows: rows.length, rowLengths: rows, box: meta.box.map(r1),
    opening: meta.opening.map(r1), ballR: r1(R), holeR: r1(lipIn), clipR: r1(R * POP_CLIP),
    balls: meta.balls.map(([x, y]) => [r1(x), r1(y)]), variant: variants(rows, stagger),
    shadow: { src: files.shadow.src, side }, rim: { src: files.rim.src, side: rs },
    picture: files.picture.src,
  };
  const [x0, y0, x1, y1] = art.box;
  const kb = (f) => `${(f.bytes / 1024).toFixed(1)} KB`;
  console.log(`box of ${n} (${rows.join('-')}${stagger ? ', honeycomb' : ''}): picture ${art.width}x${art.height} ${kb(files.picture)}, ` +
    `box ratio ${((x1 - x0) / (y1 - y0)).toFixed(3)}, shadow ${kb(files.shadow)}, rim ${kb(files.rim)}; ` +
    `${((Date.now() - t0) / 1000).toFixed(0)} s`);
  return { art, bytes: Object.values(files).reduce((t, f) => t + f.bytes, 0) };
}

// ---- 3. Per-slot size, +-2%: a fixed table (server and client agree), drawn once from a seeded random
function slotScales(n) {
  const rand = rng(4242 + n);
  return Array.from({ length: n }, () => Math.round((0.98 + 0.04 * rand()) * 1000) / 1000);
}

// ---- run (ONLY=12,14 makes just those boxes, for trying things: it writes their files and $TMPDIR/box-pops-work/data.json, but
// neither lib/box-art.ts nor any removal)
// KEEP_BOXES=1: only the pops are made again; the boxes, their shadows and rims, and everything lib/box-art.ts says of them are
// kept as committed (read back from lib/box-art.ts). No Blender needed: for a change of flavours or of the pops' look.
const KEEP_BOXES = process.env.KEEP_BOXES === '1';
if (!KEEP_BOXES && !process.env.POPS_ONLY) {
  if (!existsSync(BLENDER)) throw new Error(`Blender not found at ${BLENDER}: set BLENDER=/path/to/blender (4.2 LTS), or KEEP_BOXES=1 to make only the pops`);
  mkdirSync(WORK, { recursive: true });
  await textures();
}
const t00 = Date.now();
const pops = await makePops();
if (process.env.POPS_ONLY) process.exit(0);
const only = process.env.ONLY ? process.env.ONLY.split(',').map(Number) : null;
let boxes = {};
if (KEEP_BOXES) {
  const old = JSON.parse(readFileSync(LIB, 'utf8').match(/\/\* data \*\/ (.*) \/\* end data \*\//s)[1]);
  boxes = old.boxes;
  for (const b of Object.values(boxes)) for (const src of [b.picture, b.shadow.src, b.rim.src]) {
    const f = src.replace('/img/', '');
    if (!existsSync(`${OUT}/${f}`)) throw new Error(`KEEP_BOXES: ${f} (in ${LIB}) is missing`);
    keep.add(f);
    sameAsBefore++;
  }
  console.log(`KEEP_BOXES: the ${Object.keys(boxes).length} boxes kept as in ${LIB}`);
} else for (const n of Object.keys(BOXES).map(Number)) {
  if (only && !only.includes(n)) continue;
  const { art, bytes } = await makeBox(n);
  boxes[n] = art;
  console.log(`  worst case on screen (box, every layer and all 30 pops): ${((bytes + pops.bytes) / 1024).toFixed(0)} KB`);
}
const data = {
  boxes,
  pops: pops.files,
  popSide: POP_D + 2 * POP_PAD,
  popBall: POP_D,
  slotScale: Object.fromEntries(Object.keys(boxes).map((n) => [n, slotScales(Number(n))])),
};
writeFileSync(`${WORK}/data.json`, JSON.stringify(data));
if (only) {
  console.log(`ONLY=${process.env.ONLY}: wrote ${WORK}/data.json, not ${LIB}; nothing removed`);
  process.exit(0);
}
writeFileSync(
  LIB,
  `/* Written by scripts/box-pops.mjs: run it again rather than editing this. The pictures of "Create your box" and where things are
   in them. /img is cached for a year, so every file name carries a hash of the file.

   The boxes: ${Object.entries(BOXES).map(([k, b]) => `${k} (${b.rows.join('-')}${b.stagger ? ' honeycomb' : ''})`).join(', ')}. Slots are numbered
   row by row from the top left; a honeycomb's rows are centred, a short row half a slot in.

   Laying out a box, all in percentages so it scales smoothly:
   - a wrapper the size of the box itself, ratio (x1 - x0) / (y1 - y0) of \`box\`;
   - the box picture hung over it: left -x0 / (x1 - x0), top -y0 / (y1 - y0), width width / (x1 - x0), height height / (y1 - y0);
     the box's soft shadow on the page hangs outside the wrapper (its section needs overflow-x: clip);
   - then three layers, each image a square of its \`side\` centred on a filled slot's centre in \`balls\` (px of the picture);
     empty slots get none, and show the empty hole:
     1. ALL the shadows (\`shadow\`: a pop's shadow into and round its hole; the file is half size, being soft),
     2. ALL the pops (2 * ballR * POP_SIDE_PER_BALL wide; CSS \`scale\` from slotScale, never \`transform\`), each clipped to
        a circle of \`clipR\` round its centre, the same whatever its scale (CSS clip-path, in the pop's own frame, so divided by it),
     3. ALL the rims (\`rim\`: the hole's lip over its pop's edge).
     Layer by layer, not slot by slot: a pop's shadow reaches its neighbours, so it goes under every pop. The shadows and rims
     keep their size whatever the slot's scale: they belong to the hole.
   Every slot shows the same round pop, whatever its shape (#52, docs/adr/0001): it sits in its hole, the lip over its edge (the
   hole's opening shows of it). */
import type { FlavourId } from '@/dictionaries';
import type { BoxSize } from '@/lib/box';

/** One layer image: its file and its side (px of the picture) */
export interface PopLayer {
  src: string;
  side: number;
}

export interface BoxArt {
  /** The box picture's size, px */
  width: number;
  height: number;
  /** Slots across (the longest row) and rows down */
  cols: number;
  rows: number;
  /** Each row's slots, top first: all \`cols\` in a grid; a honeycomb's alternate */
  rowLengths: readonly number[];
  /** The box itself inside the picture (x0, y0, x1, y1), px; the rest is room for its shadow on the page */
  box: readonly [number, number, number, number];
  /** The tray's opening at the top of its walls (x0, y0, x1, y1), px */
  opening: readonly [number, number, number, number];
  /** A pop's radius (its image is 2 * ballR * POP_SIDE_PER_BALL wide), and the hole's (what the lip leaves of it showing), px of
      the picture */
  ballR: number;
  holeR: number;
  /** Every pop is clipped to a circle of this radius round its centre (px of the picture), whatever the slot's scale: under the middle
      of the lip. A pop can be drawn half a pixel off its hole, so an edge near the lip's own showed as a hairline of its colour. */
  clipR: number;
  /** Slot centres, px of the picture, row by row from the top left: exactly as many as the box holds */
  balls: readonly (readonly [number, number])[];
  /** Each slot's speckle variant (popVariant) */
  variant: readonly (0 | 1 | 2 | 3 | 4)[];
  /** Layer 1, under every pop, and layer 3, over every pop */
  shadow: PopLayer;
  rim: PopLayer;
  /** The empty box picture */
  picture: string;
}

const data = /* data */ ${JSON.stringify(data)} /* end data */ as const satisfies {
  boxes: Record<BoxSize, BoxArt>;
  pops: Record<FlavourId, readonly [string, string, string, string, string]>;
  popSide: number;
  popBall: number;
  slotScale: Record<BoxSize, readonly number[]>;
};

/** Every box's picture */
export const boxArt: Readonly<Record<BoxSize, BoxArt>> = data.boxes;
/** Each flavour's pop, in five speckle variants */
export const popSrc: Readonly<Record<FlavourId, readonly [string, string, string, string, string]>> = data.pops;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop's scale (about +-2%), by slot index: apply with CSS \`scale\` */
export const slotScale: Readonly<Record<BoxSize, readonly number[]>> = data.slotScale;
/**
 * Which speckle variant a slot's pop uses: a fixed table per box. In a grid (column + 2 * row) mod 5, so no slot shares its
 * variant with any slot one or two places away along its row, its column or either diagonal; in a honeycomb the rule of that kind
 * that keeps two sharing a variant furthest apart (never neighbours). Pops of one flavour near each other never share a picture. It
 * doesn't depend on the flavour or the pop shape.
 */
export function popVariant(size: BoxSize, slot: number): 0 | 1 | 2 | 3 | 4 {
  return boxArt[size].variant[slot];
}
/** Every file a box is drawn with: its picture, and its pops' shadow and rim (to fetch them before they are needed) */
export function boxFiles(size: BoxSize): string[] {
  return [boxArt[size].picture, boxArt[size].shadow.src, boxArt[size].rim.src];
}
`,
);
for (const f of before) if (!keep.has(f)) rmSync(`${OUT}/${f}`);
console.log(`wrote ${keep.size - sameAsBefore} new files (${sameAsBefore} kept as they were within 2 levels), removed ` +
  `${before.filter((f) => !keep.has(f)).length} old ones; wrote ${LIB}; ${((Date.now() - t00) / 60000).toFixed(1)} min in all`);
