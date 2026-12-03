import type { Cleanup } from './media';

/** Hero: the bouquet drifts a few pixels against the pointer, eased a little each frame; the loop stops once it has settled. It
    moves at most 3px towards the type, where the full stop sits just clear of the lit pop. */
export function parallax(signal: AbortSignal): Cleanup | void {
  if (!matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) return;
  const hero = document.querySelector<HTMLElement>('.hero');
  const img = hero?.querySelector<HTMLElement>('.hero__photo img');
  if (!hero || !img) return;
  const goal = { x: 0, y: 0 };
  const at = { x: 0, y: 0 };
  let frame = 0;
  function step() {
    at.x += (goal.x - at.x) * 0.07;
    at.y += (goal.y - at.y) * 0.07;
    img!.style.transform = `translate3d(${at.x.toFixed(2)}px,${at.y.toFixed(2)}px,0)`;
    frame = Math.abs(goal.x - at.x) + Math.abs(goal.y - at.y) > 0.02 ? requestAnimationFrame(step) : 0;
  }
  function aim(x: number, y: number) {
    goal.x = x;
    goal.y = y;
    if (!frame) frame = requestAnimationFrame(step);
  }
  const on = { passive: true, signal };
  hero.addEventListener(
    'pointermove',
    (e) => aim(2.5 - 5.5 * ((e.clientX / innerWidth) * 2 - 1), 6 - (12 * e.clientY) / innerHeight),
    on,
  );
  hero.addEventListener('pointerleave', () => aim(0, 0), on);
  return () => cancelAnimationFrame(frame);
}
