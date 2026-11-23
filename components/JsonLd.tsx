import { flavourIds, getDictionary } from '@/dictionaries';
import { htmlLang, type Locale } from '@/lib/i18n';
import { iconUrl } from '@/lib/manifest-icons';
import { CONTACT, SITE_NAME, SITE_URL } from '@/lib/site';

/** The dictionaries' no-break spaces are typography for the page; structured data gets ordinary ones */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

/**
 * Structured data for search engines: the bakery (no address or opening hours: it bakes to order and has no shop to visit),
 * the website, and this language's page. The bakery's six flavours are its offer catalogue, one Product each, named and
 * described in the page's language (no prices or ratings: the price is quoted per order, and there are no reviews to cite).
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
        logo: `${SITE_URL}${iconUrl('icon-512.png')}`,
        areaServed: { '@type': 'Country', name: 'Bulgaria' },
        // Organization has no inLanguage (that belongs to the pages below); knowsLanguage is its counterpart
        knowsLanguage: ['bg', 'en'],
        hasOfferCatalog: {
          '@type': 'OfferCatalog',
          name: t.flavours.title,
          numberOfItems: flavourIds.length,
          itemListElement: flavourIds.map((id) => {
            const f = t.flavours.items[id];
            return {
              '@type': 'Offer',
              itemOffered: {
                '@type': 'Product',
                '@id': `${pageUrl}#flavour-${id}`,
                name: plain(f.name),
                // the note under the pop and its ingredients, as the speech bubble lists them
                description: plain(`${f.note}. ${t.flavours.madeWith}: ${f.made.join(', ')}.`),
                image: `${SITE_URL}/img/pop-flavour-${id}-cut.webp`,
                brand: { '@id': bakeryId },
              },
            };
          }),
        },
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
