import { reducedMotion } from './media';

/** The scroll position at which `t` lands: its top at its scroll-margin-top. Not the browser's scrollIntoView, which adds the
    page's scroll padding (the box builder's, there for its pinned strip) and would land every section short. */
export function landing(t: HTMLElement) {
  const y = t.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(t).scrollMarginTop);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

/** In-page links glide to their section (and jump when motion is reduced) and put the #section in the address. Focus goes along,
    so a keyboard or screen reader user carries on from there. The glide is the browser's own: the visitor can stop it any time. */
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
