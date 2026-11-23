import type { StatusChrome } from '@/components/StatusPage';
import { getDictionary } from '@/dictionaries';
import { otherLocale, type Locale } from '@/lib/i18n';

/** The words a status page needs (components/StatusPage.tsx), picked from the dictionary on the server. Client components (the
    error boundary, the 404) get them for one language through StatusChromeProvider instead of bundling both dictionaries. */
export function statusChrome(locale: Locale): StatusChrome {
  const t = getDictionary(locale);
  const { aria, flavours, how, cta, ctaShort } = t.nav;
  return {
    locale,
    skip: t.skip,
    nav: { aria, flavours, how, cta, ctaShort },
    switchTo: getDictionary(otherLocale(locale)).switchTo,
    footerNavAria: t.footer.navAria,
    status: t.status,
  };
}
