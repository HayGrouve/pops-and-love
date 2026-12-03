import { actedEarly } from '@/lib/early';
import { openedAfresh } from './craft/visit';
import { reducedMotion } from './media';

/** The scroll is at rest: no change for this long (ms) and a few frames. Sooner than the craft pin lets go, which moves the page. */
const REST = 120;
const REST_FRAMES = 3;
/** The frames in which the box builder starts, and Firefox moves the page with it */
const STARTING = 5;
/** A glide that came no further than this (px) never started: WebKit drops one while an earlier scroll settles */
const UNSTARTED = 16;
/** Landed, and nothing has changed for this long (ms): done. Never watched past the limit. */
const HELD = 600;
const LIMIT = 8000;

/** The scroll position at which `t` lands. Not scrollIntoView, which adds the box builder's scroll padding and lands short. */
export function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

/** A section's heading where that takes focus (the box's), else the section itself */
export function focusLanding(t: HTMLElement) {
  const heading = document.getElementById(t.getAttribute('aria-labelledby') ?? '');
  const to = heading?.hasAttribute('tabindex') ? heading : t;
  if (to === t && !t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  to.focus({ preventScroll: true });
}

let current: AbortController | null = null;

/** Follows a landing until it holds: the page may change height under it (fonts, the craft pin). Only that is put right; the
    visitor's own scroll, with or without an input event, ends it. `frame` runs while it lasts. */
export function holdLanding(t: HTMLElement, signal: AbortSignal, frame = () => {}) {
  current?.abort();
  const run = (current = new AbortController());
  const on = { passive: true, signal: run.signal };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => run.abort(), on);
  signal.addEventListener('abort', () => run.abort(), on);

  let fonts = false;
  document.fonts.ready.then(() => (fonts = true));
  const began = performance.now();
  const seen = { aim: landing(t), y: scrollY, since: began, frames: 0 };
  let aim = seen.aim; // where it should land
  let landed = false;
  let start: number | null = scrollY; // null: no second try

  function atRest() {
    if (landed && Math.abs(seen.aim - seen.y) <= 1) return;
    const unstarted = !landed && start !== null && Math.abs(seen.y - start) <= UNSTARTED;
    if (Math.abs(seen.aim - aim) <= 1 && !unstarted) return run.abort(); // stopped elsewhere, and not by the page
    start = null;
    aim = seen.aim;
    const glide = !landed && Math.abs(aim - seen.y) > innerHeight / 2 && !reducedMotion(); // it goes on
    landed = false;
    scrollTo({ top: aim, behavior: glide ? 'smooth' : 'instant' });
  }

  function check(now: number) {
    if (run.signal.aborted) return;
    frame();
    const next = { aim: landing(t), y: scrollY };
    const pageMoved = Math.abs(next.aim - seen.aim) > 1;
    const scrolled = Math.abs(next.y - seen.y) > 1;
    const by = next.aim - seen.aim;
    if (pageMoved && seen.frames && Math.abs(next.y - seen.y - by) <= 1) {
      // the scroll had stopped already: the page only kept the screen still
      aim += by;
      if (start !== null) start += by;
    }
    const there = Math.abs(next.aim - next.y) <= 1;
    if (landed && scrolled && !pageMoved && !there) return run.abort();
    if (there) {
      landed = true;
      aim = next.aim;
    }
    if (pageMoved || scrolled) Object.assign(seen, next, { since: now, frames: 0 });
    else seen.frames++;
    const still = now - seen.since;
    if (still >= REST && seen.frames >= REST_FRAMES) atRest();
    const complete = fonts && document.readyState === 'complete';
    if ((complete && landed && still >= HELD) || now - began > LIMIT) return run.abort();
    requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
}

/** A page opened at a #section, or sent there by a link before this ran: lands there, unless the visitor has moved on */
export function openedLanding(signal: AbortSignal) {
  if (signal.aborted) return;
  if (window.popsEarly?.unsure) return void requestAnimationFrame(() => openedLanding(signal));
  window.popsEarly?.done.abort();
  const t = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  if (!t || actedEarly() || !cameByLink()) return;
  const land = () => scrollTo({ top: landing(t), behavior: 'instant' });
  land();
  let frames = 0;
  holdLanding(t, signal, () => {
    if (frames++ < STARTING) land();
    if (document.activeElement === document.body) focusLanding(t);
  });
}

/** Not left here by a reload, back or forward: those kept the address the page was opened with */
export function cameByLink() {
  const visit = performance.getEntriesByType('navigation')[0];
  return openedAfresh() || (!!visit && new URL(visit.name).hash !== location.hash);
}
