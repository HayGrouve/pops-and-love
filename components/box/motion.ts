import { staggerDelays } from '@/lib/box';
import type { SlotChange, State } from './state';

/*
 * Motion decorates changes already rendered, never holding up a tap: keyframes on transform and opacity (box.css, "Motion"), the
 * script saying which element plays what, when. A pop that goes in keeps data-drop while it stays, so no render restarts its drop;
 * one taken out goes at once and a copy lifts over the hole; a size change fades a copy of the old box; a step change is a View
 * Transition. With reduced motion none of it runs.
 */

/** ms; the stylesheet holds the same numbers */
export const DROP_MS = 320;
export const LIFT_MS = 200;
/** The strip's pops only fade */
export const STRIP_FADE_MS = 150;
export const CROSSFADE_MS = 240;
/** How long a step change waits for its morph to start before skipping it */
export const SWAP_WAIT_MS = 250;

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Slot → drop delay in ms, for as long as its pop stays */
export type Drops = ReadonlyMap<number, number>;

/** Slots filled at once drop in slot order, staggered, from `after` ms */
export function dropDelays(slots: readonly number[], after = 0): [number, number][] {
  const sorted = [...slots].sort((a, b) => a - b);
  const delays = staggerDelays(sorted.length, 'drop');
  return sorted.map((slot, i) => [slot, after + delays[i]]);
}

type Layer = 'shadow' | 'pop' | 'rim';
const LAYERS: Layer[] = ['shadow', 'pop', 'rim'];

interface Ghost {
  /** The layer box (.boxpic__pic) it goes back into */
  pic: Element;
  layer: Layer;
  el: HTMLElement;
  delay: number;
}

/** Before a render that takes pops out: copies of their layers, in the big box and the strip, frozen as drawn now (mid-drop or
    lifted by hover), so the lift starts there. Several are staggered; the strip's only fade. */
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

/** After the render: each copy goes back into its layer and lifts out. A picture's copies are removed together once the last
    ends, so a staggered Clear costs one layout, not one a frame. */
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

/** While pops drop, the big box's layers stay promoted ([data-dropping]) until the last drop ends: a pop's transform ending on
    its own would lay the page out on every frame of a staggered Fill. `hold` again extends it. */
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

/** What a commit moves, worked out before its render while the old box is drawn: its drops, how a step comes in, and `play` for
    after the render. Another tab's change and reduced motion move nothing; a step change drops nothing. */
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
      // every pop laid in afresh under the old box's fading copy; pops added with the size (an Undo's) drop after it
      drops = new Map();
      if (moving) {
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
      if (started.length) layers().hold(stage, started);
    },
  };
}

/** Before a size change: a copy of the big box as drawn, and where */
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

/** After it: the copy fades out where the old box was; one still fading goes first, so a fast drag never stacks them */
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

/** Removes `also` when `el`'s animation ends, or after `ms` if it never runs */
function removeAfterAnimation(el: HTMLElement, ms: number, also: HTMLElement[] = [el]) {
  const done = () => {
    clearTimeout(timer);
    for (const copy of also) copy.remove();
  };
  const timer = window.setTimeout(done, ms + 100);
  el.addEventListener('animationend', done, { once: true });
  el.addEventListener('animationcancel', done, { once: true });
}

function boxOnStep(root: HTMLElement): Element | null {
  return root.querySelector('.box__stage > .boxpic');
}

/** How a step came in; null: quietly (a restored box, another tab) */
export type Entry = 'morph' | 'swap' | null;

/**
 * Step changes in a View Transition: the builder `box-step` crossfades, the box `box-pic` morphs; the names are set only while one
 * runs, one box at a time, and `:root` has none, so nothing else takes part. The callback renders the latest state (a skipped
 * transition's still runs, and must never undo a newer step) and moves focus in the same task. Otherwise the swap is instant.
 */
export class StepSwap {
  private running: ViewTransition | null = null;

  /** `heading` takes focus back from <body>, where a tap on the transition's overlay drops it */
  constructor(private heading: () => HTMLElement | null) {}

  static morphs(root: HTMLElement | null) {
    return !!root && !reducedMotion() && typeof document.startViewTransition === 'function';
  }

  swap(root: HTMLElement | null, update: () => void, morph: boolean) {
    const previous = this.running;
    this.running = null;
    // a running one is skipped (its callback still renders the latest state) and this one starts from there
    previous?.skipTransition();
    if (!morph || !root) {
      update();
      return;
    }
    unname(root);
    root.setAttribute('data-vt', '');
    boxOnStep(root)?.setAttribute('data-vt-box', '');
    let started = false;
    let updated = false;
    let watchdog = 0;
    const run = () => {
      if (updated) return;
      updated = true;
      root.querySelectorAll('[data-vt-box]').forEach((el) => el.removeAttribute('data-vt-box'));
      update();
      // the box on screen carries the name: the new box, or for a skipped one's late callback the running one's old box
      boxOnStep(root)?.setAttribute('data-vt-box', '');
    };
    const vt = document.startViewTransition(run);
    this.running = vt;
    // not started in time (a busy page): skipped and updated here, as WebKit can leave a skipped one's callback uncalled
    watchdog = window.setTimeout(() => {
      if (started) return;
      vt.skipTransition();
      run();
    }, SWAP_WAIT_MS);
    vt.ready.then(
      () => {
        started = true;
        clearTimeout(watchdog);
      },
      // skipped: the same, at once
      () => {
        clearTimeout(watchdog);
        run();
      },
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
