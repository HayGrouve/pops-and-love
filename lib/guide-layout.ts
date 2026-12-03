/*
 * Where things go in the flavour guide (components/effects/flavours/), as plain arithmetic on rectangles: the speech bubble under
 * its pop, and the little • • • bubble of a hint. Everything is in pixels on screen.
 */

/** A rectangle on screen; a DOMRect is one */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
export interface Size {
  width: number;
  height: number;
}
/** Something to keep clear of, and by how much */
export interface Keep {
  box: Box;
  gap: number;
}
export type Side = 'top' | 'bottom';
/** A hint's place: over the ball, or on its right or left shoulder */
export type Spot = 'over' | 'r' | 'l';

const MARGIN = 12; // the bubble from the screen's edges, and its tail from the bubble's own
const GAP = 28; // the bubble from its ball
const TIP = 4; // the tail's tip from its ball
const NEIGHBOUR = 6; // the bubble from the balls beside it

/** A ball's middle and radius once its pop has come forward (`lifts`: motion is allowed, so it rises and grows) */
export function liftedBall(ball: Box, lifts: boolean) {
  const width = ball.right - ball.left;
  return {
    x: ball.left + width / 2,
    y: ball.top + width / 2 - (lifts ? width * 0.16 : 0),
    r: (width / 2) * (lifts ? 1.07 : 1),
  };
}

export interface BubblePlace {
  x: number;
  y: number;
  /** Which of its sides the tail is on: 'top' hangs under the ball, 'bottom' stands over it */
  side: Side;
  /** The tail's upright edge, from the bubble's left, its length, and the way it leans */
  tail: number;
  reach: number;
  lean: 'l' | 'r';
}

/**
 * The bubble hangs under its ball, so that it covers neither that ball nor the pops beside it. It goes over the ball only where
 * that keeps it among the pops and below would run off the screen or onto the next row. It is centred on the ball and moved
 * sideways only to stay inside the guide. `side` is the side chosen before, kept so that it never flips while the page scrolls;
 * null chooses afresh. Null comes back once half the ball has left the screen: time to close.
 */
export function placeBubble(at: {
  ball: Box;
  /** every other pop's ball */
  others: Box[];
  guide: Box;
  bubble: Size;
  screen: Size;
  lifts: boolean;
  side: Side | null;
}): BubblePlace | null {
  const { ball, others, guide, screen } = at;
  const { width: w, height: h } = at.bubble;
  const { x: cx, y: cy, r } = liftedBall(ball, at.lifts);
  if (cy < 0 || cy > screen.height) return null;

  const lo = Math.max(MARGIN, guide.left);
  const hi = Math.min(screen.width - MARGIN, guide.right) - w;
  const middle = guide.left + (guide.right - guide.left - w) / 2;
  const x = hi < lo ? Math.max(MARGIN, Math.min(middle, screen.width - MARGIN - w)) : Math.max(lo, Math.min(cx - w / 2, hi));
  const across = (o: Box) => o.left < x + w && o.right > x;

  const below = cy + r + GAP;
  const above = cy - r - GAP - h;
  const foot = (o: Box) => o.top + (o.right - o.left);
  const onBalls = () => others.some((o) => o.top > ball.bottom && across(o) && o.top < below + h && foot(o) > below);
  const overFits = above >= Math.max(MARGIN, guide.top);
  const side = at.side ?? (overFits && (onBalls() || below + h > screen.height - MARGIN) ? 'bottom' : 'top');

  let y = side === 'top' ? below : above;
  for (const o of others) {
    if (!across(o) || o.top > ball.bottom || o.bottom < ball.top) continue; // only the balls of its own row
    y = side === 'top' ? Math.max(y, foot(o) + NEIGHBOUR) : Math.min(y, o.top - NEIGHBOUR - h);
  }
  const reach = side === 'top' ? y - (cy + r + TIP) : cy - r - TIP - (y + h);
  const tail = Math.min(Math.max(cx - x, MARGIN), w - MARGIN);
  return { x, y, side, tail, reach, lean: tail < w / 2 ? 'r' : 'l' };
}

/** Does the bubble lie over these words? (`top`: of their label, whose tick stands above them) */
export const coversWords = (place: BubblePlace, bubble: Size, words: Box, top: number) =>
  words.left < place.x + bubble.width && words.right > place.x && top < place.y + bubble.height && words.bottom > place.y;

/** The greeting's bubble and its tail (30px wide), as boxes for a hint to keep clear of */
export function bubbleShapes(place: BubblePlace, bubble: Size): Box[] {
  const { x, y, reach } = place;
  const bottom = y + bubble.height;
  const left = x + place.tail - (place.lean === 'l' ? 30 : 0);
  const top = place.side === 'top' ? y - reach : bottom;
  return [
    { left: x, top: y, right: x + bubble.width, bottom },
    { left, top, right: left + 30, bottom: top + reach },
  ];
}

/** Is most of the guide in view, or most of the screen full of it (a phone, where it is the taller)? */
export const mostlyInView = (visible: number, height: number, screen: number) => visible >= 0.6 * Math.min(height, screen);

/** Is the ball wholly on screen, with room under it for most of its bubble (at most the foot of its list below the fold)? */
export function roomToGreet(ball: Box, bubbleHeight: number, screen: number, lifts: boolean) {
  if (ball.top < 0 || ball.bottom > screen) return false;
  const { y, r } = liftedBall(ball, lifts);
  return y + r + GAP + 0.75 * bubbleHeight <= screen;
}

/** A hint's places in the order to try them: over the ball, then the shoulder towards the middle of the row, then the other */
export function hintSpots(ball: Box, row: Box): Spot[] {
  const middle = (b: Box) => b.left + (b.right - b.left) / 2;
  return middle(ball) < middle(row) ? ['over', 'r', 'l'] : ['over', 'l', 'r'];
}

const clear = (a: Box, { box: b, gap }: Keep) =>
  a.right <= b.left - gap || a.left >= b.right + gap || a.bottom <= b.top - gap || a.top >= b.bottom + gap;

/** Is a hint's little bubble, with its tail, wholly on screen and clear of everything in `keep`? */
export const hintFits = (peep: Box, tail: Box, keep: Keep[], screen: Size) =>
  peep.top >= 0 &&
  peep.left >= 0 &&
  peep.right <= screen.width &&
  tail.bottom <= screen.height &&
  keep.every((k) => clear(peep, k) && clear(tail, k));
