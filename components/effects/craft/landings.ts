import { landing } from '../glide';
import type { Cleanup } from '../media';
import { keepPlace, keptPlace, openedAfresh } from './visit';

/* Puts a page that starts part of the way down where it belongs. The browser does so too, but before the fonts and pictures have
   settled, and not knowing about the pin. So the page is landed at once, as it loads, a moment later (browsers may restore a
   reloaded page's position late) and once its fonts are in, unless the visitor has moved it meanwhile. */
const LATE = 300;

const scrollToNow = (top: number) => scrollTo({ top, behavior: 'instant' });

/** Has the visitor touched the page (a wheel, a finger, a key, a press)? */
function watchVisitor(signal: AbortSignal) {
  const seen = { moved: false };
  const on = { passive: true, once: true, signal };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => (seen.moved = true), on);
  return seen;
}

/** Runs `then` once the page has loaded */
function loaded(signal: AbortSignal, then: () => void) {
  if (document.readyState === 'complete') then();
  else addEventListener('load', then, { once: true, signal });
}

/** Lands in the next frame, once laid out; `allowed` is asked then */
const landSoon = (allowed: () => boolean, land: () => void) =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => {
      if (allowed()) land();
      resolve();
    }),
  );
const fontsIn = () => document.fonts?.ready ?? Promise.resolve();

/** A page whose pop is never pinned (seen open before this visit): a reload, back or forward lands where the page was left. The
    browser may have saved its own position while the pin was still there. */
export function landUnpinned(): Cleanup {
  const ac = new AbortController();
  keepPlace(ac.signal);
  const kept = keptPlace();
  if (kept !== null) {
    const visitor = watchVisitor(ac.signal);
    const land = () => landSoon(() => !visitor.moved && !ac.signal.aborted, () => scrollToNow(kept));
    land();
    loaded(ac.signal, () => {
      land();
      window.setTimeout(land, LATE);
    });
    fontsIn().then(land);
  }
  return () => ac.abort();
}

/** Where a page with the pin belongs: where it was left (a reload, back, forward), or, opened afresh, at its #section if that is
    this one or one after it. Null: where the browser puts it. */
function whereItBelongs(section: HTMLElement): { top: () => number; stillMeant: () => boolean; kept: boolean } | null {
  const kept = keptPlace();
  if (kept !== null) return { top: () => kept, stillMeant: () => true, kept: true };
  const target = location.hash.length > 1 ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  if (!openedAfresh() || !target) return null;
  if (target !== section && !(section.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)) return null;
  return { top: () => landing(target), stillMeant: () => location.hash === `#${target.id}`, kept: false };
}

/** Lands a page with the pin, which has just been measured; `over` ends it */
export function landPinned(section: HTMLElement, over: AbortSignal) {
  const place = whereItBelongs(section);
  if (!place) return;
  if (section.classList.contains('craft--pin')) scrollToNow(place.top());
  const ac = new AbortController();
  over.addEventListener('abort', () => ac.abort());
  const visitor = watchVisitor(ac.signal);
  let wrote = scrollY;
  // A #section: a jump that is not one of these landings is the visitor's too (a scrollbar drag). Not for a kept place: there
  // the browser's own restoring jumps, and is what is being undone.
  const jumped = () => Math.abs(scrollY - wrote) > innerHeight / 4 && (visitor.moved = true);
  if (!place.kept) addEventListener('scroll', jumped, { passive: true, signal: ac.signal });
  const allowed = () => !ac.signal.aborted && !visitor.moved && place.stillMeant();
  const land = () =>
    landSoon(allowed, () => {
      scrollToNow(place.top());
      wrote = scrollY;
    });
  const late = () => new Promise<void>((resolve) => window.setTimeout(() => land().then(resolve), LATE));
  const onLoad = new Promise<void>((resolve) => loaded(ac.signal, () => land().then(resolve)));
  Promise.all([onLoad.then(late), fontsIn().then(land)]).then(() => ac.abort());
}
