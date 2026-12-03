import { focusLanding, holdLanding, landing } from './landing';
import { reducedMotion } from './media';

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
      scrollTo({ top: landing(t), behavior: reducedMotion() ? 'instant' : 'smooth' });
      if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
      focusLanding(t);
      holdLanding(t, signal);
    },
    { signal },
  );
}
