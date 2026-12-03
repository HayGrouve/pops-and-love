import { LOCALE_COOKIE } from '@/lib/i18n';

/** The language switcher is a plain link. A click on it also remembers the choice in a cookie, which `/` honours before the
    browser's languages (proxy.ts). */
export function languageSwitch(signal: AbortSignal) {
  document.addEventListener(
    'click',
    (e) => {
      const a = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a.lang') : null;
      const locale = a?.getAttribute('hreflang');
      if (locale !== 'bg' && locale !== 'en') return;
      const secure = location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
    },
    { signal },
  );
}
