import { reducedMotion } from './box/motion';

/*
 * Where an in-page link lands, and staying there. A page can change height under a jump: the craft section's pin lets go, fonts and
 * the box builder arrive. So a landing is checked again once the page rests, until it holds, unless the visitor takes over.
 */

/** Still this long (ms): the scroll has come to rest. Longer than the craft pin waits to let go (PageEffects REST). */
const REST = 250;
/** The landing has held this long (ms): done */
const HELD = 600;
/** Never watched longer than this (ms) */
const LIMIT = 8000;

/** The scroll position at which `t` lands: its top at its scroll-margin-top, as an in-page link means it. Not the browser's own
    scrollIntoView, which also honours the page's scroll padding: the box builder's, there to keep a focused control clear of
    its pinned strip, which must not put every section a strip's height short of where it belongs. */
export function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

/** Focus for a landing on `t`: its heading where that takes focus (the box's, as on a step change), else the section */
export function focusLanding(t: HTMLElement) {
  const heading = document.getElementById(t.getAttribute('aria-labelledby') ?? '');
  const to = heading?.hasAttribute('tabindex') ? heading : t;
  if (to === t && !t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  to.focus({ preventScroll: true }); // it would jump ahead of the glide
}

let watching: AbortController | null = null;

/** Keeps the page landed on `t` (see the top). `opened`: the page was opened there, so focus too goes to it once it can: the
    builder renders the box's heading afresh as it starts. */
export function holdLanding(t: HTMLElement, signal: AbortSignal, opened = false) {
  watching?.abort();
  const run = (watching = new AbortController());
  const on = { passive: true, signal: run.signal };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown', 'popstate'] as const) addEventListener(type, () => run.abort(), on);
  signal.addEventListener('abort', () => run.abort(), { signal: run.signal });
  const began = performance.now();
  let last = scrollY;
  let since = began; // when the scroll came to rest
  let loaded = false;
  let landed = NaN; // where it has landed
  document.fonts.ready.then(() => (loaded = true));
  function check(now: number) {
    if (run.signal.aborted) return;
    if (scrollY !== last) {
      last = scrollY;
      since = now;
    }
    const done = loaded && document.readyState === 'complete';
    if (opened && document.activeElement === document.body) focusLanding(t);
    if (now - since >= REST) {
      const y = landing(t);
      const off = Math.abs(y - scrollY);
      // far from a landing that has not itself moved: the visitor scrolled (a dragged scrollbar, find in page)
      if (y === landed && off > innerHeight / 4) return run.abort();
      if (off <= 1) landed = y;
      else {
        // a glide that was cut short goes on; a small difference is put right at once
        scrollTo({ top: y, behavior: off > innerHeight / 2 && !opened && !reducedMotion() ? 'smooth' : 'instant' });
        since = now;
      }
    }
    if ((done && now - since >= HELD) || now - began > LIMIT) return run.abort();
    requestAnimationFrame(check);
  }
  requestAnimationFrame(check);
}

/** A page opened at a #section, or sent there by a link before its scripts ran. Not a reload, back or forward, which go to where
    the page was left (the navigation's own address tells a link clicked since from the #section it was left at). */
export function openedLanding(signal: AbortSignal) {
  const t = location.hash.length > 1 ? document.getElementById(location.hash.slice(1)) : null;
  const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const returned = visit?.type === 'reload' || visit?.type === 'back_forward';
  if (t && !(returned && new URL(visit.name).hash === location.hash)) holdLanding(t, signal, true);
}
