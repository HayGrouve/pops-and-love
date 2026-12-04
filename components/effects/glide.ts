import { focusLanding, land, landing, startLanding } from './landing';
import { reducedMotion } from './media';
import { asLeft, scrollNow } from './scroll';

/** As long as Chromium's own smooth scroll: longer for a longer way, to a limit (ms) */
const duration = (way: number) => Math.min(720, (Math.sqrt(Math.abs(way)) * 1000) / 60);
const ease = (time: number) => (1 - Math.cos(Math.PI * time)) / 2;

/** Scrolls to where `t` lands, a share of what is left each frame: whatever the page does on the way, it ends there */
function glideTo(t: HTMLElement, run: AbortController) {
  const lasts = duration(landing(t) - scrollY);
  if (lasts === 0) return land(t, run); // already there
  let began = 0;
  let done = 0;
  const frame = (now: number) => {
    if (run.signal.aborted) return;
    if (!asLeft()) return run.abort(); // a scroll this frame, before its scroll event
    began ||= now;
    const next = ease(Math.min(1, (now - began) / lasts));
    if (next === 1) return land(t, run);
    scrollNow(scrollY + ((landing(t) - scrollY) * (next - done)) / (1 - done));
    done = next;
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/** In-page links glide to their section. Focus goes along, so a keyboard or screen reader user carries on from there. */
export function glide(signal: AbortSignal) {
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
      if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const t = document.getElementById(decodeURIComponent(a.hash.slice(1)));
      if (!t) return;
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
      focusLanding(t);
      const run = startLanding(signal);
      if (reducedMotion()) land(t, run);
      else glideTo(t, run);
    },
    { signal },
  );
}
