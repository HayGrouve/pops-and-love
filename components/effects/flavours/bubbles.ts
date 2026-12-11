import { placeBubble, reaches, type BubblePlace, type Side } from '@/lib/guide-layout';
import { ballOf, bubbleOf, columnAt, columns, type Guide } from './guide';
import type { Lift } from './lift';

/** The bubble this near the words or the icon of the link under the pops fades it (px) */
const LINK_GAP = 4;

/** "Hello, I'm Cocoa. I taste of … Made with …, …" in the page's language; no "Made with" while a bubble has none */
function wordsOf(say: HTMLElement) {
  const [hi, body] = say.querySelectorAll('p');
  const words = `${hi.textContent} ${body.textContent}`;
  const label = say.querySelector('.say__label');
  if (!label) return words;
  const made = Array.from(say.querySelectorAll('.say__made li'), (item) => item.textContent);
  return `${words} ${label.textContent}${document.documentElement.lang === 'bg' ? ': ' : ' '}${made.join(', ')}.`;
}

/**
 * The speech bubbles. A click or tap anywhere in a column, or Enter on its ball, opens its bubble; the same column, the ×, a click
 * elsewhere or Esc closes it. Opening moves no focus: opened by a pointer, the bubble's words go to the live region; opened from
 * the keyboard they don't, since Tab goes on into the bubble and reads them there. Closing from inside it puts focus back on the
 * ball.
 */
export class Bubbles {
  /** The pop the greeting opened, while that bubble stays open */
  greeted: HTMLElement | null = null;
  /** The visitor opened a bubble */
  onVisitor = () => {};

  private greeting = false;
  private speak = false;
  private pressedOn: HTMLElement | null = null;
  private frame = 0;
  private width = innerWidth;
  private readonly added: Element[] = [];

  constructor(
    private readonly guide: Guide,
    private readonly lift: Lift,
    signal: AbortSignal,
  ) {
    const on = { passive: true, signal };
    // A press outside a bubble closes it before the click lands, so note which one was open when the press began: a click in
    // that same column then leaves it closed instead of opening it again.
    document.addEventListener('pointerdown', () => (this.pressedOn = lift.open), { capture: true, signal });
    guide.list.addEventListener('click', (e) => this.clicked(e), { signal });
    for (const column of columns(guide)) this.wire(column, signal);
    guide.more?.addEventListener('focus', () => lift.open && bubbleOf(lift.open).hidePopover(), { signal });
    addEventListener('scroll', () => lift.open && !this.frame && this.placeSoon(false), on);
    addEventListener('resize', () => this.resized(), on);
  }

  /** Opens a pop's bubble by itself: it says nothing to the live region and doesn't count as the visitor's */
  greet(column: HTMLElement) {
    this.greeting = true;
    this.speak = false;
    this.show(column);
    this.greeting = false;
    this.place(true);
  }

  private show(column: HTMLElement) {
    // source: Tab goes from the ball into its bubble, as with popovertarget
    (bubbleOf(column).showPopover as (options?: { source?: HTMLElement }) => void)({ source: ballOf(column) });
  }

  private clicked(e: MouseEvent) {
    const column = columnAt(e.target);
    if (!column) return;
    e.preventDefault();
    const fromKeyboard = !e.detail;
    const wasOpen = fromKeyboard ? this.lift.open : this.pressedOn;
    this.pressedOn = null;
    if (wasOpen === column) {
      const say = bubbleOf(column);
      if (say.matches(':popover-open')) say.hidePopover();
      return;
    }
    this.speak = !fromKeyboard;
    this.show(column);
    this.place(true);
  }

  /** Names a bubble for assistive tech and follows its opening and closing */
  private wire(column: HTMLElement, signal: AbortSignal) {
    const say = bubbleOf(column);
    const ball = ballOf(column);
    const { live } = this.guide;
    say.style.setProperty('--t', getComputedStyle(column).getPropertyValue('--t'));
    // A group named by its greeting. Its words, as one sentence, describe the ×, so Tab from the ball to the × reads them all.
    const desc = this.describe(say);
    let focusWithin = false;
    say.addEventListener('focusin', () => (live.textContent = ''), { signal });
    say.addEventListener(
      'beforetoggle',
      (e) => {
        const opening = (e as ToggleEvent).newState === 'open';
        live.textContent = '';
        if (opening) desc.textContent = wordsOf(say);
        else focusWithin = say.contains(document.activeElement);
        ball.setAttribute('aria-expanded', String(opening));
        if (opening) this.opened(column);
        else this.closed(column);
      },
      { signal },
    );
    say.addEventListener(
      'toggle',
      (e) => {
        const open = (e as ToggleEvent).newState === 'open';
        if (open && this.speak) live.textContent = desc.textContent;
        else if (!open && focusWithin) ball.focus({ preventScroll: true });
      },
      { signal },
    );
  }

  private describe(say: HTMLElement) {
    const hi = say.querySelector('.say__hi');
    say.setAttribute('role', 'group');
    if (hi) {
      hi.id = hi.id || `${say.id}-hi`;
      say.setAttribute('aria-labelledby', hi.id);
    }
    const desc = document.createElement('span');
    desc.id = `${say.id}-words`;
    desc.hidden = true;
    say.appendChild(desc);
    this.added.push(desc);
    say.querySelector('.say__x')?.setAttribute('aria-describedby', desc.id);
    return desc;
  }

  private opened(column: HTMLElement) {
    this.lift.open = column;
    this.greeted = this.greeting ? column : null;
    if (!this.greeting) this.onVisitor();
    this.lift.sync();
  }
  private closed(column: HTMLElement) {
    if (this.lift.open === column) this.lift.open = null;
    if (this.greeted === column) this.greeted = null;
    this.guide.list.querySelectorAll('.hush').forEach((li) => li.classList.remove('hush'));
    this.guide.more?.classList.remove('hush');
    this.lift.sync();
  }

  /** A new width (a resize, a rotation) places the bubble afresh; a new height alone (a phone's toolbar) does not */
  private resized() {
    const fresh = innerWidth !== this.width;
    this.width = innerWidth;
    if (this.lift.open && (fresh || !this.frame)) this.placeSoon(fresh);
  }
  private placeSoon(fresh: boolean) {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => this.place(fresh));
  }

  /** Puts the open bubble at its ball; `fresh` chooses its side again */
  private place(fresh: boolean) {
    this.frame = 0;
    const column = this.lift.open;
    if (!column) return;
    const { list, lifts } = this.guide;
    const say = bubbleOf(column);
    const bubble = { width: say.offsetWidth, height: say.offsetHeight };
    const at = placeBubble({
      ball: ballOf(column).getBoundingClientRect(),
      others: columns(this.guide).flatMap((li) => (li === column ? [] : [ballOf(li).getBoundingClientRect()])),
      guide: list.getBoundingClientRect(),
      bubble,
      screen: { width: document.documentElement.clientWidth, height: innerHeight },
      lifts,
      side: fresh ? null : (say.dataset.tail as Side),
    });
    if (!at) return say.hidePopover();
    draw(say, at, bubble.height);
    // the names and notes it lies over fade; a label counts where its words are, not its column-wide box
    const ink = document.createRange();
    for (const li of columns(this.guide)) {
      const covered = Array.from(li.querySelectorAll('h3, p')).some((label) => {
        ink.selectNodeContents(label);
        const { left, right, bottom } = ink.getBoundingClientRect();
        return reaches(at, bubble, { box: { left, right, bottom, top: label.getBoundingClientRect().top }, gap: 0 });
      });
      li.classList.toggle('hush', covered);
    }
    const { more } = this.guide;
    if (!more) return;
    const near = Array.from(more.children).some((el) => reaches(at, bubble, { box: el.getBoundingClientRect(), gap: LINK_GAP }));
    more.classList.toggle('hush', near);
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.added.forEach((el) => el.remove());
  }
}

/** Writes a bubble's place. It grows from its tail's tip. */
function draw(say: HTMLElement, at: BubblePlace, height: number) {
  say.dataset.tail = at.side;
  say.dataset.lean = at.lean;
  say.style.setProperty('--reach', `${at.reach}px`);
  say.style.setProperty('--tail', `${at.tail}px`);
  say.style.transformOrigin = `${at.tail}px ${at.side === 'top' ? -at.reach : height + at.reach}px`;
  say.style.left = `${at.x}px`;
  say.style.top = `${at.y}px`;
}

/** Where a bubble was last put, read back from what was written (its box may still be growing in) */
export function placedAt(say: HTMLElement): BubblePlace {
  return {
    x: parseFloat(say.style.left),
    y: parseFloat(say.style.top),
    side: say.dataset.tail as Side,
    lean: say.dataset.lean as 'l' | 'r',
    tail: parseFloat(say.style.getPropertyValue('--tail')),
    reach: parseFloat(say.style.getPropertyValue('--reach')) || 0,
  };
}
