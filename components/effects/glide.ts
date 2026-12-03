import { reducedMotion } from './media';

/** The scroll position at which `t` lands. Not scrollIntoView, which adds the box builder's scroll padding and lands short. */
export function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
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
      scrollTo({ top: landing(t), behavior: reducedMotion() ? 'instant' : 'smooth' });
      if (location.hash !== a.hash) history.pushState(history.state, '', a.hash);
      if (!t.hasAttribute('tabindex')) t.setAttribute('tabindex', '-1');
      t.focus({ preventScroll: true });
    },
    { signal },
  );
}
