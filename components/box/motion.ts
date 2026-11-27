import { staggerDelays, type Box } from '@/lib/box';
import { pictureOf } from './picture';
import type { SlotChange, State } from './state';

/*
 * The builder's motion (#30, #27 item 17; slice 5 of #33). The box contents are the truth and the motion only decorates them: every
 * change is rendered at once, and these helpers lay a short animation over it, never holding up a tap or a control. All of it is
 * CSS keyframes on `transform` and `opacity` (components/box/box.css, "Motion"); the script only says which element plays what, when.
 *   - Drops: a pop that goes in carries data-drop (and its stagger as an animation delay) for as long as it stays, so a later render
 *     never restarts or cuts its drop. The builder keeps that list (`Drops`) and hands it to the box picture.
 *   - Lifts: a pop taken out is gone from the DOM at once; a copy of its shadow, pop and lip (a ghost, taken just before the render,
 *     from wherever a running drop or hover had it) lifts out over the empty hole and removes itself.
 *   - A size change: a copy of the old box fades out over the new one, already laid in.
 *   - A step change: a same-document View Transition with the box as its one shared element (see `StepSwap`).
 * With reduced motion none of it runs: no ghosts, no copies, no View Transition, and the stylesheet gates every keyframe. The price
 * flash, which is information, stays (opacity only).
 */

/** Pop drop, lift, size crossfade, step morph: ms (#30 "Durations at a glance"); the stylesheet holds the same numbers */
export const DROP_MS = 320;
export const LIFT_MS = 200;
/** The strip's small copy: its pops only fade, in and out */
export const STRIP_FADE_MS = 150;
export const CROSSFADE_MS = 240;
export const MORPH_MS = 400;
/** The longest a step change may wait, from the tap, for its morph to start (the swap done, both states snapshotted); after that
    the transition is skipped and the new step simply shows */
export const SWAP_WAIT_MS = 250;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The pops dropping in: slot → animation delay in ms. A slot's entry lasts as long as its pop. */
export type Drops = ReadonlyMap<number, number>;

/** Drop delays for slots filled at once, in slot order with the Fill stagger (capped at 360 ms), all starting `after` ms from now */
export function dropDelays(slots: readonly number[], after = 0): [number, number][] {
  const sorted = [...slots].sort((a, b) => a - b);
  const delays = staggerDelays(sorted.length, 'drop');
  return sorted.map((slot, i) => [slot, after + delays[i]]);
}

type Layer = 'shadow' | 'pop' | 'rim';
const LAYERS: Layer[] = ['shadow', 'pop', 'rim'];

interface Ghost {
  /** The picture's layer box (.boxpic__pic) the copy goes back into */
  pic: Element;
  layer: Layer;
  el: HTMLElement;
  delay: number;
}

/**
 * Before a render that takes pops out: a copy of each removed slot's shadow, pop and lip, in the big box and the strip, frozen where
 * they are drawn now (a running drop or the hover lift included), so the lift starts from there. Clear's lifts are staggered in
 * reverse slot order (capped at 200 ms); a single pop lifts at once. The strip's copies only fade.
 */
export function captureLeaving(root: HTMLElement | null, removed: SlotChange['removed']): Ghost[] {
  if (!root || removed.length === 0) return [];
  const slots = removed.map((r) => r.slot).sort((a, b) => a - b);
  const delays = staggerDelays(slots.length, 'lift');
  const ghosts: Ghost[] = [];
  root.querySelectorAll('.boxpic__pic').forEach((pic) => {
    const strip = !!pic.closest('.box__strip');
    slots.forEach((slot, i) => {
      for (const layer of LAYERS) {
        const el = pic.querySelector<HTMLElement>(`:scope > .boxpic__${layer}[data-slot="${slot}"]`);
        if (!el) continue;
        const now = getComputedStyle(el);
        const copy = el.cloneNode() as HTMLElement;
        copy.className = `boxpic__ghost boxpic__ghost--${layer}`;
        copy.removeAttribute('data-slot');
        copy.dataset.leaving = String(slot);
        copy.removeAttribute('data-drop');
        copy.removeAttribute('data-hover');
        copy.style.animationDelay = '';
        copy.style.removeProperty('--d');
        copy.style.transform = now.transform;
        copy.style.opacity = now.opacity;
        ghosts.push({ pic, layer, el: copy, delay: strip ? 0 : delays[i] });
      }
    });
  });
  return ghosts;
}

/**
 * After the render: each copy goes back into its layer (shadows under every pop, pops under every lip) and lifts out (in the strip,
 * fades). A picture's copies go all together once its last has ended (each stays invisible meanwhile), so a staggered Clear costs the
 * page one layout, not one a frame.
 */
export function playLeaving(ghosts: Ghost[]) {
  const byPic = new Map<Element, { placed: HTMLElement[]; last: HTMLElement; end: number }>();
  for (const ghost of ghosts) {
    const { pic, layer, el, delay } = ghost;
    if (!pic.isConnected) continue;
    const before =
      layer === 'shadow'
        ? pic.querySelector(':scope > .boxpic__pop, :scope > .boxpic__ghost--pop, :scope > .boxpic__rim')
        : layer === 'pop'
          ? pic.querySelector(':scope > .boxpic__rim, :scope > .boxpic__ghost--rim')
          : null;
    pic.insertBefore(el, before);
    if (delay) el.style.setProperty('--d', `${delay}ms`);
    const end = delay + (pic.closest('.box__strip') ? STRIP_FADE_MS : LIFT_MS);
    const batch = byPic.get(pic);
    if (!batch) byPic.set(pic, { placed: [el], last: el, end });
    else {
      batch.placed.push(el);
      if (end >= batch.end) Object.assign(batch, { last: el, end });
    }
  }
  for (const { placed, last, end } of byPic.values()) removeAfterAnimation(last, end, placed);
}

/**
 * While pops drop, the big box's layers are promoted (will-change, the stylesheet's [data-dropping]); they come down together once
 * the last drop is over. A pop's transform going back to none as its own drop ends would otherwise lay the page out again on every
 * frame of a staggered Fill. One per builder; `hold` again extends the time.
 */
export class DropLayers {
  private timer = 0;
  private until = 0;
  private pic: Element | null = null;

  hold(stage: HTMLElement | null, drops: Iterable<number>) {
    const pic = stage?.querySelector(':scope > .boxpic');
    const longest = Math.max(-1, ...drops);
    if (!pic || longest < 0) return;
    const until = performance.now() + longest + DROP_MS + 50;
    if (pic !== this.pic) this.release();
    else if (until <= this.until) return;
    this.pic = pic;
    this.until = until;
    pic.setAttribute('data-dropping', '');
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.release(), until - performance.now());
  }

  release() {
    clearTimeout(this.timer);
    this.pic?.removeAttribute('data-dropping');
    this.pic = null;
    this.until = 0;
  }
}

/**
 * What a commit moves (#30), worked out before its render while the old pops and box are still drawn: the drops it starts (and
 * keeps), how a step's view comes in, and `play`, to run once the new state is rendered (lifts, the size crossfade, the promoted
 * layers). Another tab's change and reduced motion move nothing; a step change starts no drop.
 */
export function planMotion(
  before: State,
  next: State,
  { remote, root, stage, layers }: { remote: boolean; root: HTMLElement | null; stage: HTMLElement | null; layers: () => DropLayers },
) {
  const stepChange = next.step !== before.step;
  const moving = !remote && !reducedMotion();
  const morph = stepChange && !remote && StepSwap.morphs(root);
  const entry: Entry = stepChange ? (remote ? null : morph ? 'morph' : 'swap') : before.entry;
  let leaving: Ghost[] = [];
  let resized: ReturnType<typeof captureBox> = null;
  let drops = new Map(before.drops);
  const started: number[] = [];
  if (stepChange || remote) drops = new Map();
  else if (next.box !== before.box) {
    if (next.box.size !== before.box.size) {
      // a size change on the same step (the slider, "Make it a box of 14", an Undo): every pop is laid in afresh under the old box's
      // fading copy; pops that come in with it (the "Make it a box of 14" pop, the pops an Undo brings back) drop once it is over
      drops = new Map();
      // nothing to crossfade when the drawn box is the same picture with the same pops (TEMP: an 8 and a 10 share the 12's)
      if (moving && !samePicture(before.box, next.box)) {
        resized = captureBox(stage);
        const added = next.box.order.length - before.box.order.length;
        if (added > 0) drops = new Map(dropDelays(next.box.order.slice(-added), CROSSFADE_MS));
        started.push(...drops.values());
      }
    } else if (next.change) {
      for (const { slot } of next.change.removed) drops.delete(slot);
      if (moving) {
        leaving = captureLeaving(root, next.change.removed);
        for (const [slot, delay] of dropDelays(next.change.added)) {
          drops.set(slot, delay);
          started.push(delay);
        }
      }
    }
  }
  return {
    drops: drops as Drops,
    entry,
    morph,
    play() {
      playLeaving(leaving);
      playCrossfade(resized, stage);
      // the box's layers stay promoted until the last drop this change started is over
      if (started.length) layers().hold(stage, started);
    },
  };
}

/** Whether two boxes are drawn exactly alike: the same picture, the same pop in every slot */
function samePicture(a: Box, b: Box) {
  const [pa, pb] = [pictureOf(a), pictureOf(b)];
  return pa.size === pb.size && pa.slots.every((pop, i) => pop?.flavour === pb.slots[i]?.flavour && pop?.size === pb.slots[i]?.size);
}

/** Before a render that changes the box size on the same step: a copy of the big box as drawn now, and where it is */
export function captureBox(stage: HTMLElement | null) {
  const pic = stage?.querySelector<HTMLElement>(':scope > .boxpic:not(.boxpic--leaving)');
  if (!stage || !pic) return null;
  const copy = pic.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('.boxpic__ghost').forEach((ghost) => ghost.remove());
  copy.querySelectorAll('[data-drop]').forEach((el) => {
    el.removeAttribute('data-drop');
    (el as HTMLElement).style.animationDelay = '';
  });
  copy.querySelectorAll('[data-slot]').forEach((el) => el.removeAttribute('data-slot'));
  copy.removeAttribute('role');
  copy.removeAttribute('aria-label');
  copy.setAttribute('aria-hidden', 'true');
  copy.className = 'boxpic boxpic--leaving';
  return { copy, rect: pic.getBoundingClientRect() };
}

/** After the render: the old box's copy lies over the new box exactly where the old one was drawn, and fades out (0.24 s). A copy
    still fading from the step before goes first, so a fast drag never stacks them. */
export function playCrossfade(captured: ReturnType<typeof captureBox>, stage: HTMLElement | null) {
  if (!captured || !stage?.isConnected) return;
  stage.querySelectorAll(':scope > .boxpic--leaving').forEach((old) => old.remove());
  const { copy, rect } = captured;
  const at = stage.getBoundingClientRect();
  Object.assign(copy.style, {
    left: `${rect.left - at.left}px`,
    top: `${rect.top - at.top}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
  });
  stage.append(copy);
  removeAfterAnimation(copy, CROSSFADE_MS);
}

/** Removes a copy (with `also`) once its animation ends, or after `ms` (and a frame or two) if it never runs */
function removeAfterAnimation(el: HTMLElement, ms: number, also: HTMLElement[] = [el]) {
  const done = () => {
    clearTimeout(timer);
    for (const copy of also) copy.remove();
  };
  const timer = window.setTimeout(done, ms + 100);
  el.addEventListener('animationend', done, { once: true });
  el.addEventListener('animationcancel', done, { once: true });
}

/** The element that is "the box" on either step: the big box */
function boxOnStep(root: HTMLElement): Element | null {
  return root.querySelector('.box__stage > .boxpic');
}

/** How a step's view came in: through the morph, an instant swap, or quietly (a restored box, another tab) */
export type Entry = 'morph' | 'swap' | null;

/**
 * Step changes (#30 item 6): the DOM swap inside a same-document View Transition. The builder is `box-step` (it crossfades, 0.2 s)
 * and the box is `box-pic` (it morphs, 0.4 s): only while a transition runs, on the box on screen before and the box on screen after,
 * so one element carries the name at a time. `:root` has none, so nothing outside the
 * builder takes part. The update callback renders the latest state (a skipped transition's callback still runs, and must never
 * undo a newer step), then moves focus and makes any scroll, all in the same task as the swap.
 * Without View Transitions, with reduced motion, and for another tab's change: the swap happens at once, with no fade.
 */
export class StepSwap {
  private running: ViewTransition | null = null;

  /** `heading`: where focus goes back to if a tap during the morph (which lands on the transition's overlay) dropped it on <body> */
  constructor(private heading: () => HTMLElement | null) {}

  /** Whether a step change now runs the morph: View Transitions supported and motion allowed */
  static morphs(root: HTMLElement | null) {
    return !!root && !reducedMotion() && typeof document.startViewTransition === 'function';
  }

  /** `update` renders the latest state; `morph` says whether its view comes in through the morph */
  swap(root: HTMLElement | null, update: () => void, morph: boolean) {
    const previous = this.running;
    this.running = null;
    // a running transition is skipped: its update callback still runs (rendering the latest state), and this one starts from there
    previous?.skipTransition();
    if (!morph || !root) {
      update();
      return;
    }
    unname(root);
    root.setAttribute('data-vt', '');
    boxOnStep(root)?.setAttribute('data-vt-box', '');
    let started = false;
    let watchdog = 0;
    const vt = document.startViewTransition(() => {
      root.querySelectorAll('[data-vt-box]').forEach((el) => el.removeAttribute('data-vt-box'));
      update();
      // the box on screen now carries the name: the new state's box for this transition; for a skipped one's late callback, the
      // box the running transition captures as its old state
      boxOnStep(root)?.setAttribute('data-vt-box', '');
    });
    this.running = vt;
    // a tap never waits on the morph: if it hasn't started this long after the tap (the swap not run, or the snapshots not taken: a
    // busy or throttled page, a frozen screen), the transition is skipped and the new step simply shows (the callback still runs)
    watchdog = window.setTimeout(() => {
      if (!started) vt.skipTransition();
    }, SWAP_WAIT_MS);
    vt.ready.then(
      () => {
        started = true;
        clearTimeout(watchdog);
      },
      // a skipped transition rejects `ready`: expected, not an error
      () => clearTimeout(watchdog),
    );
    vt.finished.finally(() => {
      if (this.running === vt) this.running = null;
      if (this.running) return;
      unname(root);
      const heading = this.heading();
      if (heading && (document.activeElement === document.body || !document.activeElement)) heading.focus({ preventScroll: true });
    });
  }
}

function unname(root: HTMLElement) {
  root.removeAttribute('data-vt');
  root.querySelectorAll('[data-vt-box]').forEach((el) => el.removeAttribute('data-vt-box'));
}
