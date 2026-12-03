import { mostlyInView, roomToGreet } from '@/lib/guide-layout';
import type { Bubbles } from './bubbles';
import { ballOf, bubbleOf, keyboardColumn, type Guide } from './guide';
import type { Hints } from './hints';
import type { Lift } from './lift';

/** The page has to be still this long, so the greeting never opens mid-glide and is placed where the guide comes to rest */
const STILL_MS = 450;

/**
 * The greeting: the first pop's bubble opens by itself, once per page view, so it is plain that the pops talk. Not if the visitor
 * got there first. It moves no focus and says nothing to the live region (its ball reads as expanded). Once closed it stays closed.
 */
export class Greeting {
  private over = false;
  private timer = 0;

  constructor(
    private readonly guide: Guide,
    private readonly lift: Lift,
    private readonly bubbles: Bubbles,
    private readonly hints: Hints,
    signal: AbortSignal,
  ) {
    const pressed = (e: Event) => e.target instanceof Element && e.target.closest('.pops') && this.cancel();
    document.addEventListener('pointerdown', pressed, { capture: true, signal });
    guide.list.addEventListener('focusin', (e) => keyboardColumn(e) && this.cancel(), { signal });
    addEventListener('scroll', () => this.soon(), { passive: true, signal });
    this.greet(); // a page opened at #flavours, or reloaded further down
  }

  stop() {
    clearTimeout(this.timer);
  }

  private cancel() {
    this.over = true;
  }

  private soon() {
    if (this.over) return;
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => this.greet(), STILL_MS);
  }

  private greet() {
    clearTimeout(this.timer);
    if (this.over) return;
    if (this.lift.open) return this.cancel();
    const first = this.guide.list.firstElementChild as HTMLElement;
    if (!this.hasRoom(first)) return;
    if (Date.now() - this.lift.scrolledAt < STILL_MS) return this.soon();
    this.over = true;
    this.hints.greeting(first);
    this.bubbles.greet(first);
  }

  private hasRoom(column: HTMLElement) {
    const card = this.guide.card.getBoundingClientRect();
    const visible = Math.min(card.bottom, innerHeight) - Math.max(card.top, 0);
    if (!mostlyInView(visible, card.height, innerHeight)) return false;
    // measured unseen: the bubble is fixed, so this moves nothing
    const say = bubbleOf(column);
    say.style.display = 'block';
    say.style.visibility = 'hidden';
    const height = say.offsetHeight;
    say.style.display = say.style.visibility = '';
    return roomToGreet(ballOf(column).getBoundingClientRect(), height, innerHeight, this.guide.lifts);
  }
}
