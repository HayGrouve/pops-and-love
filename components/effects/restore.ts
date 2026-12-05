import { focusNamed, follow, landing, named, startLanding } from './landing';
import { openedAfresh } from './navigation';
import { asPlace, pageTop, placeNow, placeTop, type Place } from './place';
import { Rest } from './rest';
import { asLeft, scrollNow } from './scroll';

/*
 * The browser puts a reloaded page, or one gone back or forward to, back by its scroll position alone: where the page has changed
 * since (the box builder, a saved box, the craft pin let go), or is not yet as tall, that is somewhere else. So the section on
 * screen is kept as the page is left and, until the visitor moves, put back as the page grows. A new window width too.
 */

const LATE = 300; // how late browsers may put a page back (ms)

const leaving = new Set<() => void>();
/** `then` runs as the page is left, before its place is taken */
export function beforeLeaving(then: () => void, signal: AbortSignal) {
  leaving.add(then);
  signal.addEventListener('abort', () => leaving.delete(then));
}

/* In this tab's storage under the history entry's name, not in the entry: a reload copies that before the page is left
   (Chromium, Firefox) */
const NAME = 'pops-entry';
const entryName = () => (history.state ?? {})[NAME] as string | undefined;
const key = () => entryName() && `pops-place:${entryName()}${location.hash}`;

function nameEntry() {
  if (entryName()) return;
  try {
    history.replaceState({ ...(history.state ?? {}), [NAME]: Date.now().toString(36) + Math.random().toString(36).slice(2) }, '');
  } catch {}
}

function keep() {
  leaving.forEach((then) => then());
  const at = key();
  try {
    if (at) sessionStorage.setItem(at, JSON.stringify(placeNow()));
  } catch {}
}

/** On a reload, back or forward, in a window as wide */
function kept(): Place | null {
  const at = key();
  if (openedAfresh() || !at) return null;
  try {
    const place = asPlace(JSON.parse(sessionStorage.getItem(at) ?? 'null'));
    return place?.width === innerWidth ? place : null;
  } catch {
    return null;
  }
}

const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
const loaded = () => new Promise<void>((resolve) => (document.readyState === 'complete' ? resolve() : addEventListener('load', () => resolve(), { once: true })));
const fontsIn = () => document.fonts?.ready ?? Promise.resolve();

/** The browser has had its last say */
const settled = () => Promise.all([loaded().then(() => new Promise((resolve) => setTimeout(resolve, LATE))), fontsIn()]).then(frame);

function putBack(place: Place, over: AbortSignal) {
  const done = settled();
  let browsing = true;
  done.then(() => (browsing = false));
  // the browser putting the page back by the scroll position it was left at (or as far as the page reaches yet) is answered; any
  // other scroll, a scrollbar's or a screen reader's, is the visitor's and ends it
  const browsers = () => browsing && Math.abs(scrollY - Math.min(place.y, document.documentElement.scrollHeight - innerHeight)) <= 1;
  const run = startLanding(over, browsers);
  const where = () => placeTop(place) ?? scrollY;
  follow(where, run);
  addEventListener('scroll', () => asLeft() || scrollNow(where()), { signal: run.signal });
  return done;
}

/** At rest: the #section the page stands at, else what is at the top of the screen */
interface Spot {
  width: number;
  el: HTMLElement;
  top: number;
  landed: boolean;
  pinned: boolean; // the craft pin keeps its own
}

function spotNow(): Spot | null {
  if (scrollY <= 0) return null; // the top stays the top, and a scroll then would look like the visitor's
  const t = named();
  const pinned = (el: HTMLElement) => !!el.closest('.craft--pin');
  if (t && Math.abs(landing(t) - scrollY) <= 2) return { width: innerWidth, el: t, top: 0, landed: true, pinned: pinned(t) };
  const fixed = (el: Element) => getComputedStyle(el).position === 'fixed';
  const hit = document.elementsFromPoint(innerWidth / 2, 1).find((el) => !fixed(el) && !el.closest('.box__strip'));
  const el = hit instanceof HTMLElement ? hit : hit?.parentElement;
  return el && el !== document.documentElement && el !== document.body ? { width: innerWidth, el, top: pageTop(el) - scrollY, landed: false, pinned: pinned(el) } : null;
}

function keepAcrossWidths(signal: AbortSignal) {
  let spot = spotNow();
  let turned: AbortController | null = null;
  const note = () => {
    if (spot?.width === innerWidth || !spot) spot = spotNow();
  };
  const rest = new Rest(100, note);
  const sizes = new ResizeObserver(() => rest.restart());
  sizes.observe(document.body);
  signal.addEventListener('abort', () => {
    sizes.disconnect();
    rest.cancel();
  });
  addEventListener('scroll', () => rest.restart(), { passive: true, signal });
  addEventListener(
    'resize',
    () => {
      const was = spot;
      if (!was || was.width === innerWidth) return;
      rest.cancel();
      spot = null;
      // once the craft pin has measured; followed as the page settles, unless a landing already follows it
      requestAnimationFrame(() => {
        if (turned?.signal.aborted === false) turned.abort();
        const busy = document.documentElement.hasAttribute('data-landing') || was.pinned || !!was.el.closest('.craft--pin');
        if (!busy && was.el.isConnected) {
          turned = startLanding(signal);
          follow(() => (was.landed ? landing(was.el) : pageTop(was.el) - was.top), turned);
        }
        spot = spotNow();
      });
    },
    { signal },
  );
}

export function restore(signal: AbortSignal) {
  const place = kept();
  nameEntry();
  addEventListener('pagehide', keep, { signal });
  if (place) putBack(place, signal).then(() => signal.aborted || focusNamed());
  else if (!openedAfresh()) settled().then(() => signal.aborted || focusNamed());
  addEventListener('popstate', () => frame().then(frame).then(() => signal.aborted || focusNamed()), { signal });
  keepAcrossWidths(signal);
}
