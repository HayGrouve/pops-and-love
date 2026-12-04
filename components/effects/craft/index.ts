import { landedAt } from '../landing';
import type { Cleanup } from '../media';
import { leftBefore } from '../navigation';
import { Rest } from '../rest';
import { landPinned, landUnpinned } from './landings';
import { findCraft, type CraftParts } from './parts';
import { Pictures } from './pictures';
import { Pin } from './pin';
import { Scrub } from './scrub';
import { keepPlace, openedBefore, rememberOpened } from './visit';

/** Opened, the scroll has rested this long (ms): the pin lets go */
const REST = 200;
/** How long the pictures have once the figure is on screen (ms) */
const WAIT = 3000;
/** How near the figure is when the pictures are asked for (in time for a glide from the flavours), and when the scroll is followed */
const ASK_FROM = '300% 0px';
const FOLLOW_FROM = '50% 0px';

/**
 * Craft: the pop opens with the scroll, once per visit. As served the figure shows the pop cut open, complete. This pins it (Pin),
 * writes how far it is open from where the page is scrolled to (Scrub) and lays the whole pop's picture over it (Pictures). Once
 * it has opened, the pin lets go at the first rest of the scroll and the section is as served: scrolling on, or back up, never
 * stands still over it again. It is also as served, for the rest of the page view, where a picture fails or is too late, or
 * motion is switched off.
 */
class Craft {
  private readonly run = new AbortController(); // its listeners: over on unmount, or once the section is as served
  private readonly pin: Pin;
  private readonly scrub: Scrub;
  private readonly pictures: Pictures;
  private readonly rest = new Rest(REST, () => this.stop());
  private readonly resizes = new ResizeObserver(() => this.resized());
  private readonly observers: IntersectionObserver[] = [];
  private following: AbortController | null = null;
  private near = false;
  private ready = false; // both pictures are in, decoded
  private clock = 0;
  private sizing = 0;

  constructor(
    private readonly parts: CraftParts,
    still: MediaQueryList,
  ) {
    this.pictures = new Pictures(parts, still);
    this.pin = new Pin(parts);
    const showing = () => {
      const box = parts.fig.getBoundingClientRect();
      return box.top < innerHeight && box.bottom > 0;
    };
    this.scrub = new Scrub(parts.fig, this.pin, { near: () => this.near, showing }, () => {
      rememberOpened();
      this.letGoAtRest();
    });
    this.pin.measure(!leftBefore()); // a reloaded page's position was taken with the section pinned
    landPinned(parts.section, this.run.signal);
    this.listen(still);
    this.observe();
  }

  private listen(still: MediaQueryList) {
    const { signal } = this.run;
    const on = { passive: true, signal };
    addEventListener('scroll', () => this.pin.track(), on);
    addEventListener('scroll', () => this.letGoAtRest(), on);
    addEventListener('resize', () => this.windowResized(), on);
    still.addEventListener('change', () => still.matches && this.stop(), { signal });
  }

  private observe() {
    const { fig } = this.parts;
    const once = (then: () => void, options?: IntersectionObserverInit) => {
      const io = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        then();
      }, options);
      this.observers.push(io);
      return io;
    };
    const ahead = once(() => this.ask(), { rootMargin: ASK_FROM });
    const seen = new IntersectionObserver((entries) => this.cameNear(entries[entries.length - 1].isIntersecting), {
      rootMargin: FOLLOW_FROM,
    });
    this.observers.push(seen);
    const reached = once(() => {
      if (!this.ready) this.clock = window.setTimeout(() => this.stop(), WAIT);
    });
    seen.observe(fig);
    reached.observe(fig);
    // asked for once the page has loaded, so as not to hold up the first screen, unless the figure is close already
    const box = fig.getBoundingClientRect();
    const close = box.top < 2 * innerHeight && box.bottom > -innerHeight;
    if (close || document.readyState === 'complete') ahead.observe(fig);
    else addEventListener('load', () => ahead.observe(fig), { once: true, signal: this.run.signal });
  }

  private ask() {
    const ready = () => {
      if (this.run.signal.aborted) return;
      this.ready = true;
      clearTimeout(this.clock);
      this.scrub.live = this.pictures.waiting; // never seen yet: taken over now
      this.watch();
      this.pictures.show();
    };
    this.pictures.ask(this.run.signal, ready, () => this.stop());
  }

  private cameNear(near: boolean) {
    this.near = near;
    if (this.ready) this.watch();
    this.letGoAtRest();
  }

  /** Follows the scroll only while the figure is near; near or not, sets what belongs to where the page is now */
  private watch() {
    this.unwatch();
    this.pictures.ownLayer(this.near);
    if (this.near) {
      const { section } = this.parts;
      this.following = new AbortController();
      const on = { passive: true, signal: this.following.signal };
      addEventListener('scroll', this.scrub.follow, on);
      addEventListener('resize', () => this.resized(), on);
      this.resizes.observe(section.parentElement ?? section); // main: taller or shorter when anything above the figure is
    }
    this.pin.measure();
    this.scrub.set();
  }
  private unwatch() {
    this.following?.abort();
    this.resizes.disconnect();
  }

  private resized() {
    this.pin.measure();
    this.scrub.follow();
  }

  /** The window decides the pin even while the figure is far off; near it, watch's own listener measures */
  private windowResized() {
    this.pin.resized();
    if (this.near && this.ready) return;
    cancelAnimationFrame(this.sizing);
    this.sizing = requestAnimationFrame(() => this.pin.measure());
  }

  /** Only at rest: letting go of the pin scrolls the page, which would stop a glide, a finger or a fling */
  private letGoAtRest() {
    this.rest.cancel();
    if (this.scrub.opened) this.rest.restart();
  }

  /** Opened, the next page view starts unpinned: lets go now, so that the place kept is the page's without the stretch */
  leaving() {
    if (this.scrub.opened) this.stop();
  }

  /** As served, for the rest of the page view */
  stop() {
    if (this.run.signal.aborted) return;
    this.run.abort();
    this.observers.forEach((observer) => observer.disconnect());
    this.unwatch();
    this.rest.cancel();
    clearTimeout(this.clock);
    cancelAnimationFrame(this.sizing);
    this.ready = false;
    this.pin.release();
    this.scrub.stop();
    this.pictures.stop();
  }
}

/** Scrolled to by the visitor before this ran: it stays as they see it. Not if the address names it (Firefox moves it itself). */
function seenOpen(section: HTMLElement) {
  const { top, bottom } = section.getBoundingClientRect();
  const named = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  return top < innerHeight && bottom > 0 && !leftBefore() && !landedAt() && !(named && section.contains(named));
}

export function craft(): Cleanup | void {
  const parts = findCraft();
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!parts || still.matches) return;
  if (openedBefore() || seenOpen(parts.section)) return landUnpinned();
  const run = new Craft(parts, still);
  // for the whole page view, even once the section is as served
  const life = new AbortController();
  keepPlace(life.signal, () => run.leaving());
  return () => {
    run.stop();
    life.abort();
  };
}
