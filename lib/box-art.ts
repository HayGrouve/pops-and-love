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
import type { BoxSize } from '@/lib/box';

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

const data = /* data */ {"boxes":{"6":{"width":1100,"height":813,"cols":3,"rows":2,"box":[66.9,66.9,1023,729.4],"ballR":124.7,"holeR":112.2,"balls":[[252.6,253.1],[545.9,252.5],[839.3,251.8],[253.2,546.3],[546.5,545.7],[839.9,545.1]],"shadowSide":648,"rimSide":274,"picture":"/img/box-6-7da606e5.webp","shadow":"/img/box-6-shadow-dccd3583.webp","rim":"/img/box-6-rim-85ff5651.webp"},"12":{"width":1400,"height":1123,"cols":4,"rows":3,"box":[85.2,85.2,1302,1016.5],"ballR":121.5,"holeR":109.3,"balls":[[265.7,266.9],[551.4,266.3],[837.1,265.7],[1122.8,265.1],[266.3,552.7],[552,552.1],[837.7,551.5],[1123.4,550.9],[266.9,838.4],[552.6,837.8],[838.3,837.2],[1124,836.6]],"shadowSide":632,"rimSide":268,"picture":"/img/box-12-6d066293.webp","shadow":"/img/box-12-shadow-be6d71cb.webp","rim":"/img/box-12-rim-cdc59848.webp"},"24":{"width":1900,"height":1384,"cols":6,"rows":4,"box":[115.6,115.6,1767.1,1239.5],"ballR":112.2,"holeR":100.9,"balls":[[282,284],[545.9,283.4],[809.7,282.9],[1073.5,282.3],[1337.4,281.8],[1601.2,281.2],[282.6,547.8],[546.4,547.3],[810.3,546.7],[1074.1,546.2],[1337.9,545.6],[1601.8,545.1],[283.1,811.7],[547,811.1],[810.8,810.6],[1074.6,810],[1338.5,809.5],[1602.3,808.9],[283.7,1075.6],[547.5,1075],[811.4,1074.5],[1075.2,1073.9],[1339,1073.4],[1602.9,1072.8]],"shadowSide":584,"rimSide":246,"picture":"/img/box-24-65339ca5.webp","shadow":"/img/box-24-shadow-2fbbb639.webp","rim":"/img/box-24-rim-109be5a5.webp"}},"pops":{"raspberry":["/img/box-pop-raspberry-0-d6bfc4a5.webp","/img/box-pop-raspberry-1-58d35209.webp","/img/box-pop-raspberry-2-b2da1108.webp","/img/box-pop-raspberry-3-47c8a069.webp"],"blueberry":["/img/box-pop-blueberry-0-9369041a.webp","/img/box-pop-blueberry-1-90e0b923.webp","/img/box-pop-blueberry-2-9da9c7cd.webp","/img/box-pop-blueberry-3-1d6e0d9d.webp"],"caramel":["/img/box-pop-caramel-0-ca330656.webp","/img/box-pop-caramel-1-8f2921ff.webp","/img/box-pop-caramel-2-8cb5d3ed.webp","/img/box-pop-caramel-3-cbf8e6e9.webp"],"strawberry":["/img/box-pop-strawberry-0-80b3337d.webp","/img/box-pop-strawberry-1-07575184.webp","/img/box-pop-strawberry-2-e8e0dc7a.webp","/img/box-pop-strawberry-3-9b32bc97.webp"],"vanilla":["/img/box-pop-vanilla-0-c9ea5dba.webp","/img/box-pop-vanilla-1-48d11fdc.webp","/img/box-pop-vanilla-2-45aabad5.webp","/img/box-pop-vanilla-3-ebb0ede1.webp"],"lemon":["/img/box-pop-lemon-0-7109f44b.webp","/img/box-pop-lemon-1-17622496.webp","/img/box-pop-lemon-2-ba119efb.webp","/img/box-pop-lemon-3-469484a4.webp"]},"popSide":284,"popBall":280,"slotScale":{"6":[0.992,0.983,0.99,1.006,0.992,1.005],"12":[0.998,1.003,0.989,1.014,1.012,1.004,0.998,0.992,1.018,0.985,1.012,1.005],"24":[1.019,0.995,1.017,1.007,1.005,0.99,0.986,0.998,0.985,1.016,1.001,1.009,1.009,1.012,1,1.007,1.014,0.981,1.009,1.008,0.987,1.011,0.996,1.006]}} /* end data */ as const satisfies {
  boxes: Record<BoxSize, BoxArt>;
  pops: Record<FlavourId, readonly [string, string, string, string]>;
  popSide: number;
  popBall: number;
  slotScale: Record<BoxSize, readonly number[]>;
};

/** The three boxes' pictures */
export const boxArt: Readonly<Record<BoxSize, BoxArt>> = data.boxes;
/** Each flavour's pop, in four speckle variants */
export const popSrc: Readonly<Record<FlavourId, readonly [string, string, string, string]>> = data.pops;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop size (about +-2%), by slot index: apply with CSS `scale` */
export const slotScale: Readonly<Record<BoxSize, readonly number[]>> = data.slotScale;
/**
 * Which speckle variant a slot's pop uses: (row mod 2) * 2 + (column mod 2), a 2x2 tile over the box. Stable, and of a slot's
 * eight neighbours (side by side, above and below, and all four diagonals) none uses the same variant, so two pops of one
 * flavour never share a picture when they touch. It doesn't depend on the flavour.
 */
export function popVariant(size: BoxSize, slot: number): 0 | 1 | 2 | 3 {
  const { cols } = boxArt[size];
  return (((Math.floor(slot / cols) % 2) * 2 + (slot % cols) % 2)) as 0 | 1 | 2 | 3;
}
