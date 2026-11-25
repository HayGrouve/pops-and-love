/* Written by scripts/box-pops.mjs: run it again rather than editing this. The pictures of "Create your box" and where things are
   in them. /img is cached for a year, so every file name carries a hash of the file.

   Laying out a box, all in percentages so it scales smoothly:
   - a wrapper the size of the box itself, ratio (x1 - x0) / (y1 - y0) of `box`;
   - the box picture hung over it: left -x0 / (x1 - x0), top -y0 / (y1 - y0), width width / (x1 - x0), height height / (y1 - y0);
     the box's soft shadow on the table hangs outside the wrapper (its section needs overflow-x: clip);
   - for each filled slot, in this order, each centred on its slot centre in `balls` (px of the picture): the shadow image
     (shadowSide wide), the pop image (2 * ballR * popSide / popBall wide, with CSS `scale` from slotScale, never `transform`),
     then the rim image (rimSide wide), which lays the hole's lip over the pop's edge. Empty slots get none of them. */
import { flavourIds, type FlavourId } from '@/dictionaries';

export type BoxSize = 6 | 12 | 24;

export interface BoxArt {
  /** The box picture's size, px */
  width: number;
  height: number;
  /** The box itself inside the picture (x0, y0, x1, y1), px; the rest is room for its shadow on the table */
  box: readonly [number, number, number, number];
  /** A pop's radius and its hole's radius (the lip overlaps the pop by the difference), px of the picture */
  ballR: number;
  holeR: number;
  /** Slot centres, px of the picture, row by row from the top left */
  balls: readonly (readonly [number, number])[];
  /** The shadow and rim images' sides, px of the picture (the shadow file is half that, being soft) */
  shadowSide: number;
  rimSide: number;
  /** The files */
  plate: string;
  shadow: string;
  rim: string;
}

const data = /* data */ {"boxes":{"6":{"width":1100,"height":818,"box":[66.5,66.5,1016.8,724.9],"ballR":124,"holeR":115.3,"balls":[[251,251.5],[542.6,250.9],[834.2,250.3],[251.7,543],[543.2,542.3],[834.8,541.7]],"shadowSide":644,"rimSide":298,"plate":"/img/box-6-82469c42.webp","shadow":"/img/box-6-shadow-a0c4f03a.webp","rim":"/img/box-6-rim-4e82d8f7.webp"},"12":{"width":1400,"height":1129,"box":[84.7,84.7,1294.2,1010.4],"ballR":120.7,"holeR":112.3,"balls":[[264.1,265.3],[548,264.7],[832,264.1],[1116,263.5],[264.7,549.4],[548.6,548.8],[832.6,548.2],[1116.6,547.6],[265.3,833.4],[549.2,832.8],[833.2,832.2],[1117.2,831.6]],"shadowSide":628,"rimSide":290,"plate":"/img/box-12-fa57c4dc.webp","shadow":"/img/box-12-shadow-7223b483.webp","rim":"/img/box-12-rim-c13aa1c1.webp"},"24":{"width":1900,"height":1393,"box":[114.9,114.9,1756.4,1232.1],"ballR":111.5,"holeR":103.7,"balls":[[280.3,282.3],[542.6,281.7],[804.8,281.2],[1067,280.6],[1329.3,280.1],[1591.5,279.5],[280.9,544.6],[543.1,544],[805.4,543.5],[1067.6,542.9],[1329.8,542.4],[1592.1,541.8],[281.4,806.9],[543.7,806.3],[805.9,805.8],[1068.1,805.2],[1330.4,804.7],[1592.6,804.1],[282,1069.2],[544.2,1068.6],[806.5,1068.1],[1068.7,1067.5],[1330.9,1067],[1593.2,1066.4]],"shadowSide":580,"rimSide":268,"plate":"/img/box-24-92b88c4f.webp","shadow":"/img/box-24-shadow-fbb6e13e.webp","rim":"/img/box-24-rim-a6856ff5.webp"}},"pops":{"raspberry":["/img/box-pop-raspberry-0-c729d13b.webp","/img/box-pop-raspberry-1-2213bb96.webp","/img/box-pop-raspberry-2-37ca08d7.webp"],"blueberry":["/img/box-pop-blueberry-0-af0ca2a7.webp","/img/box-pop-blueberry-1-1450f91d.webp","/img/box-pop-blueberry-2-36323648.webp"],"caramel":["/img/box-pop-caramel-0-4d93fb18.webp","/img/box-pop-caramel-1-5b485450.webp","/img/box-pop-caramel-2-25aae8e9.webp"],"strawberry":["/img/box-pop-strawberry-0-ac261e34.webp","/img/box-pop-strawberry-1-2b5bfb08.webp","/img/box-pop-strawberry-2-e402e88d.webp"],"vanilla":["/img/box-pop-vanilla-0-8fe0e8d3.webp","/img/box-pop-vanilla-1-d6b79f53.webp","/img/box-pop-vanilla-2-fc52ead5.webp"],"lemon":["/img/box-pop-lemon-0-17c3ca96.webp","/img/box-pop-lemon-1-6749297c.webp","/img/box-pop-lemon-2-fbac8545.webp"]},"popSide":284,"popBall":280,"slotScale":{"6":[0.992,0.983,0.99,1.006,0.992,1.005],"12":[0.998,1.003,0.989,1.014,1.012,1.004,0.998,0.992,1.018,0.985,1.012,1.005],"24":[1.019,0.995,1.017,1.007,1.005,0.99,0.986,0.998,0.985,1.016,1.001,1.009,1.009,1.012,1,1.007,1.014,0.981,1.009,1.008,0.987,1.011,0.996,1.006]}} /* end data */;

/** The three boxes' pictures */
export const boxArt = data.boxes as unknown as Record<BoxSize, BoxArt>;
/** Each flavour's pop, in three speckle variants */
export const popSrc = data.pops as unknown as Record<FlavourId, readonly [string, string, string]>;
/** A pop image's side over its ball's diameter (the image has a little transparent margin) */
export const POP_SIDE_PER_BALL = data.popSide / data.popBall;
/** Per box size, each slot's pop size (about +-2%), by slot index: apply with CSS `scale` */
export const slotScale = data.slotScale as unknown as Record<BoxSize, readonly number[]>;
/** Which speckle variant a slot's pop uses: stable, and neighbouring pops of one flavour differ */
export const popVariant = (slot: number, flavour: FlavourId): 0 | 1 | 2 =>
  ((slot + flavourIds.indexOf(flavour)) % 3) as 0 | 1 | 2;
