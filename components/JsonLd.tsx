import { getDictionary } from '@/dictionaries';
import { htmlLang, type Locale } from '@/lib/i18n';
import { CONTACT, SITE_NAME, SITE_URL } from '@/lib/site';

/**
 * Structured data for search engines: the bakery (no address or opening hours: it bakes to order and has no shop to visit),
 * the website, and this language's page.
 */
export function JsonLd({ locale }: { locale: Locale }) {
  const t = getDictionary(locale);
  const pageUrl = `${SITE_URL}/${locale}`;
  const bakeryId = `${SITE_URL}/#bakery`;
  const websiteId = `${SITE_URL}/#website`;
  const data = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Bakery',
        '@id': bakeryId,
        name: SITE_NAME,
        url: pageUrl,
        description: t.meta.description,
        email: CONTACT.email,
        telephone: CONTACT.telephone,
        sameAs: [CONTACT.instagram],
        image: `${SITE_URL}/img/pop-06-hero-vase-cut-1200.webp`,
        logo: `${SITE_URL}/apple-icon`,
        areaServed: { '@type': 'Country', name: 'Bulgaria' },
        // Organization has no inLanguage (that belongs to the pages below); knowsLanguage is its counterpart
        knowsLanguage: ['bg', 'en'],
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: ['bg', 'en'],
        publisher: { '@id': bakeryId },
      },
      {
        '@type': 'WebPage',
        '@id': `${pageUrl}#webpage`,
        url: pageUrl,
        name: t.meta.title,
        description: t.meta.description,
        inLanguage: htmlLang[locale],
        isPartOf: { '@id': websiteId },
        about: { '@id': bakeryId },
      },
    ],
  };
  return (
    <script
      type="application/ld+json"
      // JSON in a script element: escape "<" so no string can close the tag
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
