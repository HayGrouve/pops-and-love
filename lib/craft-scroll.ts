import { craftPin } from './craft';

/* How the craft pop opens with the scroll: --p goes from 0 (closed) to 1 (open) between two scroll positions */

const BALL_ON_SCREEN_AT_START = 0.55;
const LABEL_MARGIN = 0.12; // the top label from the screen's edge, in screens
const SHORTEST_IN_SCREENS = 0.3;
const LONGEST_IN_BALLS = 2; // where nothing is pinned
const GRID_MARGIN = 0.11; // a stacked grid is pinned whole only with this much room, in screens
const SPRING = 1 / 50; // there in about a quarter of a second
const LONGEST_STEP_MS = 50; // after a hang the pop moves on, it doesn't jump
const LANDING_SLACK_PX = 3; // browsers may land a link a pixel or two short

const clamp = (value: number) => Math.min(1, Math.max(0, value));

export interface CraftSizes {
  screen: number;
  /** the ball's top edge, from the figure's */
  ball: number;
  diameter: number;
  /** the foot of all it shows */
  zone: number;
  /** without any stretch */
  height: number;
  grid: number;
  stacked: boolean;
}
export interface CraftRange {
  from: number;
  to: number;
}
export type PinHow = 'grid' | 'figure';

/** The figure's top edge on screen at --p 0 */
const start = (s: CraftSizes) => s.screen - s.ball - BALL_ON_SCREEN_AT_START * s.diameter;

/** What is pinned (null: nothing fits) and where the figure's top edge then stands on screen */
export function pinPlan(s: CraftSizes): { how: PinHow | null; whole: boolean; place: number } {
  const whole = !s.stacked || s.grid <= (1 - 2 * GRID_MARGIN) * s.screen;
  let place = Math.max((s.screen - s.zone) / 2, LABEL_MARGIN * s.screen);
  if (whole) place = s.stacked ? (s.screen - s.grid) / 2 : Math.max((s.screen - s.height) / 2, LABEL_MARGIN * s.screen);
  const fits = (whole ? s.grid : s.height) <= s.screen && place + s.zone <= s.screen;
  return { how: fits ? (whole ? 'grid' : 'figure') : null, whole, place };
}

/** Pinned: `rest` is the pinned box's top on the page, `inside` the figure's within it */
export function pinnedRange(
  s: CraftSizes,
  { rest, inside, place, stretch }: { rest: number; inside: number; place: number; stretch: number },
): CraftRange & { pinned: number } {
  const pinned = rest - (place - inside);
  const to = pinned + craftPin.done * stretch - 1; // a pixel early
  return { pinned, to, from: Math.min(rest + inside - start(s), to - SHORTEST_IN_SCREENS * s.screen) };
}

/** Not pinned: `top` is the figure's on the page, `land` where a link puts it on screen */
export function freeRange(s: CraftSizes, { top, land, beside }: { top: number; land: number; beside: boolean }): CraftRange {
  const end = Math.max((s.screen - (beside ? s.height : s.zone)) / 2, LABEL_MARGIN * s.screen, land);
  const to = top - end - 1;
  return { to, from: to - Math.max(Math.min(start(s) - end, LONGEST_IN_BALLS * s.diameter), SHORTEST_IN_SCREENS * s.screen) };
}

export const craftTarget = (y: number, { from, to }: CraftRange) =>
  y >= to - LANDING_SLACK_PX ? 1 : clamp((y - from) / (to - from));

/** NaN outside the stretch */
export function throughStretch(y: number, pinned: number, stretch: number) {
  const share = (y - pinned) / stretch;
  return share >= 0 && share <= 1 ? share : NaN;
}

/** The scroll that keeps the screen still as the section gets `grown` taller. `gone`: what stands still is above the screen. */
export const pinShift = (grown: number, stand: number, top: number, gone = false) =>
  gone && grown > 0 ? grown : Math.sign(grown) * Math.min(Math.max(stand - top, 0), Math.abs(grown));

export interface Spring {
  p: number;
  speed: number;
}

/** A weight on a spring that never overshoots: the exact step, so any frame length is safe */
export function springStep({ p, speed }: Spring, target: number, dt: number): Spring & { there: boolean } {
  const ms = Math.max(0, Math.min(dt, LONGEST_STEP_MS));
  const off = p - target;
  const drift = speed + SPRING * off;
  const fade = Math.exp(-SPRING * ms);
  const next = { p: target + (off + drift * ms) * fade, speed: (speed - SPRING * drift * ms) * fade };
  const there = Math.abs(next.p - target) < 0.002 && Math.abs(next.speed) < 0.0002;
  return there ? { p: target, speed: 0, there } : { ...next, there };
}
