import { leftBefore } from './navigation';
import type { Cleanup } from './media';
import { asLeft, onVisitor, scrollNow } from './scroll';

/** Where `t` lands. Not scrollIntoView: the box builder's scroll padding makes it land short. */
export function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

let focused: HTMLElement | null = null; // by focusLanding

/** A section's heading where that takes focus (the box's), else the section itself */
export function focusLanding(t: HTMLElement) {
  const heading = document.getElementById(t.getAttribute('aria-labelledby') ?? '');
  const to = heading?.hasAttribute('tabindex') ? heading : t;
  if (to === t && !t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
  to.focus({ preventScroll: true });
  focused = to;
}

export const named = () => document.getElementById(decodeURIComponent(location.hash.slice(1)));
const standsAt = (t: HTMLElement) => Math.abs(landing(t) - scrollY) <= 2;

/** The #section the page stands at; null once moved, or on a page put back where it was left */
export function landedAt() {
  const t = named();
  return t && !leftBefore() && standsAt(t) ? t : null;
}

/** Standing at the #section the address names, focus goes there too, unless the visitor has put it somewhere */
export function focusNamed() {
  const t = named();
  const now = document.activeElement;
  if (t && standsAt(t) && (!now || now === document.body || (now === focused && !t.contains(now)))) focusLanding(t);
}

let current: AbortController | null = null;

/** Over at anything the visitor does, any scroll not the page's own (until `browser` settles, the browser's own don't count) */
export function startLanding(over: AbortSignal, browser?: Promise<unknown>) {
  current?.abort();
  const run = (current = new AbortController());
  const { signal } = run;
  const end = () => run.abort();
  onVisitor(end, signal);
  addEventListener('popstate', end, { signal }); // Back, Forward, a new #section in the address
  let browsing = !!browser;
  browser?.then(() => (browsing = false));
  addEventListener('scroll', () => asLeft() || browsing || end(), { signal });
  over.addEventListener('abort', end, { signal });
  signal.addEventListener('abort', () => delete document.documentElement.dataset.landing);
  document.documentElement.dataset.landing = ''; // no scroll anchoring: it would look like the visitor's scroll
  const y = scrollY;
  scrollNow(y > 0 ? y - 1 : 1); // WebKit forgets its anchor only as the page really scrolls
  scrollNow(y);
  return run;
}

/** Scrolls to `where`, and stays there */
export function follow(where: () => number, { signal }: AbortController) {
  scrollNow(where());
  const resizes = new ResizeObserver(() => {
    if (asLeft() && Math.abs(where() - scrollY) > 1) scrollNow(where());
  });
  resizes.observe(document.body);
  signal.addEventListener('abort', () => resizes.disconnect());
}

export const land = (t: HTMLElement, run: AbortController) => follow(() => landing(t), run);

/** A page the browser landed at a #section before this ran. `change` may move the section: the page and focus go along. */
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
