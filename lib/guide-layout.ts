/* Where bubbles and hints go in the flavour guide (components/effects/flavours/): plain arithmetic, in pixels on screen */

/** A DOMRect is one */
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
/** Keep this far clear of it */
export interface Keep {
  box: Box;
  gap: number;
}
export type Side = 'top' | 'bottom';
/** A hint's place: over the ball, or on a shoulder */
export type Spot = 'over' | 'r' | 'l';

const MARGIN = 12; // the bubble from the screen's edges, its tail from its own
const GAP = 28; // the bubble from its ball
const TIP = 4; // the tail's tip from its ball
const NEIGHBOUR = 6; // the bubble from the balls beside it

/** A ball's middle and radius once its pop has come forward (`lifts`: motion is allowed) */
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
  /** The side its tail is on: 'top' hangs under the ball, 'bottom' stands over it */
  side: Side;
  /** The tail's upright edge (from the bubble's left), length and lean */
  tail: number;
  reach: number;
  lean: 'l' | 'r';
}

/** The bubble hangs under its ball, or goes over it where below would run off the screen or onto the next row. `side`: the one
    chosen before, kept so that it never flips on a scroll; null chooses. Returns null once half the ball is off screen: close. */
export function placeBubble(at: {
  ball: Box;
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

/** Does the bubble lie over these words? (`top`: of their label) */
export const coversWords = (place: BubblePlace, bubble: Size, words: Box, top: number) =>
  words.left < place.x + bubble.width && words.right > place.x && top < place.y + bubble.height && words.bottom > place.y;

/** Does the bubble come within `gap` of it? */
export const reaches = (place: BubblePlace, bubble: Size, { box, gap }: Keep) =>
  box.left - gap < place.x + bubble.width &&
  box.right + gap > place.x &&
  box.top - gap < place.y + bubble.height &&
  box.bottom + gap > place.y;

/** A bubble and its tail (30px wide) as boxes */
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

/** Most of the guide is in view, or most of the screen is full of it */
export const mostlyInView = (visible: number, height: number, screen: number) => visible >= 0.6 * Math.min(height, screen);

/** The ball is on screen, with room under it for most of its bubble */
export function roomToGreet(ball: Box, bubbleHeight: number, screen: number, lifts: boolean) {
  if (ball.top < 0 || ball.bottom > screen) return false;
  const { y, r } = liftedBall(ball, lifts);
  return y + r + GAP + 0.75 * bubbleHeight <= screen;
}

/** In the order to try them: the shoulder towards the middle of the row before the other */
export function hintSpots(ball: Box, row: Box): Spot[] {
  const middle = (b: Box) => b.left + (b.right - b.left) / 2;
  return middle(ball) < middle(row) ? ['over', 'r', 'l'] : ['over', 'l', 'r'];
}

const clear = (a: Box, { box: b, gap }: Keep) =>
  a.right <= b.left - gap || a.left >= b.right + gap || a.bottom <= b.top - gap || a.top >= b.bottom + gap;

export const hintFits = (peep: Box, tail: Box, keep: Keep[], screen: Size) =>
  peep.top >= 0 &&
  peep.left >= 0 &&
  peep.right <= screen.width &&
  tail.bottom <= screen.height &&
  keep.every((k) => clear(peep, k) && clear(tail, k));
