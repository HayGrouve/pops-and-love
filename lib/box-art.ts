/* Written by scripts/box-pops.mjs: run it again rather than editing this. The pictures of "Create your box" and where things are
   in them. /img is cached for a year, so every file name carries a hash of the file.

   The boxes: 6 (3-3), 8 (4-4), 10 (5-5), 12 (4-4-4), 14 (5-4-5 honeycomb), 16 (5-6-5 honeycomb), 18 (6-6-6), 20 (5-5-5-5), 22 (6-5-6-5 honeycomb), 24 (6-6-6-6). Slots are numbered
   row by row from the top left; a honeycomb's rows are centred, a short row half a slot in.

   Laying out a box, all in percentages so it scales smoothly:
   - a wrapper the size of the box itself, ratio (x1 - x0) / (y1 - y0) of `box`;
   - the box picture hung over it: left -x0 / (x1 - x0), top -y0 / (y1 - y0), width width / (x1 - x0), height height / (y1 - y0);
     the box's soft shadow on the page hangs outside the wrapper (its section needs overflow-x: clip);
   - then four layers, each image a square of its `side` centred on a filled slot's centre in `balls` (px of the picture), taken
     from the box's `pops` entry for that slot's pop size; empty slots get none, and show the empty hole:
     1. ALL the shadows (a Classic's: its shadow into and round its hole; the file is half size, being soft),
     2. ALL the pops (2 * r * POP_SIDE_PER_BALL wide, r the pop size's; CSS `scale` from slotScale, never `transform`; a
        layer marked `follow` takes the same scale, its edge being the ball's),
     3. ALL the rims (a Classic's: the hole's lip over its pop's edge; a Mini's: the hole round it, deep and dark, the lip clear of
        it, and the lip's shade across its sunlit side),
     4. ALL the casts (a Large's: its shadow down and to the right over the board and its neighbours, its own ball cut out),
        each clipped to the tray's `opening` (the shadow stops where the walls rise; it never falls on the page).
     Layer by layer, not slot by slot: a Classic's shadow reaches its neighbours, so it goes under every pop; a Large stands proud
     of the insert, so its shadow falls on its neighbours' lips and pops too, over everything.
   How the three pop sizes read from straight above: a Large is wider than its hole and rests on the lip, all of it in view, its
   shadow broad and off to the lower right; a Classic sits in its hole, the lip over its edge (the hole's opening shows of it); a
   Mini is narrower than its hole and drops in loose, a dark ring of hole all round it. What shows of each grows about 1.25x a
   size. A Large is a whisker narrower than the pitch, so two side by side don't touch. */
import type { FlavourId } from '@/dictionaries';
import type { BoxSize } from '@/lib/box';
import type { PopSize } from '@/lib/pop-size';

/** One layer image: its file, its side (px of the picture), and whether it takes its pop's slotScale too (its edge is the ball's) */
export interface PopLayer {
  src: string;
  side: number;
  follow: boolean;
}

/** How a pop of one size is drawn in a box: its radius and its layers (null: that size has none of that layer) */
export interface PopArt {
  /** The pop's radius, px of the picture: its image is 2 * r * POP_SIDE_PER_BALL wide */
  r: number;
  /** Layer 1, under every pop */
  shadow: PopLayer | null;
  /** Layer 3, over every pop */
  rim: PopLayer | null;
  /** Layer 4, over every rim */
  cast: PopLayer | null;
}

export interface BoxArt {
  /** The box picture's size, px */
  width: number;
  height: number;
  /** Slots across (the longest row) and rows down */
  cols: number;
  rows: number;
  /** Each row's slots, top first: all `cols` in a grid; a honeycomb's alternate */
  rowLengths: readonly number[];
  /** The box itself inside the picture (x0, y0, x1, y1), px; the rest is room for its shadow on the page */
  box: readonly [number, number, number, number];
  /** The tray's opening at the top of its walls (x0, y0, x1, y1), px: a cast is clipped to it (CSS clip-path) */
  opening: readonly [number, number, number, number];
  /** A Classic pop's radius, and the hole's (what the lip leaves of a Classic showing), px of the picture */
  ballR: number;
  holeR: number;
  /** Slot centres, px of the picture, row by row from the top left: exactly as many as the box holds */
  balls: readonly (readonly [number, number])[];
  /** Each slot's speckle variant (popVariant) */
  variant: readonly (0 | 1 | 2 | 3 | 4)[];
  /** Per pop size, how a pop of it is drawn */
  pops: Readonly<Record<PopSize, PopArt>>;
  /** The empty box picture */
  picture: string;
}

const data = /* data */ {"boxes":{"6":{"width":1100,"height":813,"cols":3,"rows":2,"rowLengths":[3,3],"box":[66.9,66.9,1023,729.4],"opening":[78,77.9,1012,718.3],"ballR":124.7,"holeR":112.2,"balls":[[252.6,253.1],[545.9,252.5],[839.3,251.8],[253.2,546.3],[546.5,545.7],[839.9,545.1]],"variant":[0,1,2,2,3,4],"pops":{"mini":{"r":88.5,"shadow":null,"rim":{"src":"/img/box-6-mini-rim-0f1f14e2.webp","side":274,"follow":true},"cast":null},"classic":{"r":124.7,"shadow":{"src":"/img/box-6-shadow-39b259c5.webp","side":648,"follow":false},"rim":{"src":"/img/box-6-rim-85ff5651.webp","side":274,"follow":false},"cast":null},"large":{"r":140.9,"shadow":null,"rim":null,"cast":{"src":"/img/box-6-large-cast-23885c45.webp","side":848,"follow":true}}},"picture":"/img/box-6-444d2030.webp"},"8":{"width":1400,"height":837,"cols":4,"rows":2,"rowLengths":[4,4],"box":[85.2,85.2,1302,730.5],"opening":[95.9,95.9,1291.3,719.8],"ballR":121.5,"holeR":109.3,"balls":[[266,266.8],[551.7,266.2],[837.4,265.6],[1123.1,265],[266.6,552.5],[552.3,551.9],[838,551.3],[1123.7,550.7]],"variant":[0,1,2,3,2,3,4,0],"pops":{"mini":{"r":86.2,"shadow":null,"rim":{"src":"/img/box-8-mini-rim-3a7f6ee5.webp","side":268,"follow":true},"cast":null},"classic":{"r":121.5,"shadow":{"src":"/img/box-8-shadow-ca495e52.webp","side":632,"follow":false},"rim":{"src":"/img/box-8-rim-e828455c.webp","side":268,"follow":false},"cast":null},"large":{"r":137.2,"shadow":null,"rim":null,"cast":{"src":"/img/box-8-large-cast-1875f0bd.webp","side":826,"follow":true}}},"picture":"/img/box-8-752e0f63.webp"},"10":{"width":1650,"height":842,"cols":5,"rows":2,"rowLengths":[5,5],"box":[100.4,100.4,1534.6,716.5],"opening":[110.7,110.7,1524.3,706.2],"ballR":115.9,"holeR":104.3,"balls":[[273,274.1],[545.7,273.5],[818.3,273],[1091,272.4],[1363.7,271.8],[273.5,546.8],[546.2,546.2],[818.9,545.7],[1091.6,545.1],[1364.3,544.5]],"variant":[0,1,2,3,4,2,3,4,0,1],"pops":{"mini":{"r":82.3,"shadow":null,"rim":{"src":"/img/box-10-mini-rim-d6084eb4.webp","side":256,"follow":true},"cast":null},"classic":{"r":115.9,"shadow":{"src":"/img/box-10-shadow-4f12c29d.webp","side":602,"follow":false},"rim":{"src":"/img/box-10-rim-7bc7ff2a.webp","side":256,"follow":false},"cast":null},"large":{"r":131,"shadow":null,"rim":null,"cast":{"src":"/img/box-10-large-cast-4d6eecae.webp","side":788,"follow":true}}},"picture":"/img/box-10-09c37207.webp"},"12":{"width":1400,"height":1123,"cols":4,"rows":3,"rowLengths":[4,4,4],"box":[85.2,85.2,1302,1016.5],"opening":[95.9,95.9,1291.3,1005.8],"ballR":121.5,"holeR":109.3,"balls":[[265.7,266.9],[551.4,266.3],[837.1,265.7],[1122.8,265.1],[266.3,552.7],[552,552.1],[837.7,551.5],[1123.4,550.9],[266.9,838.4],[552.6,837.8],[838.3,837.2],[1124,836.6]],"variant":[0,1,2,3,2,3,4,0,4,0,1,2],"pops":{"mini":{"r":86.2,"shadow":null,"rim":{"src":"/img/box-12-mini-rim-8e064157.webp","side":268,"follow":true},"cast":null},"classic":{"r":121.5,"shadow":{"src":"/img/box-12-shadow-32e66831.webp","side":632,"follow":false},"rim":{"src":"/img/box-12-rim-eb820059.webp","side":268,"follow":false},"cast":null},"large":{"r":137.2,"shadow":null,"rim":null,"cast":{"src":"/img/box-12-large-cast-fda00095.webp","side":826,"follow":true}}},"picture":"/img/box-12-c0ae9394.webp"},"14":{"width":1650,"height":1042,"cols":5,"rows":3,"rowLengths":[5,4,5],"box":[100.4,100.4,1534.6,916.5],"opening":[110.7,110.7,1524.3,906.2],"ballR":115.9,"holeR":104.3,"balls":[[272.8,274.2],[545.4,273.6],[818.1,273.1],[1090.8,272.5],[1363.5,271.9],[409.6,510.2],[682.3,509.6],[955,509],[1227.7,508.5],[273.7,746.7],[546.4,746.1],[819.1,745.6],[1091.8,745],[1364.5,744.4]],"variant":[0,2,4,1,3,1,3,0,2,0,2,4,1,3],"pops":{"mini":{"r":82.3,"shadow":null,"rim":{"src":"/img/box-14-mini-rim-2056d8df.webp","side":256,"follow":true},"cast":null},"classic":{"r":115.9,"shadow":{"src":"/img/box-14-shadow-14bfd443.webp","side":602,"follow":false},"rim":{"src":"/img/box-14-rim-289174e3.webp","side":256,"follow":false},"cast":null},"large":{"r":131,"shadow":null,"rim":null,"cast":{"src":"/img/box-14-large-cast-1bb3998e.webp","side":788,"follow":true}}},"picture":"/img/box-14-514d9619.webp"},"16":{"width":1900,"height":1049,"cols":6,"rows":3,"rowLengths":[5,6,5],"box":[115.6,115.6,1767.1,904.5],"opening":[125.5,125.5,1757.1,894.6],"ballR":112.2,"holeR":100.9,"balls":[[414.3,283.6],[678.1,283],[942,282.5],[1205.8,281.9],[1469.7,281.4],[282.9,512.3],[546.7,511.7],[810.5,511.2],[1074.4,510.6],[1338.2,510.1],[1602,509.5],[415.3,740.4],[679.1,739.9],[942.9,739.3],[1206.8,738.8],[1470.6,738.2]],"variant":[1,3,0,2,4,0,2,4,1,3,0,1,3,0,2,4],"pops":{"mini":{"r":79.6,"shadow":null,"rim":{"src":"/img/box-16-mini-rim-77c5ea66.webp","side":246,"follow":true},"cast":null},"classic":{"r":112.2,"shadow":{"src":"/img/box-16-shadow-dfa10033.webp","side":584,"follow":false},"rim":{"src":"/img/box-16-rim-2fd03e1b.webp","side":246,"follow":false},"cast":null},"large":{"r":126.7,"shadow":null,"rim":null,"cast":{"src":"/img/box-16-large-cast-cabec355.webp","side":762,"follow":true}}},"picture":"/img/box-16-fd5389e0.webp"},"18":{"width":1900,"height":1120,"cols":6,"rows":3,"rowLengths":[6,6,6],"box":[115.6,115.6,1767.1,975.5],"opening":[125.5,125.5,1757.1,965.6],"ballR":112.2,"holeR":100.9,"balls":[[282.3,283.9],[546.1,283.4],[810,282.8],[1073.8,282.3],[1337.7,281.7],[1601.5,281.2],[282.9,547.8],[546.7,547.2],[810.5,546.7],[1074.4,546.1],[1338.2,545.6],[1602,545],[283.4,811.6],[547.2,811],[811.1,810.5],[1074.9,809.9],[1338.8,809.4],[1602.6,808.8]],"variant":[0,1,2,3,4,0,2,3,4,0,1,2,4,0,1,2,3,4],"pops":{"mini":{"r":79.6,"shadow":null,"rim":{"src":"/img/box-18-mini-rim-901f9495.webp","side":246,"follow":true},"cast":null},"classic":{"r":112.2,"shadow":{"src":"/img/box-18-shadow-fd953ec1.webp","side":584,"follow":false},"rim":{"src":"/img/box-18-rim-81a51006.webp","side":246,"follow":false},"cast":null},"large":{"r":126.7,"shadow":null,"rim":null,"cast":{"src":"/img/box-18-large-cast-231d572f.webp","side":762,"follow":true}}},"picture":"/img/box-18-67e660c0.webp"},"20":{"width":1650,"height":1387,"cols":5,"rows":4,"rowLengths":[5,5,5,5],"box":[100.4,100.4,1534.6,1261.5],"opening":[110.7,110.6,1524.3,1251.3],"ballR":115.9,"holeR":104.3,"balls":[[272.4,274],[545.1,273.5],[817.8,272.9],[1090.5,272.3],[1363.1,271.8],[273,546.7],[545.7,546.1],[818.3,545.5],[1091,544.9],[1363.7,544.4],[273.5,819.3],[546.2,818.7],[818.9,818.1],[1091.6,817.6],[1364.3,817],[274.1,1091.9],[546.8,1091.3],[819.5,1090.8],[1092.2,1090.2],[1364.9,1089.6]],"variant":[0,1,2,3,4,2,3,4,0,1,4,0,1,2,3,1,2,3,4,0],"pops":{"mini":{"r":82.3,"shadow":null,"rim":{"src":"/img/box-20-mini-rim-c13c9057.webp","side":256,"follow":true},"cast":null},"classic":{"r":115.9,"shadow":{"src":"/img/box-20-shadow-24f15da8.webp","side":602,"follow":false},"rim":{"src":"/img/box-20-rim-283bfc09.webp","side":256,"follow":false},"cast":null},"large":{"r":131,"shadow":null,"rim":null,"cast":{"src":"/img/box-20-large-cast-cd5bcaf3.webp","side":788,"follow":true}}},"picture":"/img/box-20-069816be.webp"},"22":{"width":1900,"height":1278,"cols":6,"rows":4,"rowLengths":[6,5,6,5],"box":[115.6,115.6,1767.1,1133.5],"opening":[125.5,125.5,1757.1,1123.5],"ballR":112.2,"holeR":100.9,"balls":[[282.1,284],[546,283.4],[809.8,282.9],[1073.7,282.3],[1337.5,281.8],[1601.3,281.2],[414.5,512.2],[678.4,511.7],[942.2,511.1],[1206.1,510.6],[1469.9,510],[283.1,741],[546.9,740.5],[810.8,739.9],[1074.6,739.4],[1338.4,738.8],[1602.3,738.3],[415.5,969.3],[679.3,968.7],[943.2,968.2],[1207,967.6],[1470.8,967.1]],"variant":[0,2,4,1,3,0,1,3,0,2,4,0,2,4,1,3,0,1,3,0,2,4],"pops":{"mini":{"r":79.6,"shadow":null,"rim":{"src":"/img/box-22-mini-rim-e039ba82.webp","side":246,"follow":true},"cast":null},"classic":{"r":112.2,"shadow":{"src":"/img/box-22-shadow-add97527.webp","side":584,"follow":false},"rim":{"src":"/img/box-22-rim-5a240009.webp","side":246,"follow":false},"cast":null},"large":{"r":126.7,"shadow":null,"rim":null,"cast":{"src":"/img/box-22-large-cast-9881a355.webp","side":762,"follow":true}}},"picture":"/img/box-22-8738afa0.webp"},"24":{"width":1900,"height":1384,"cols":6,"rows":4,"rowLengths":[6,6,6,6],"box":[115.6,115.6,1767.1,1239.5],"opening":[125.5,125.5,1757.1,1229.6],"ballR":112.2,"holeR":100.9,"balls":[[282,284],[545.9,283.4],[809.7,282.9],[1073.5,282.3],[1337.4,281.8],[1601.2,281.2],[282.6,547.8],[546.4,547.3],[810.3,546.7],[1074.1,546.2],[1337.9,545.6],[1601.8,545.1],[283.1,811.7],[547,811.1],[810.8,810.6],[1074.6,810],[1338.5,809.5],[1602.3,808.9],[283.7,1075.6],[547.5,1075],[811.4,1074.5],[1075.2,1073.9],[1339,1073.4],[1602.9,1072.8]],"variant":[0,1,2,3,4,0,2,3,4,0,1,2,4,0,1,2,3,4,1,2,3,4,0,1],"pops":{"mini":{"r":79.6,"shadow":null,"rim":{"src":"/img/box-24-mini-rim-be04cb50.webp","side":246,"follow":true},"cast":null},"classic":{"r":112.2,"shadow":{"src":"/img/box-24-shadow-615a6dad.webp","side":584,"follow":false},"rim":{"src":"/img/box-24-rim-159f5f53.webp","side":246,"follow":false},"cast":null},"large":{"r":126.7,"shadow":null,"rim":null,"cast":{"src":"/img/box-24-large-cast-e22d0acf.webp","side":762,"follow":true}}},"picture":"/img/box-24-7aa2f1fd.webp"}},"pops":{"raspberry":["/img/box-pop-raspberry-0-a475399a.webp","/img/box-pop-raspberry-1-7c09bd70.webp","/img/box-pop-raspberry-2-dfdd5f52.webp","/img/box-pop-raspberry-3-794c0216.webp","/img/box-pop-raspberry-4-bbd56e7f.webp"],"blueberry":["/img/box-pop-blueberry-0-c68cb556.webp","/img/box-pop-blueberry-1-073e51ef.webp","/img/box-pop-blueberry-2-1dc557af.webp","/img/box-pop-blueberry-3-7af19b4d.webp","/img/box-pop-blueberry-4-c19fcb70.webp"],"caramel":["/img/box-pop-caramel-0-aa10670c.webp","/img/box-pop-caramel-1-541f5c45.webp","/img/box-pop-caramel-2-e5ad3d33.webp","/img/box-pop-caramel-3-8bf9e8aa.webp","/img/box-pop-caramel-4-d80ffa84.webp"],"strawberry":["/img/box-pop-strawberry-0-e5cd0c3e.webp","/img/box-pop-strawberry-1-3b564fbc.webp","/img/box-pop-strawberry-2-f725f8af.webp","/img/box-pop-strawberry-3-ccde9c77.webp","/img/box-pop-strawberry-4-2239bb4c.webp"],"vanilla":["/img/box-pop-vanilla-0-167dab9e.webp","/img/box-pop-vanilla-1-1a0bf680.webp","/img/box-pop-vanilla-2-8c4e7e31.webp","/img/box-pop-vanilla-3-b6c6186a.webp","/img/box-pop-vanilla-4-a74b764f.webp"],"lemon":["/img/box-pop-lemon-0-6fe611bc.webp","/img/box-pop-lemon-1-2dbca62b.webp","/img/box-pop-lemon-2-6b9653ff.webp","/img/box-pop-lemon-3-1f162013.webp","/img/box-pop-lemon-4-527deffc.webp"]},"popSide":260,"popBall":256,"slotScale":{"6":[0.992,0.983,0.99,1.006,0.992,1.005],"8":[1.017,1.019,0.985,0.981,0.991,1.006,1.007,1.005],"10":[1.014,1.003,1,1.016,1,1.008,0.991,0.984,1.003,0.985],"12":[0.998,1.003,0.989,1.014,1.012,1.004,0.998,0.992,1.018,0.985,1.012,1.005],"14":[1.019,0.994,0.997,1.014,0.988,0.998,1.017,0.986,1.011,0.986,0.998,0.998,0.989,0.988],"16":[0.999,1.003,1.014,0.988,1.002,0.997,0.988,1.008,1.012,0.981,0.998,1.017,1.019,0.99,1.012,0.992],"18":[0.994,1.015,1.02,0.986,1.016,0.991,1.008,0.996,0.995,1.011,1.017,0.996,1.019,0.989,0.999,0.993,0.993,0.983],"20":[1.007,0.991,1.001,1.009,0.995,1.01,0.994,1.017,1.015,1.007,0.986,0.994,0.984,0.991,1.008,1.007,0.981,1.009,0.989,0.984],"22":[0.984,1.017,0.987,1.015,1.003,0.996,1.004,0.991,0.994,0.998,1,0.981,0.993,0.986,1.002,0.982,1.016,0.984,0.995,1.01,1.01,1.015],"24":[1.019,0.995,1.017,1.007,1.005,0.99,0.986,0.998,0.985,1.016,1.001,1.009,1.009,1.012,1,1.007,1.014,0.981,1.009,1.008,0.987,1.011,0.996,1.006]}} /* end data */ as const satisfies {
  boxes: Record<BoxSize, BoxArt>;
  pops: Record<FlavourId, readonly [string, string, string, string, string]>;
  popSide: number;
  popBall: number;
  slotScale: Record<BoxSize, readonly number[]>;
};

/** Every box's picture */
export const boxArt: Readonly<Record<BoxSize, BoxArt>> = data.boxes;
/** Each flavour's pop, in five speckle variants (one picture for every pop size: drawn at the size's r) */
export const popSrc: Readonly<Record<FlavourId, readonly [string, string, string, string, string]>> = data.pops;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop size (about +-2%), by slot index: apply with CSS `scale` */
export const slotScale: Readonly<Record<BoxSize, readonly number[]>> = data.slotScale;
/**
 * Which speckle variant a slot's pop uses: a fixed table per box. In a grid (column + 2 * row) mod 5, so no slot shares its
 * variant with any slot one or two places away along its row, its column or either diagonal; in a honeycomb the rule of that kind
 * that keeps two sharing a variant furthest apart (never neighbours). Pops of one flavour near each other never share a picture. It
 * doesn't depend on the flavour or the pop size.
 */
export function popVariant(size: BoxSize, slot: number): 0 | 1 | 2 | 3 | 4 {
  return boxArt[size].variant[slot];
}
/** Every layer file a box can use besides its picture (to fetch them as the size is chosen) */
export function boxLayerFiles(size: BoxSize): string[] {
  return Object.values(boxArt[size].pops).flatMap((p) => [p.shadow, p.rim, p.cast].flatMap((l) => (l ? [l.src] : [])));
}
