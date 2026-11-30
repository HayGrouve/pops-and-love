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
        layer marked `follow` takes the same scale, its edge being the ball's), each clipped to its `clip` circle where it has
        one (CSS clip-path, in the pop's own frame: its radius over the slot's scale unless it follows),
     3. ALL the rims (a Classic's: the hole's lip over its pop's edge; a Mini's: the hole round it, deep and dark, the lip clear of
        it, and the lip's shade across its sunlit side),
     4. ALL the casts (a Large's: its shadow down and to the right over the board and its neighbours, its own ball cut out),
        each clipped to the `box`: the shadow runs on up the inner wall and over its folded top, and never onto the page.
     Layer by layer, not slot by slot: a Classic's shadow reaches its neighbours, so it goes under every pop; a Large stands proud
     of the insert, so its shadow falls on its neighbours' lips and pops too, over everything.
   How the three pop sizes read from straight above: a Large is wider than its hole and rests on the lip, all of it in view, its
   shadow broad and off to the lower right; a Classic sits in its hole, the lip over its edge (the hole's opening shows of it); a
   Mini is narrower than its hole and drops in loose, a dark ring of hole all round it. What shows of each grows about 1.25x a
   size. A Large is a whisker narrower than the pitch, so two side by side don't touch. */
import type { FlavourId } from '@/dictionaries';
import type { BoxSize } from '@/lib/box';

/** The pictures' three pop sizes, from before the pop shapes (#58). Every pop shape draws as a Classic for now: the box shows one
    look (#52), and these layers go when it lands. */
export type ArtSize = 'mini' | 'classic' | 'large';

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
  /** The pop is clipped to a circle of radius r (px of the picture) round its slot: a Classic a hair inside its own edge, a Mini at
      its edge, where its rim takes over; `follow`: the radius takes the slot's scale too. Null: no clip (a Large). Without it, at
      phone size a resampled pop's edge reached past the lip and showed as a hairline of its colour. The clip is part of the ball,
      so it never trims what shows of it, even mid-drop: it only stops the resampled edge, inside the lip's opaque band. */
  clip: { r: number; follow: boolean } | null;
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
  /** The tray's opening at the top of its walls (x0, y0, x1, y1), px */
  opening: readonly [number, number, number, number];
  /** A Classic pop's radius, and the hole's (what the lip leaves of a Classic showing), px of the picture */
  ballR: number;
  holeR: number;
  /** Slot centres, px of the picture, row by row from the top left: exactly as many as the box holds */
  balls: readonly (readonly [number, number])[];
  /** Each slot's speckle variant (popVariant) */
  variant: readonly (0 | 1 | 2 | 3 | 4)[];
  /** Per pop size, how a pop of it is drawn */
  pops: Readonly<Record<ArtSize, PopArt>>;
  /** The empty box picture */
  picture: string;
}

const data = /* data */ {"boxes":{"6":{"width":1100,"height":822,"cols":3,"rows":2,"rowLengths":[3,3],"box":[66.9,67,1023,738.3],"opening":[77.7,77.7,1012.3,727.6],"ballR":121.2,"holeR":109.1,"balls":[[260.7,261.5],[545.9,260.9],[831.1,260.3],[261.3,546.8],[546.5,546.2],[831.7,545.6]],"variant":[0,1,2,2,3,4],"pops":{"mini":{"r":86.1,"clip":{"r":86.1,"follow":true},"shadow":null,"rim":{"src":"/img/box-6-mini-rim-bbf7be21.webp","side":266,"follow":true},"cast":null},"classic":{"r":121.2,"clip":{"r":119.4,"follow":true},"shadow":{"src":"/img/box-6-shadow-40e17d7d.webp","side":630,"follow":false},"rim":{"src":"/img/box-6-rim-34ed39bd.webp","side":266,"follow":false},"cast":null},"large":{"r":137,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-6-large-cast-08123e61.webp","side":824,"follow":true}}},"picture":"/img/box-6-01b9563c.webp"},"8":{"width":1400,"height":849,"cols":4,"rows":2,"rowLengths":[4,4],"box":[85.2,85.1,1302,742.6],"opening":[95.7,95.7,1291.5,732.1],"ballR":118.8,"holeR":107,"balls":[[275.2,275.9],[554.7,275.3],[834.3,274.7],[1113.8,274.2],[275.8,555.3],[555.3,554.8],[834.9,554.2],[1114.4,553.6]],"variant":[0,1,2,3,2,3,4,0],"pops":{"mini":{"r":84.4,"clip":{"r":84.4,"follow":true},"shadow":null,"rim":{"src":"/img/box-8-mini-rim-32ef4bc0.webp","side":262,"follow":true},"cast":null},"classic":{"r":118.8,"clip":{"r":117.1,"follow":true},"shadow":{"src":"/img/box-8-shadow-389764f5.webp","side":618,"follow":false},"rim":{"src":"/img/box-8-rim-f8af9303.webp","side":262,"follow":false},"cast":null},"large":{"r":134.3,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-8-large-cast-2669426d.webp","side":808,"follow":true}}},"picture":"/img/box-8-e696d0ae.webp"},"10":{"width":1650,"height":856,"cols":5,"rows":2,"rowLengths":[5,5],"box":[100.4,100.4,1534.6,730.6],"opening":[110.5,110.4,1524.5,720.5],"ballR":113.9,"holeR":102.5,"balls":[[282.5,283.5],[550.4,283],[818.3,282.4],[1086.3,281.8],[1354.2,281.3],[283,551.4],[551,550.8],[818.9,550.2],[1086.8,549.7],[1354.7,549.1]],"variant":[0,1,2,3,4,2,3,4,0,1],"pops":{"mini":{"r":80.9,"clip":{"r":80.9,"follow":true},"shadow":null,"rim":{"src":"/img/box-10-mini-rim-36e26532.webp","side":250,"follow":true},"cast":null},"classic":{"r":113.9,"clip":{"r":112.2,"follow":true},"shadow":{"src":"/img/box-10-shadow-f21bd03f.webp","side":592,"follow":false},"rim":{"src":"/img/box-10-rim-146ae4a4.webp","side":250,"follow":false},"cast":null},"large":{"r":128.7,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-10-large-cast-88052344.webp","side":774,"follow":true}}},"picture":"/img/box-10-e52951cc.webp"},"12":{"width":1400,"height":1129,"cols":4,"rows":3,"rowLengths":[4,4,4],"box":[85.2,85.2,1302,1022.5],"opening":[95.7,95.7,1291.5,1012],"ballR":118.8,"holeR":107,"balls":[[274.9,276.1],[554.4,275.5],[834,274.9],[1113.5,274.3],[275.5,555.6],[555,555],[834.6,554.5],[1114.1,553.9],[276.1,835.2],[555.6,834.6],[835.2,834],[1114.7,833.4]],"variant":[0,1,2,3,2,3,4,0,4,0,1,2],"pops":{"mini":{"r":84.4,"clip":{"r":84.4,"follow":true},"shadow":null,"rim":{"src":"/img/box-12-mini-rim-526ed4f1.webp","side":262,"follow":true},"cast":null},"classic":{"r":118.8,"clip":{"r":117.1,"follow":true},"shadow":{"src":"/img/box-12-shadow-3ca24742.webp","side":618,"follow":false},"rim":{"src":"/img/box-12-rim-2fbeb130.webp","side":262,"follow":false},"cast":null},"large":{"r":134.3,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-12-large-cast-178be7d4.webp","side":808,"follow":true}}},"picture":"/img/box-12-85f2dbaf.webp"},"14":{"width":1650,"height":1052,"cols":5,"rows":3,"rowLengths":[5,4,5],"box":[100.4,100.4,1534.6,926.6],"opening":[110.5,110.4,1524.5,916.5],"ballR":113.9,"holeR":102.5,"balls":[[282.3,283.5],[550.2,282.9],[818.1,282.4],[1086,281.8],[1354,281.2],[416.7,515.2],[684.6,514.6],[952.6,514],[1220.5,513.5],[283.2,747.4],[551.2,746.8],[819.1,746.2],[1087,745.7],[1354.9,745.1]],"variant":[0,2,4,1,3,1,3,0,2,0,2,4,1,3],"pops":{"mini":{"r":80.9,"clip":{"r":80.9,"follow":true},"shadow":null,"rim":{"src":"/img/box-14-mini-rim-d7c1fb56.webp","side":250,"follow":true},"cast":null},"classic":{"r":113.9,"clip":{"r":112.2,"follow":true},"shadow":{"src":"/img/box-14-shadow-cf180ff5.webp","side":592,"follow":false},"rim":{"src":"/img/box-14-rim-def1fab3.webp","side":250,"follow":false},"cast":null},"large":{"r":128.7,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-14-large-cast-3badb675.webp","side":774,"follow":true}}},"picture":"/img/box-14-b9c6ba43.webp"},"16":{"width":1900,"height":1062,"cols":6,"rows":3,"rowLengths":[5,6,5],"box":[115.6,115.6,1767.1,917.5],"opening":[125.4,125.4,1757.3,907.7],"ballR":110.5,"holeR":99.5,"balls":[[422.1,293.3],[682,292.8],[942,292.3],[1201.9,291.7],[1461.9,291.2],[292.5,518.7],[552.5,518.2],[812.5,517.7],[1072.4,517.1],[1332.4,516.6],[1592.3,516],[423,743.6],[683,743],[942.9,742.5],[1202.9,742],[1462.8,741.4]],"variant":[1,3,0,2,4,0,2,4,1,3,0,1,3,0,2,4],"pops":{"mini":{"r":78.5,"clip":{"r":78.5,"follow":true},"shadow":null,"rim":{"src":"/img/box-16-mini-rim-f6eb60a8.webp","side":244,"follow":true},"cast":null},"classic":{"r":110.5,"clip":{"r":108.9,"follow":true},"shadow":{"src":"/img/box-16-shadow-88dc7f10.webp","side":574,"follow":false},"rim":{"src":"/img/box-16-rim-5652f864.webp","side":244,"follow":false},"cast":null},"large":{"r":124.9,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-16-large-cast-5e5f95b9.webp","side":752,"follow":true}}},"picture":"/img/box-16-ad483091.webp"},"18":{"width":1900,"height":1132,"cols":6,"rows":3,"rowLengths":[6,6,6],"box":[115.6,115.6,1767.1,987.5],"opening":[125.4,125.4,1757.3,977.7],"ballR":110.5,"holeR":99.5,"balls":[[292,293.7],[552,293.2],[811.9,292.6],[1071.9,292.1],[1331.8,291.5],[1591.8,291],[292.5,553.7],[552.5,553.2],[812.5,552.6],[1072.4,552.1],[1332.4,551.6],[1592.3,551],[293.1,813.8],[553,813.2],[813,812.7],[1073,812.1],[1332.9,811.6],[1592.9,811]],"variant":[0,1,2,3,4,0,2,3,4,0,1,2,4,0,1,2,3,4],"pops":{"mini":{"r":78.5,"clip":{"r":78.5,"follow":true},"shadow":null,"rim":{"src":"/img/box-18-mini-rim-22cf9f67.webp","side":244,"follow":true},"cast":null},"classic":{"r":110.5,"clip":{"r":108.9,"follow":true},"shadow":{"src":"/img/box-18-shadow-6c58e565.webp","side":574,"follow":false},"rim":{"src":"/img/box-18-rim-fc2b70cb.webp","side":244,"follow":false},"cast":null},"large":{"r":124.9,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-18-large-cast-2eba49ef.webp","side":752,"follow":true}}},"picture":"/img/box-18-d5c8b063.webp"},"20":{"width":1650,"height":1392,"cols":5,"rows":4,"rowLengths":[5,5,5,5],"box":[100.4,100.4,1534.6,1266.5],"opening":[110.5,110.5,1524.5,1256.4],"ballR":113.9,"holeR":102.5,"balls":[[281.9,283.6],[549.8,283],[817.8,282.5],[1085.7,281.9],[1353.6,281.3],[282.5,551.5],[550.4,550.9],[818.3,550.4],[1086.3,549.8],[1354.2,549.2],[283,819.4],[551,818.8],[818.9,818.3],[1086.8,817.7],[1354.7,817.1],[283.6,1087.3],[551.5,1086.7],[819.5,1086.2],[1087.4,1085.6],[1355.3,1085]],"variant":[0,1,2,3,4,2,3,4,0,1,4,0,1,2,3,1,2,3,4,0],"pops":{"mini":{"r":80.9,"clip":{"r":80.9,"follow":true},"shadow":null,"rim":{"src":"/img/box-20-mini-rim-b68cce5c.webp","side":250,"follow":true},"cast":null},"classic":{"r":113.9,"clip":{"r":112.2,"follow":true},"shadow":{"src":"/img/box-20-shadow-d0053ed4.webp","side":592,"follow":false},"rim":{"src":"/img/box-20-rim-efb69ea9.webp","side":250,"follow":false},"cast":null},"large":{"r":128.7,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-20-large-cast-73bb1e46.webp","side":774,"follow":true}}},"picture":"/img/box-20-b68c10a1.webp"},"22":{"width":1900,"height":1287,"cols":6,"rows":4,"rowLengths":[6,5,6,5],"box":[115.6,115.6,1767.1,1142.5],"opening":[125.4,125.4,1757.3,1132.7],"ballR":110.5,"holeR":99.5,"balls":[[291.8,293.6],[551.8,293.1],[811.8,292.5],[1071.7,292],[1331.7,291.4],[1591.6,290.9],[422.3,518.4],[682.2,517.9],[942.2,517.3],[1202.2,516.8],[1462.1,516.2],[292.8,743.8],[552.7,743.2],[812.7,742.7],[1072.6,742.2],[1332.6,741.6],[1592.6,741.1],[423.2,968.6],[683.2,968.1],[943.1,967.5],[1203.1,967],[1463.1,966.4]],"variant":[0,2,4,1,3,0,1,3,0,2,4,0,2,4,1,3,0,1,3,0,2,4],"pops":{"mini":{"r":78.5,"clip":{"r":78.5,"follow":true},"shadow":null,"rim":{"src":"/img/box-22-mini-rim-b853a812.webp","side":244,"follow":true},"cast":null},"classic":{"r":110.5,"clip":{"r":108.9,"follow":true},"shadow":{"src":"/img/box-22-shadow-ede2c444.webp","side":574,"follow":false},"rim":{"src":"/img/box-22-rim-633236a6.webp","side":244,"follow":false},"cast":null},"large":{"r":124.9,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-22-large-cast-24e6dc3b.webp","side":752,"follow":true}}},"picture":"/img/box-22-af0ea31d.webp"},"24":{"width":1900,"height":1392,"cols":6,"rows":4,"rowLengths":[6,6,6,6],"box":[115.6,115.6,1767.1,1247.5],"opening":[125.4,125.4,1757.3,1237.7],"ballR":110.5,"holeR":99.5,"balls":[[291.7,293.7],[551.7,293.2],[811.6,292.6],[1071.6,292.1],[1331.5,291.5],[1591.5,291],[292.3,553.7],[552.2,553.2],[812.2,552.6],[1072.1,552.1],[1332.1,551.5],[1592,551],[292.8,813.7],[552.8,813.2],[812.7,812.7],[1072.7,812.1],[1332.6,811.6],[1592.6,811],[293.4,1073.8],[553.3,1073.2],[813.3,1072.7],[1073.2,1072.1],[1333.2,1071.6],[1593.1,1071]],"variant":[0,1,2,3,4,0,2,3,4,0,1,2,4,0,1,2,3,4,1,2,3,4,0,1],"pops":{"mini":{"r":78.5,"clip":{"r":78.5,"follow":true},"shadow":null,"rim":{"src":"/img/box-24-mini-rim-72d83e6e.webp","side":244,"follow":true},"cast":null},"classic":{"r":110.5,"clip":{"r":108.9,"follow":true},"shadow":{"src":"/img/box-24-shadow-a1449477.webp","side":574,"follow":false},"rim":{"src":"/img/box-24-rim-839a6d34.webp","side":244,"follow":false},"cast":null},"large":{"r":124.9,"clip":null,"shadow":null,"rim":null,"cast":{"src":"/img/box-24-large-cast-61806348.webp","side":752,"follow":true}}},"picture":"/img/box-24-1ab7b51e.webp"}},"pops":{"raspberry":["/img/box-pop-raspberry-0-14ca99e7.webp","/img/box-pop-raspberry-1-b9367db8.webp","/img/box-pop-raspberry-2-aadce51b.webp","/img/box-pop-raspberry-3-f3d381b5.webp","/img/box-pop-raspberry-4-724ef13b.webp"],"blueberry":["/img/box-pop-blueberry-0-ec7574bf.webp","/img/box-pop-blueberry-1-d88730fa.webp","/img/box-pop-blueberry-2-d88e2f1f.webp","/img/box-pop-blueberry-3-a28c7c11.webp","/img/box-pop-blueberry-4-dbcb2583.webp"],"caramel":["/img/box-pop-caramel-0-716a4c36.webp","/img/box-pop-caramel-1-397399d9.webp","/img/box-pop-caramel-2-fe436d6f.webp","/img/box-pop-caramel-3-3e6bedd5.webp","/img/box-pop-caramel-4-47fcc9c6.webp"],"strawberry":["/img/box-pop-strawberry-0-37c365e3.webp","/img/box-pop-strawberry-1-6b48c188.webp","/img/box-pop-strawberry-2-192f00da.webp","/img/box-pop-strawberry-3-ddbc8369.webp","/img/box-pop-strawberry-4-8b7bbe61.webp"],"vanilla":["/img/box-pop-vanilla-0-1b291060.webp","/img/box-pop-vanilla-1-475a19e5.webp","/img/box-pop-vanilla-2-0713c524.webp","/img/box-pop-vanilla-3-4fd75227.webp","/img/box-pop-vanilla-4-e6bbc662.webp"],"lemon":["/img/box-pop-lemon-0-092cf243.webp","/img/box-pop-lemon-1-2870c4f8.webp","/img/box-pop-lemon-2-fa2013f4.webp","/img/box-pop-lemon-3-6a08d085.webp","/img/box-pop-lemon-4-718e7313.webp"]},"popSide":384,"popBall":380,"slotScale":{"6":[0.992,0.983,0.99,1.006,0.992,1.005],"8":[1.017,1.019,0.985,0.981,0.991,1.006,1.007,1.005],"10":[1.014,1.003,1,1.016,1,1.008,0.991,0.984,1.003,0.985],"12":[0.998,1.003,0.989,1.014,1.012,1.004,0.998,0.992,1.018,0.985,1.012,1.005],"14":[1.019,0.994,0.997,1.014,0.988,0.998,1.017,0.986,1.011,0.986,0.998,0.998,0.989,0.988],"16":[0.999,1.003,1.014,0.988,1.002,0.997,0.988,1.008,1.012,0.981,0.998,1.017,1.019,0.99,1.012,0.992],"18":[0.994,1.015,1.02,0.986,1.016,0.991,1.008,0.996,0.995,1.011,1.017,0.996,1.019,0.989,0.999,0.993,0.993,0.983],"20":[1.007,0.991,1.001,1.009,0.995,1.01,0.994,1.017,1.015,1.007,0.986,0.994,0.984,0.991,1.008,1.007,0.981,1.009,0.989,0.984],"22":[0.984,1.017,0.987,1.015,1.003,0.996,1.004,0.991,0.994,0.998,1,0.981,0.993,0.986,1.002,0.982,1.016,0.984,0.995,1.01,1.01,1.015],"24":[1.019,0.995,1.017,1.007,1.005,0.99,0.986,0.998,0.985,1.016,1.001,1.009,1.009,1.012,1,1.007,1.014,0.981,1.009,1.008,0.987,1.011,0.996,1.006]}} /* end data */ as const satisfies {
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
