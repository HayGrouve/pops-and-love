import type { Cleanup } from '../media';
import { keepPlace, keptPlace } from './visit';

/* A page that was left part of the way down is put back there. The browser tries too, but too early, and not knowing of the
   pin. So: at once, as the page loads, a little after, and once its fonts are in, unless the visitor has moved it. */
const LATE = 300; // browsers may restore a reloaded page's position this late (ms)

const scrollToNow = (top: number) => scrollTo({ top, behavior: 'instant' });

function watchVisitor(signal: AbortSignal) {
  const seen = { moved: false };
  const on = { passive: true, once: true, signal };
  for (const type of ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const) addEventListener(type, () => (seen.moved = true), on);
  return seen;
}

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

/** A page never pinned: a reload, back or forward. The browser may have saved its position while the pin was still there. */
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

/** The same for a page that is pinned again, the pin just measured; `over` ends it */
export function landPinned(section: HTMLElement, over: AbortSignal) {
  const kept = keptPlace();
  if (kept === null) return;
  if (section.classList.contains('craft--pin')) scrollToNow(kept);
  const ac = new AbortController();
  over.addEventListener('abort', () => ac.abort());
  const visitor = watchVisitor(ac.signal);
  const land = () => landSoon(() => !ac.signal.aborted && !visitor.moved, () => scrollToNow(kept));
  const late = () => new Promise<void>((resolve) => window.setTimeout(() => land().then(resolve), LATE));
  const onLoad = new Promise<void>((resolve) => loaded(ac.signal, () => land().then(resolve)));
  Promise.all([onLoad.then(late), fontsIn().then(land)]).then(() => ac.abort());
}
