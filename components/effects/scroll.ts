/* All the page's own scrolls: any other is the visitor's */

let left = NaN;

export function scrollNow(top: number) {
  scrollTo({ top, behavior: 'instant' });
  left = scrollY;
}

/** Changes the layout; `change` returns the scroll that keeps the screen still */
export function keepScreen(change: () => number) {
  const y = scrollY;
  scrollTo({ top: y + change(), behavior: 'instant' });
  left += scrollY - y;
}

/** Nobody else has scrolled (a page grown shorter is at its end) */
export function asLeft() {
  const end = document.documentElement.scrollHeight - innerHeight;
  return Math.abs(scrollY - Math.min(left, end)) <= 1;
}

export function onVisitor(then: () => void, signal: AbortSignal) {
  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click'])
    addEventListener(type, then, { passive: true, capture: true, signal });
}
