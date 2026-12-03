import { freeRange, pinnedRange, pinPlan, pinShift, throughStretch, type CraftRange, type CraftSizes, type PinHow } from '@/lib/craft-scroll';
import type { CraftParts } from './parts';

/** The stylesheet's own query for the stacked craft section */
const STACKED = '(max-width: 699px), (max-width: 899px) and (orientation: portrait)';

/** An element's top edge on the page (not its box on screen: the scroll reveal may be moving that) */
function pageTop(el: HTMLElement) {
  let y = 0;
  for (let box: HTMLElement | null = el; box; box = box.offsetParent as HTMLElement | null) y += box.offsetTop;
  return y;
}

/**
 * The pin: while the pop opens, the figure stands still in the middle of the screen and the page scrolls on under it for a
 * stretch ("Craft, pinned" in app/globals.css; the pace is lib/craft.ts craftPin). Only what fits on the screen is pinned. It
 * measures the section, says between which scroll positions the pop opens, and never holds back the wheel or a finger.
 */
export class Pin {
  /** The scroll positions at which --p is 0 and 1 */
  range: CraftRange = { from: 0, to: 1 };

  private readonly probe = document.createElement('i'); // 100svh tall: the height a phone's toolbar does not change
  private readonly stacked = matchMedia(STACKED);
  private readonly picture: { edge: number; middle: number; radius: number };
  /** Pinned: the scroll position it is pinned at, and the stretch */
  private span: { pinned: number; stretch: number } | null = null;
  /** How far through the stretch the page was last scrolled; NaN: not in it */
  private progress = NaN;
  /** The window the measure is for; `stale`: there is a new one, not measured yet */
  private width = 0;
  private screen = 0;
  private stale = false;

  constructor(private readonly parts: CraftParts) {
    const vars = getComputedStyle(parts.fig);
    const number = (name: string) => parseFloat(vars.getPropertyValue(name));
    this.picture = { edge: number('--edge'), middle: number('--ball-y'), radius: number('--ball') / 2 };
    this.probe.className = 'craft__screen';
    parts.section.append(this.probe);
  }

  /** Measures the section and pins it, or lets it go. `keep`: what is on screen stays where it is (see hold) */
  measure(keep = true) {
    const sizes = this.sizes();
    const { how, whole, place } = pinPlan(sizes);
    // a new window: a rotation or a resize, not a phone's toolbar, when a scroll would stop a fling dead
    const fresh = this.width !== innerWidth || Math.abs(this.screen - sizes.screen) > 1;
    const was = this.progress;
    this.width = innerWidth;
    this.screen = sizes.screen;
    this.stale = false;
    this.hold(how, keep, place);
    if (!how) {
      this.span = null;
      this.progress = NaN;
      this.range = this.free(sizes);
      return;
    }
    const { section, runway, fig, grid } = this.parts;
    const holder = whole ? section : runway; // the box it is pinned in, the stretch after it
    const held = whole ? grid : fig;
    const inside = whole ? fig.offsetTop : 0;
    const stretch = holder.offsetHeight - held.offsetHeight;
    section.style.setProperty('--craft-top', `${(place - inside).toFixed(2)}px`);
    const { pinned, ...range } = pinnedRange(sizes, { rest: pageTop(holder), inside, place, stretch });
    this.range = range;
    this.span = { pinned, stretch };
    if (keep && fresh && !Number.isNaN(was)) {
      scrollTo(0, pinned + was * stretch); // as far through the new stretch as through the old one
      this.progress = was;
    }
  }

  private sizes(): CraftSizes {
    const { fig, open, lowest, grid, runway } = this.parts;
    const { edge, middle, radius } = this.picture;
    const box = fig.getBoundingClientRect();
    const picture = open.getBoundingClientRect();
    const width = picture.width / edge; // the whole canvas's width: the picture is cut off at the ball's right edge
    const ball = picture.top - box.top + width * (middle - radius);
    const diameter = 2 * radius * width;
    const height = fig.offsetHeight;
    return {
      screen: this.probe.getBoundingClientRect().height,
      ball,
      diameter,
      zone: Math.max(lowest.getBoundingClientRect().bottom - box.top, ball + diameter),
      height,
      grid: grid.offsetHeight - (runway.offsetHeight - height),
      stacked: this.stacked.matches,
    };
  }

  private free(sizes: CraftSizes) {
    const { section, fig, heading } = this.parts;
    const top = pageTop(fig);
    const land = parseFloat(getComputedStyle(section).scrollMarginTop) + top - pageTop(section);
    return freeRange(sizes, { top, land, beside: pageTop(heading) < top + sizes.height });
  }

  /** Pins the grid or the figure alone, or lets it go (null). Pinned, the section is the stretch taller. With `keep` the page is
      scrolled by as much as keeps the pinned box where it stands on screen. Not on the first pin: a page opened part of the way
      down has the position the browser kept, taken with the section pinned. */
  private hold(how: PinHow | null, keep: boolean, stand: number) {
    const { section, runway } = this.parts;
    const was = section.classList.contains('craft--pin');
    const holder = (how ?? section.dataset.pin) === 'figure' ? runway : section;
    if (how) section.dataset.pin = how;
    if (was === !!how) return;
    const root = document.documentElement;
    const before = section.offsetHeight;
    const top = holder.getBoundingClientRect().top;
    const y = scrollY; // read before: the browser pulls up a page that gets shorter under it
    root.style.overflowAnchor = 'none'; // or the browser's own anchoring would move the page as well
    section.classList.toggle('craft--pin', !!how);
    if (!how) {
      section.style.removeProperty('--craft-top');
      delete section.dataset.pin;
    }
    if (keep) scrollTo(0, y + pinShift(section.offsetHeight - before, stand, top));
    requestAnimationFrame(() => root.style.removeProperty('overflow-anchor'));
  }

  /** The window has been resized: is it a new small viewport? Then nothing is tracked until it is measured. */
  resized() {
    if (Math.abs(this.probe.getBoundingClientRect().height - this.screen) > 1) this.stale = true;
  }

  /** Notes how far through the stretch the page is scrolled */
  track() {
    if (!this.span || this.stale || this.width !== innerWidth) return;
    this.progress = throughStretch(scrollY, this.span.pinned, this.span.stretch);
  }

  /** Lets go for good, with everything on screen where it is */
  release() {
    this.hold(null, true, parseFloat(this.parts.section.style.getPropertyValue('--craft-top')) || 0);
    this.probe.remove();
  }
}
