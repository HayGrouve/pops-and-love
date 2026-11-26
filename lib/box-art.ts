/* Written by scripts/box-pops.mjs: run it again rather than editing this. The pictures of "Create your box" and where things are
   in them. /img is cached for a year, so every file name carries a hash of the file.

   Laying out a box, all in percentages so it scales smoothly:
   - a wrapper the size of the box itself, ratio (x1 - x0) / (y1 - y0) of `box`;
   - the box picture hung over it: left -x0 / (x1 - x0), top -y0 / (y1 - y0), width width / (x1 - x0), height height / (y1 - y0);
     the box's soft shadow on the page hangs outside the wrapper (its section needs overflow-x: clip);
   - then three layers, each image centred on a filled slot's centre in `balls` (px of the picture), empty slots getting none:
     ALL the shadows (shadowSide wide), then ALL the pops (2 * ballR * popSide / popBall wide, CSS `scale` from slotScale, never
     `transform`), then ALL the rims (rimSide wide), which lay each hole's lip over its pop's edge. Layer by layer, not slot by
     slot: a pop's shadow reaches its neighbours, so every shadow must be under every pop. */
import type { FlavourId } from '@/dictionaries';

/* TEMP until feat/box-art-sizes lands (it renders a picture for every box size and replaces this file): only the boxes of 6, 12 and
   24 are drawn, so the pictures are keyed by those three. components/box/picture.ts maps a box of any size onto one of them. */
type BoxSize = 6 | 12 | 24;
export type PictureSize = BoxSize;

export interface BoxArt {
  /** The box picture's size, px */
  width: number;
  height: number;
  /** Slots across and down */
  cols: number;
  rows: number;
  /** The box itself inside the picture (x0, y0, x1, y1), px; the rest is room for its shadow on the page */
  box: readonly [number, number, number, number];
  /** A pop's radius, and the radius the lip leaves of it showing, px of the picture */
  ballR: number;
  holeR: number;
  /** Slot centres, px of the picture, row by row from the top left */
  balls: readonly (readonly [number, number])[];
  /** The shadow and rim images' sides, px of the picture (the shadow file is half that, being soft) */
  shadowSide: number;
  rimSide: number;
  /** The files */
  picture: string;
  shadow: string;
  rim: string;
}

const data = /* data */ {"boxes":{"6":{"width":1100,"height":813,"cols":3,"rows":2,"box":[66.9,66.9,1023,729.4],"ballR":124.7,"holeR":112.2,"balls":[[252.6,253.1],[545.9,252.5],[839.3,251.8],[253.2,546.3],[546.5,545.7],[839.9,545.1]],"shadowSide":648,"rimSide":274,"picture":"/img/box-6-444d2030.webp","shadow":"/img/box-6-shadow-39b259c5.webp","rim":"/img/box-6-rim-85ff5651.webp"},"12":{"width":1400,"height":1123,"cols":4,"rows":3,"box":[85.2,85.2,1302,1016.5],"ballR":121.5,"holeR":109.3,"balls":[[265.7,266.9],[551.4,266.3],[837.1,265.7],[1122.8,265.1],[266.3,552.7],[552,552.1],[837.7,551.5],[1123.4,550.9],[266.9,838.4],[552.6,837.8],[838.3,837.2],[1124,836.6]],"shadowSide":632,"rimSide":268,"picture":"/img/box-12-3989f740.webp","shadow":"/img/box-12-shadow-32e66831.webp","rim":"/img/box-12-rim-eb820059.webp"},"24":{"width":1900,"height":1384,"cols":6,"rows":4,"box":[115.6,115.6,1767.1,1239.5],"ballR":112.2,"holeR":100.9,"balls":[[282,284],[545.9,283.4],[809.7,282.9],[1073.5,282.3],[1337.4,281.8],[1601.2,281.2],[282.6,547.8],[546.4,547.3],[810.3,546.7],[1074.1,546.2],[1337.9,545.6],[1601.8,545.1],[283.1,811.7],[547,811.1],[810.8,810.6],[1074.6,810],[1338.5,809.5],[1602.3,808.9],[283.7,1075.6],[547.5,1075],[811.4,1074.5],[1075.2,1073.9],[1339,1073.4],[1602.9,1072.8]],"shadowSide":584,"rimSide":246,"picture":"/img/box-24-16fecd8a.webp","shadow":"/img/box-24-shadow-615a6dad.webp","rim":"/img/box-24-rim-159f5f53.webp"}},"pops":{"raspberry":["/img/box-pop-raspberry-0-a475399a.webp","/img/box-pop-raspberry-1-7c09bd70.webp","/img/box-pop-raspberry-2-dfdd5f52.webp","/img/box-pop-raspberry-3-794c0216.webp","/img/box-pop-raspberry-4-bbd56e7f.webp"],"blueberry":["/img/box-pop-blueberry-0-c68cb556.webp","/img/box-pop-blueberry-1-073e51ef.webp","/img/box-pop-blueberry-2-1dc557af.webp","/img/box-pop-blueberry-3-7af19b4d.webp","/img/box-pop-blueberry-4-c19fcb70.webp"],"caramel":["/img/box-pop-caramel-0-aa10670c.webp","/img/box-pop-caramel-1-541f5c45.webp","/img/box-pop-caramel-2-e5ad3d33.webp","/img/box-pop-caramel-3-8bf9e8aa.webp","/img/box-pop-caramel-4-d80ffa84.webp"],"strawberry":["/img/box-pop-strawberry-0-e5cd0c3e.webp","/img/box-pop-strawberry-1-3b564fbc.webp","/img/box-pop-strawberry-2-f725f8af.webp","/img/box-pop-strawberry-3-ccde9c77.webp","/img/box-pop-strawberry-4-2239bb4c.webp"],"vanilla":["/img/box-pop-vanilla-0-167dab9e.webp","/img/box-pop-vanilla-1-1a0bf680.webp","/img/box-pop-vanilla-2-8c4e7e31.webp","/img/box-pop-vanilla-3-b6c6186a.webp","/img/box-pop-vanilla-4-a74b764f.webp"],"lemon":["/img/box-pop-lemon-0-6fe611bc.webp","/img/box-pop-lemon-1-2dbca62b.webp","/img/box-pop-lemon-2-6b9653ff.webp","/img/box-pop-lemon-3-1f162013.webp","/img/box-pop-lemon-4-527deffc.webp"]},"popSide":260,"popBall":256,"slotScale":{"6":[0.992,0.983,0.99,1.006,0.992,1.005],"12":[0.998,1.003,0.989,1.014,1.012,1.004,0.998,0.992,1.018,0.985,1.012,1.005],"24":[1.019,0.995,1.017,1.007,1.005,0.99,0.986,0.998,0.985,1.016,1.001,1.009,1.009,1.012,1,1.007,1.014,0.981,1.009,1.008,0.987,1.011,0.996,1.006]}} /* end data */ as const satisfies {
  boxes: Record<BoxSize, BoxArt>;
  pops: Record<FlavourId, readonly [string, string, string, string, string]>;
  popSide: number;
  popBall: number;
  slotScale: Record<BoxSize, readonly number[]>;
};

/** The three boxes' pictures */
export const boxArt: Readonly<Record<BoxSize, BoxArt>> = data.boxes;
/** Each flavour's pop, in five speckle variants */
export const popSrc: Readonly<Record<FlavourId, readonly [string, string, string, string, string]>> = data.pops;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop size (about +-2%), by slot index: apply with CSS `scale` */
export const slotScale: Readonly<Record<BoxSize, readonly number[]>> = data.slotScale;
/**
 * Which speckle variant a slot's pop uses: (column + 2 * row) mod 5. Stable, and no slot shares its variant with any slot one or
 * two places away along its row, its column or either diagonal, so pops of one flavour near each other never share a picture.
 * It doesn't depend on the flavour.
 */
export function popVariant(size: BoxSize, slot: number): 0 | 1 | 2 | 3 | 4 {
  const { cols } = boxArt[size];
  return (((slot % cols) + 2 * Math.floor(slot / cols)) % 5) as 0 | 1 | 2 | 3 | 4;
}
