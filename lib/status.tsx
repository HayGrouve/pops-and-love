import { Footer, Header } from '@/components/Home';
import type { StatusChrome } from '@/components/StatusPage';
import { getDictionary } from '@/dictionaries';
import type { Locale } from '@/lib/i18n';

/** What a status page needs (components/StatusPage.tsx), made on the server: the site's nav and footer, linking to the home page
    and its sections (page: null), and the dictionary's status block. Client components (the error boundary, the in-page 404) get it
    from the layout through StatusChromeProvider, already rendered, instead of bundling the dictionaries. */
export function statusChrome(locale: Locale): StatusChrome {
  const t = getDictionary(locale);
  return {
    locale,
    skip: t.skip,
    header: <Header t={t} locale={locale} page={null} />,
    footer: <Footer t={t} locale={locale} page={null} />,
    status: t.status,
  };
}
