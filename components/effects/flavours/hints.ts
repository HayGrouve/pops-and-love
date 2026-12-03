import { bubbleShapes, hintFits, hintSpots, mostlyInView, type Box, type Keep, type Size, type Spot } from '@/lib/guide-layout';
import { BACK_MS, FIRST_MS, hintCandidates, HintLog, holdOff, nextHint } from '@/lib/hint-rules';
import { placedAt, type Bubbles } from './bubbles';
import { ballOf, bubbleOf, columns, isMouse, type Guide } from './guide';
import type { Lift } from './lift';

/** The visitor has opened a bubble once, on this device (localStorage) */
const TALKED_KEY = 'pops-talked';
/** A hint stays this long: in by 0.75s, as the pop lands, then typing; then this long to shrink back into its tail */
const SHOWN_MS = 2300;
const OUT_MS = 260;
/** What a hint keeps clear of: the guide's words, line by line, and the greeting's bubble and tail */
const FROM_WORDS = 8;
const FROM_GREETING = 12;

function talkedBefore() {
  try {
    return localStorage.getItem(TALKED_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Hints: now and then a pop hops and types • • • above its ball, to show that the pops talk, until the visitor opens a bubble.
 * Which pop and when is in lib/hint-rules.ts; this measures the page, draws the little bubble and takes it away again: at once
 * when a pop comes forward or the visitor reaches into the greeting. A hint lifts nothing and dims nothing.
 */
export class Hints {
  private readonly log: HintLog<HTMLElement>;
  private talked = talkedBefore();
  private inView = false;
  private greetedAt = 0;
  private timer = 0;
  private showing: HTMLElement | null = null;
  private readonly observer: IntersectionObserver | null = null;
  /** Where the mouse is: over the pops, over a bubble; and when it last left either */
  private overPops = false;
  private overBubble: HTMLElement | null = null;
  private leftAt = 0;

  constructor(
    private readonly guide: Guide,
    private readonly lift: Lift,
    private readonly bubbles: Bubbles,
    signal: AbortSignal,
  ) {
    this.log = new HintLog(columns(guide).length);
    lift.onForward = () => this.end();
    bubbles.onVisitor = () => this.found();
    this.followMouse(signal);
    if (this.talked || !('IntersectionObserver' in window)) return;
    this.observer = new IntersectionObserver(([entry]) => this.seen(entry), {
      threshold: Array.from({ length: 21 }, (_, i) => i / 20),
    });
    this.observer.observe(guide.card);
  }

  /** A pop's greeting is opening: its words are out, and the next hint waits a little */
  greeting(column: HTMLElement) {
    this.greetedAt = Date.now();
    this.log.greeted(column);
  }

  stop() {
    clearTimeout(this.timer);
    this.observer?.disconnect();
  }

  private followMouse(signal: AbortSignal) {
    const { list } = this.guide;
    const on = { signal };
    list.addEventListener('pointerenter', (e) => isMouse(e) && (this.overPops = true), on);
    list.addEventListener(
      'pointerleave',
      (e) => {
        if (!isMouse(e)) return;
        this.overPops = false;
        this.leftAt = Date.now();
      },
      on,
    );
    for (const column of columns(this.guide)) {
      const say = bubbleOf(column);
      const reached = () => this.bubbles.greeted === column && this.end();
      say.addEventListener('focusin', reached, on);
      say.addEventListener(
        'pointerenter',
        (e) => {
          if (!isMouse(e)) return;
          this.overBubble = say;
          reached();
        },
        on,
      );
      say.addEventListener(
        'pointerleave',
        (e) => {
          if (!isMouse(e)) return;
          if (this.overBubble === say) this.overBubble = null;
          this.leftAt = Date.now();
        },
        on,
      );
    }
  }

  private seen({ intersectionRect, boundingClientRect }: IntersectionObserverEntry) {
    const was = this.inView;
    this.inView = mostlyInView(intersectionRect.height, boundingClientRect.height, innerHeight);
    if (this.inView && !was) {
      this.log.backInView();
      this.later(this.log.any ? BACK_MS : FIRST_MS);
    } else if (!this.inView) {
      clearTimeout(this.timer);
      this.end();
    }
  }

  /** The visitor has found the bubbles: no more hints, on this device where storage allows */
  private found() {
    this.talked = true;
    clearTimeout(this.timer);
    this.end();
    try {
      localStorage.setItem(TALKED_KEY, '1');
    } catch {}
  }

  private later(ms: number) {
    clearTimeout(this.timer);
    if (!this.talked && !this.log.over && this.inView) this.timer = window.setTimeout(() => this.hint(), ms);
  }

  private hint() {
    const { lift, bubbles } = this;
    const greeting = bubbles.greeted && bubbleOf(bubbles.greeted);
    const reading = !!greeting && (this.overBubble === greeting || greeting.contains(document.activeElement));
    const wait = holdOff({
      now: Date.now(),
      // the greeting's own pop being up is not the visitor
      busy: this.overPops || !!lift.focused || (!!lift.up && lift.up !== bubbles.greeted) || reading,
      tabHidden: document.hidden,
      scrolledAt: lift.scrolledAt,
      greetedAt: greeting ? this.greetedAt : 0,
      leftAt: this.leftAt,
    });
    if (wait > 0) return this.later(wait);
    const found = this.find(greeting);
    if (!found) return this.later(this.log.missed());
    this.show(found.column, found.peep);
    this.later(nextHint(Math.random));
  }

  /** The pop to hint now, with its little bubble in place but still; null if none fits */
  private find(greeting: HTMLElement | null) {
    const all = columns(this.guide);
    const screen = { width: document.documentElement.clientWidth, height: innerHeight };
    const balls = all.map((column) => ballOf(column).getBoundingClientRect());
    const keep = this.keepClear(greeting);
    const row = this.guide.list.getBoundingClientRect();
    const order = hintCandidates(
      all.map((column, i) => ({
        said: this.log.hasSaid(column),
        may: this.log.mayHint(column) && column !== this.bubbles.greeted,
        onScreen: balls[i].top >= 0 && balls[i].bottom <= screen.height,
        top: column.offsetTop, // where it rests, whatever its rise
      })),
      Math.random,
    );
    for (const i of order) {
      const others: Keep[] = balls.filter((_, j) => j !== i).map((box) => ({ box, gap: 0 }));
      for (const spot of hintSpots(balls[i], row)) {
        const peep = tryPeep(all[i], spot, [...keep, ...others], screen);
        if (peep) return { column: all[i], peep };
      }
    }
    return null;
  }

  private keepClear(greeting: HTMLElement | null): Keep[] {
    const keep: Keep[] = [];
    const ink = document.createRange();
    for (const words of this.guide.card.querySelectorAll('h2, .card__intro, .pops h3, .pops p')) {
      ink.selectNodeContents(words);
      for (const box of ink.getClientRects()) keep.push({ box, gap: FROM_WORDS });
    }
    if (!greeting) return keep;
    const size = { width: greeting.offsetWidth, height: greeting.offsetHeight };
    return keep.concat(bubbleShapes(placedAt(greeting), size).map((box) => ({ box, gap: FROM_GREETING })));
  }

  private show(column: HTMLElement, peep: HTMLElement) {
    peep.style.animation = '';
    if (this.guide.lifts) {
      column.classList.add('hint');
      const landed = () => column.classList.remove('hint');
      column.querySelector('img')!.addEventListener('animationend', landed, { once: true });
    }
    this.showing = peep;
    this.log.hinted(column);
    window.setTimeout(() => this.showing === peep && this.end(), SHOWN_MS);
  }

  /** Takes a showing hint away; a hop already under way just finishes */
  private end() {
    const peep = this.showing;
    if (!peep) return;
    this.showing = null;
    peep.classList.add('out');
    window.setTimeout(() => peep.remove(), OUT_MS);
  }
}

/** A little bubble in place at a pop, still; null (and gone again) if it doesn't fit there */
function tryPeep(column: HTMLElement, spot: Spot, keep: Keep[], screen: Size): HTMLElement | null {
  const peep = document.createElement('span');
  peep.className = spot === 'over' ? 'peep' : `peep peep--${spot}`;
  peep.setAttribute('aria-hidden', 'true');
  peep.innerHTML = '<i></i><i></i><i></i>';
  peep.style.animation = 'none';
  column.appendChild(peep);
  const box = peep.getBoundingClientRect();
  const css = getComputedStyle(peep, '::before');
  const left = box.left + parseFloat(css.left);
  const top = box.top + parseFloat(css.top);
  const tail: Box = { left, top, right: left + parseFloat(css.width), bottom: top + parseFloat(css.height) };
  if (hintFits(box, tail, keep, screen)) return peep;
  peep.remove();
  return null;
}
