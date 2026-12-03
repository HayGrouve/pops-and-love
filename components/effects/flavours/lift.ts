import { columnAt, isMouse, keyboardColumn } from './guide';

/** The others dim only once the mouse rests on a column this long, so a sweep across the row dims nothing */
const DIM_AFTER = 120;

/**
 * Which pop is up: the one whose bubble is open, else the one whose ball the keyboard has focused, else the one under the mouse.
 * The mouse counts only by moving there, and a scroll lets a hovered pop down, so a page gliding under a still pointer lifts
 * nothing.
 */
export class Lift {
  /** The pop that is up */
  up: HTMLElement | null = null;
  /** The pop whose bubble is open (set by the bubbles) */
  open: HTMLElement | null = null;
  focused: HTMLElement | null = null;
  scrolledAt = 0;
  /** The visitor is at a pop, or a pop has just come forward */
  onForward = () => {};

  private hover: HTMLElement | null = null;
  private mouse = { x: NaN, y: NaN };
  private dimming = 0;

  constructor(
    private readonly list: HTMLElement,
    signal: AbortSignal,
  ) {
    const on = { passive: true, signal };
    document.addEventListener('pointermove', (e) => isMouse(e) && this.moved(e), on);
    // a finger "leaves" after every tap; only the mouse means it
    document.documentElement.addEventListener('pointerleave', (e) => isMouse(e) && this.over(null), on);
    list.addEventListener('focusin', (e) => this.focus(keyboardColumn(e)), { signal });
    list.addEventListener('focusout', () => this.focus(null), { signal });
    addEventListener(
      'scroll',
      () => {
        this.scrolledAt = Date.now();
        this.over(null);
      },
      on,
    );
  }

  private moved(e: PointerEvent) {
    const still = e.clientX === this.mouse.x && e.clientY === this.mouse.y;
    this.mouse = { x: e.clientX, y: e.clientY };
    const column = columnAt(e.target);
    this.over(column && still ? this.hover : column);
  }
  private over(column: HTMLElement | null) {
    this.hover = column;
    this.sync();
  }
  private focus(column: HTMLElement | null) {
    this.focused = column;
    this.sync();
  }

  /** Brings forward the pop that should be up now */
  sync() {
    const next = this.open || this.focused || this.hover;
    if (this.focused || this.hover) this.onForward();
    if (next === this.up) return;
    this.up?.classList.remove('up');
    next?.classList.add('up');
    if (next) this.onForward();
    clearTimeout(this.dimming);
    if (!next || this.open || this.focused) this.list.classList.toggle('has-up', !!next);
    else if (!this.list.classList.contains('has-up'))
      this.dimming = window.setTimeout(() => this.list.classList.add('has-up'), DIM_AFTER);
    this.up = next;
  }

  stop() {
    clearTimeout(this.dimming);
  }
}
