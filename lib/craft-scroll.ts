import { craftPin } from './craft';

/*
 * How the craft pop's opening follows the scroll (components/effects/craft/), as plain arithmetic. --p goes from 0 (closed) to 1
 * (open) between two scroll positions, `from` and `to`, worked out here from the page's measurements. Lengths are in pixels;
 * "down the figure" means from its top edge.
 */

const VISIBLE = 0.55; // how much of the ball is on screen when --p leaves 0: enough to see the lid begin
const TOP = 0.12; // the top label is never nearer the screen's top edge than this, in the screen's height
const SHORT = 0.3; // the way from 0 to 1 is at least this, in the screen's height,
const LONG = 2; // and, not pinned, at most this many balls
const CLEAR = 0.11; // stacked, heading and figure are pinned together only with this much clear above and below them
const PULL = 1 / 50; // how firmly --p is drawn to its place, per millisecond: there in about a quarter of a second
const FRAME = 50; // the longest step of the spring, so a page that hangs does not make the pop jump (ms)
const LANDED = 3; // a browser may land a link to #craft a pixel or two short of `to`: that counts as there

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export interface CraftSizes {
  /** the small viewport's height, which a phone's toolbar does not change */
  screen: number;
  /** the ball's top edge down the figure, and its diameter */
  ball: number;
  diameter: number;
  /** the foot of all the figure shows, down the figure */
  zone: number;
  /** the figure's own height, and the whole grid's (heading beside or under it) without any pinned stretch */
  height: number;
  grid: number;
  /** the heading stands under the figure, not beside it */
  stacked: boolean;
}
/** The scroll positions at which --p is 0 and 1 */
export interface CraftRange {
  from: number;
  to: number;
}
export type PinHow = 'grid' | 'figure';

/** Where the figure's top edge is on screen when --p leaves 0 */
const start = (s: CraftSizes) => s.screen - s.ball - VISIBLE * s.diameter;

/** What is pinned (null: nothing fits, the section just scrolls) and how far down the screen the figure's top edge then stands */
export function pinPlan(s: CraftSizes): { how: PinHow | null; whole: boolean; place: number } {
  const whole = !s.stacked || s.grid <= (1 - 2 * CLEAR) * s.screen;
  let place = Math.max((s.screen - s.zone) / 2, TOP * s.screen);
  if (whole) place = s.stacked ? (s.screen - s.grid) / 2 : Math.max((s.screen - s.height) / 2, TOP * s.screen);
  const fits = (whole ? s.grid : s.height) <= s.screen && place + s.zone <= s.screen;
  return { how: fits ? (whole ? 'grid' : 'figure') : null, whole, place };
}

/** Pinned: `rest` is the pinned box's top edge on the page, `inside` the figure's within it. `pinned` is where the pin takes hold. */
export function pinnedRange(
  s: CraftSizes,
  { rest, inside, place, stretch }: { rest: number; inside: number; place: number; stretch: number },
): CraftRange & { pinned: number } {
  const pinned = rest - (place - inside);
  const to = pinned + craftPin.done * stretch - 1; // a pixel early: a link must land on 1, not .999
  return { pinned, to, from: Math.min(rest + inside - start(s), to - SHORT * s.screen) };
}

/** Not pinned: `top` is the figure's top edge on the page, `land` where a link to #craft puts it on screen */
export function freeRange(s: CraftSizes, { top, land, beside }: { top: number; land: number; beside: boolean }): CraftRange {
  const end = Math.max((s.screen - (beside ? s.height : s.zone)) / 2, TOP * s.screen, land);
  const to = top - end - 1;
  return { to, from: to - Math.max(Math.min(start(s) - end, LONG * s.diameter), SHORT * s.screen) };
}

/** --p for a scroll position */
export const craftTarget = (y: number, { from, to }: CraftRange) => (y >= to - LANDED ? 1 : clamp((y - from) / (to - from)));

/** How far through the pinned stretch a scroll position is; NaN outside it */
export function throughStretch(y: number, pinned: number, stretch: number) {
  const share = (y - pinned) / stretch;
  return share >= 0 && share <= 1 ? share : NaN;
}

/** How far a page held still has to scroll when a box `top` down the screen, that stands `stand` down it, gets `grown` taller */
export const pinShift = (grown: number, stand: number, top: number) =>
  Math.sign(grown) * Math.min(Math.max(stand - top, 0), Math.abs(grown));

export interface Spring {
  p: number;
  /** per millisecond */
  speed: number;
}

/** A weight on a spring that never overshoots, `dt` milliseconds on: the exact step, so any frame length is safe */
export function springStep({ p, speed }: Spring, target: number, dt: number): Spring & { there: boolean } {
  const ms = Math.max(0, Math.min(dt, FRAME));
  const off = p - target;
  const drift = speed + PULL * off;
  const fade = Math.exp(-PULL * ms);
  const next = { p: target + (off + drift * ms) * fade, speed: (speed - PULL * drift * ms) * fade };
  const there = Math.abs(next.p - target) < 0.002 && Math.abs(next.speed) < 0.0002;
  return there ? { p: target, speed: 0, there } : { ...next, there };
}
