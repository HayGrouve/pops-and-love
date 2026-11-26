import type { Box, BoxSize, Slot } from '@/lib/box';
import { boxArt, type PictureSize } from '@/lib/box-art';

/*
 * TEMP until feat/box-art-sizes is merged: that branch draws a picture for every box size (and pop sizes), and BoxPicture takes any
 * box directly; then this file goes. Until then only the boxes of 6, 12 and 24 are drawn, so a box of any other size is shown in the
 * smallest picture that has a slot for each of its pops (8 and 10 in the 12, 14 to 22 in the 24), its extra holes left empty. Every
 * pop is drawn at one size whatever its pop size.
 */

/** The picture a box size is drawn in */
export function pictureSize(size: BoxSize): PictureSize {
  return size <= 6 ? 6 : size <= 12 ? 12 : 24;
}

/** What BoxPicture draws for a box: its picture's size and the slots padded with empty ones to that picture's slot count */
export function pictureOf(box: Box): { size: PictureSize; slots: Slot[] } {
  const size = pictureSize(box.size);
  return { size, slots: [...box.slots, ...Array<Slot>(size - box.size).fill(null)] };
}

/** A box size's shadow and lip pictures, fetched as the size is chosen so its first pop has them */
export function preloadPicture(size: BoxSize) {
  const art = boxArt[pictureSize(size)];
  for (const src of [art.shadow, art.rim]) new Image().src = src;
}
