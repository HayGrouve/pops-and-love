import { reducedMotion, type Cleanup } from './media';

/* Scroll reveal ([data-rise]). Everything is visible by default. A block is hidden only while it is still fully below the fold
   and about to scroll in, rises once it is inside, and a timer shows it anyway if that never happens. */
const SHOW_ANYWAY = 1500;

/** Calls `hit` the first time each watched element comes within the margin */
function watch(margin: string, hit: (el: Element, top: number) => void) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        io.unobserve(entry.target);
        hit(entry.target, entry.boundingClientRect.top);
      }
    },
    { rootMargin: margin },
  );
  return io;
}

export function reveal(): Cleanup | void {
  if (!('IntersectionObserver' in window) || reducedMotion()) return;
  const timers: number[] = [];
  const show = (el: Element) => el.classList.add('in');
  const inside = watch('0px 0px -12% 0px', show);
  const near = watch('0px 0px 160px 0px', (el, top) => {
    if (top < innerHeight) return; // on screen already: left alone
    el.classList.add('wait');
    inside.observe(el);
    timers.push(window.setTimeout(show, SHOW_ANYWAY, el));
  });
  // the box builder's blocks rise by its own hook (components/box/hooks.ts useRise), which survives its renders
  document.querySelectorAll('[data-rise]:not(#box *)').forEach((el) => near.observe(el));
  return () => {
    near.disconnect();
    inside.disconnect();
    timers.forEach(clearTimeout);
    document.querySelectorAll('.wait:not(.in)').forEach((el) => el.classList.remove('wait'));
  };
}
