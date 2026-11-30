/* Written by scripts/shape-thumbs.mjs: run it again rather than editing this. The pictures of the three pop shapes in every
   flavour, for the box builder's menu. /img is cached for a year, so every file name carries a hash of the file.

   Every picture is drawn to one scale, SHAPE_PX_PER_CM pixels to the centimetre (a cake pop's head is about 3.8 cm across, a disc
   6.5 cm, a cakesicle 5 x 8 cm), front-on, its stick straight down and centred (axisX), with SHAPE_PAD_CM clear all round and
   the stick's end exactly SHAPE_PAD_CM above the bottom edge. So, to line the three up on one baseline at one scale of s px
   per cm: draw each widthCm * s by heightCm * s and align their bottom edges (or, to sit the stick ends on a line, place each
   stickEnd * s below its top). The head is the coated part (headTop to headBottom, headLeft to headRight); the stick shows
   from headBottom to stickEnd. All in cm from the picture's top left corner. The pictures are 36 px per cm, so a cake pop
   drawn with a 40 px head (10.5 px per cm) is still sharp on a 3x screen. */
import type { FlavourId } from '@/dictionaries';

/** The three pop shapes. Mirrors PopShape (lib/pop-shape.ts); kept local so the art stands on its own. */
type ShapeId = 'cakepop' | 'disc' | 'cakesicle';

/** Where things are in a shape's picture: its size in px, and in cm from its top left corner */
export interface ShapeMetrics {
  /** The picture's intrinsic size, px */
  width: number;
  height: number;
  /** The picture's size, cm: width / SHAPE_PX_PER_CM, height / SHAPE_PX_PER_CM */
  widthCm: number;
  heightCm: number;
  /** The coated head's bounds */
  headTop: number;
  headBottom: number;
  headLeft: number;
  headRight: number;
  /** The bottom of the stick: heightCm - SHAPE_PAD_CM */
  stickEnd: number;
  /** The stick's axis: widthCm / 2 */
  axisX: number;
}

export const SHAPE_PX_PER_CM = 36;
export const SHAPE_PAD_CM = 0.15;

export const shapeMetrics: Record<ShapeId, ShapeMetrics> = {
  cakepop: {
    width: 148,
    height: 314,
    widthCm: 4.111,
    heightCm: 8.722,
    headTop: 0.172,
    headBottom: 4.379,
    headLeft: 0.155,
    headRight: 3.956,
    stickEnd: 8.572,
    axisX: 2.056
  },
  disc: {
    width: 246,
    height: 411,
    widthCm: 6.833,
    heightCm: 11.417,
    headTop: 0.166,
    headBottom: 7.203,
    headLeft: 0.166,
    headRight: 6.667,
    stickEnd: 11.267,
    axisX: 3.417
  },
  cakesicle: {
    width: 180,
    height: 436,
    widthCm: 5,
    heightCm: 12.111,
    headTop: 0.16,
    headBottom: 8.269,
    headLeft: 0.176,
    headRight: 4.824,
    stickEnd: 11.961,
    axisX: 2.5
  }
};

/** Each shape's picture per flavour */
export const shapeSrc: Record<ShapeId, Record<FlavourId, string>> = {
  cakepop: {
    raspberry: '/img/shape-cakepop-raspberry-b7308118.webp',
    blueberry: '/img/shape-cakepop-blueberry-4d3736be.webp',
    caramel: '/img/shape-cakepop-caramel-340d025a.webp',
    strawberry: '/img/shape-cakepop-strawberry-0950af74.webp',
    vanilla: '/img/shape-cakepop-vanilla-8239598e.webp',
    lemon: '/img/shape-cakepop-lemon-e7e39a47.webp'
  },
  disc: {
    raspberry: '/img/shape-disc-raspberry-afbdf9b1.webp',
    blueberry: '/img/shape-disc-blueberry-9dbc412a.webp',
    caramel: '/img/shape-disc-caramel-81a3a8cf.webp',
    strawberry: '/img/shape-disc-strawberry-8754439b.webp',
    vanilla: '/img/shape-disc-vanilla-e4fe0b71.webp',
    lemon: '/img/shape-disc-lemon-c66a0624.webp'
  },
  cakesicle: {
    raspberry: '/img/shape-cakesicle-raspberry-6a4d1e2d.webp',
    blueberry: '/img/shape-cakesicle-blueberry-d580dba8.webp',
    caramel: '/img/shape-cakesicle-caramel-8f189c3c.webp',
    strawberry: '/img/shape-cakesicle-strawberry-cad41d9b.webp',
    vanilla: '/img/shape-cakesicle-vanilla-7315eaec.webp',
    lemon: '/img/shape-cakesicle-lemon-fabe8631.webp'
  }
};

/** The neutral set, for Fill and mix's chips (a shape, not a flavour): the vanilla pictures */
export const neutralShapeSrc: Record<ShapeId, string> = {
  cakepop: shapeSrc.cakepop.vanilla,
  disc: shapeSrc.disc.vanilla,
  cakesicle: shapeSrc.cakesicle.vanilla,
};

/** A shape's picture in a flavour (or the neutral one): its file and intrinsic size, for an <img> or next/image */
export function shapeArt(shape: ShapeId, flavour: FlavourId | 'neutral'): { src: string; width: number; height: number } {
  const { width, height } = shapeMetrics[shape];
  return { src: flavour === 'neutral' ? neutralShapeSrc[shape] : shapeSrc[shape][flavour], width, height };
}
