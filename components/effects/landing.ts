import { leftBefore } from './craft/visit';
import type { Cleanup } from './media';
import { asLeft, onVisitor, scrollNow } from './scroll';

/** Where `t` lands. Not scrollIntoView: the box builder's scroll padding makes it land short. */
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

/** The #section the page stands at; null once the visitor has moved, or on a page put back where it was left */
export function landedAt() {
  const t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  return t && !leftBefore() && Math.abs(landing(t) - scrollY) <= 2 ? t : null;
}

let current: AbortController | null = null;

/** Over at anything the visitor does, any scroll not the page's own */
export function startLanding(over: AbortSignal) {
  current?.abort();
  const run = (current = new AbortController());
  const { signal } = run;
  const end = () => run.abort();
  onVisitor(end, signal);
  addEventListener('popstate', end, { signal }); // Back, Forward, a new #section in the address
  addEventListener('scroll', () => asLeft() || end(), { signal });
  over.addEventListener('abort', end, { signal });
  signal.addEventListener('abort', () => delete document.documentElement.dataset.landing);
  document.documentElement.dataset.landing = ''; // no scroll anchoring: it would look like the visitor's scroll
  const y = scrollY;
  scrollNow(y > 0 ? y - 1 : 1); // WebKit forgets its anchor only as the page really scrolls
  scrollNow(y);
  return run;
}

/** Lands, and stays there as the page changes height */
export function land(t: HTMLElement, { signal }: AbortController) {
  scrollNow(landing(t));
  const resizes = new ResizeObserver(() => {
    if (asLeft() && Math.abs(landing(t) - scrollY) > 1) scrollNow(landing(t));
  });
  resizes.observe(document.body);
  signal.addEventListener('abort', () => resizes.disconnect());
}

/** The browser has landed a page opened at a #section, or sent there by a link before this ran. `change` may move the section: the
    page goes along, and so does focus. */
export function opened(change: () => Cleanup | void, over: AbortSignal) {
  const t = landedAt();
  const cleanup = change();
  if (t) land(t, startLanding(over));
  const focus = () => {
    const at = over.aborted ? null : landedAt();
    if (at && document.activeElement === document.body) focusLanding(at);
  };
  requestAnimationFrame(focus); // once the box builder has put its own heading in
  addEventListener('load', focus, { signal: over });
  return cleanup;
}
