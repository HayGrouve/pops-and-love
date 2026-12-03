import { craftTarget, springStep, type Spring } from '@/lib/craft-scroll';
import type { Pin } from './pin';

/** Is the figure near the screen, and is any of it on screen? */
interface Sight {
  near(): boolean;
  showing(): boolean;
}

/** Writes --p, the one number the stylesheet draws the opening from: where the page is scrolled to, followed softly. The first
    time it comes up from below 1 to 1 the pop stays open. */
export class Scrub {
  /** Open for good */
  opened = false;
  /** --p is being written */
  live = false;

  private spring: Spring = { p: 1, speed: 0 }; // unwritten, the stylesheet takes --p for 1
  private at = 0; // when it was last written
  private below = false; // it has been below 1
  private frame = 0;

  constructor(
    private readonly fig: HTMLElement,
    private readonly pin: Pin,
    private readonly sight: Sight,
    private readonly onOpened: () => void,
  ) {}

  readonly follow = () => {
    if (this.frame) return;
    this.at = performance.now() - 16;
    this.frame = requestAnimationFrame(this.step);
  };

  /** Writes --p exactly, at once */
  set() {
    cancelAnimationFrame(this.frame);
    this.update(null);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.live = false;
    this.fig.style.removeProperty('--p');
  }

  private readonly step = (now: number) => this.update(now);

  private update(now: number | null) {
    const target = this.opened ? 1 : craftTarget(scrollY, this.pin.range);
    if (!this.live) {
      // still as served, open: an open pop never closes before the visitor's eyes
      if (this.sight.near() && target < 1 && this.sight.showing()) {
        this.frame = 0;
        return;
      }
      this.live = true;
      now = null;
    }
    const { there, ...next } = now === null ? { p: target, speed: 0, there: true } : springStep(this.spring, target, now - this.at);
    this.spring = next;
    this.at = now ?? 0;
    this.frame = there ? 0 : requestAnimationFrame(this.step);
    this.fig.style.setProperty('--p', next.p.toFixed(4));
    if (next.p < 1) this.below = true;
    else if (this.below && !this.opened) {
      this.opened = true;
      this.onOpened();
    }
  }
}
