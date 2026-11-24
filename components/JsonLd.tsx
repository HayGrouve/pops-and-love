import { flavourIds, getDictionary } from '@/dictionaries';
import { htmlLang, type Locale } from '@/lib/i18n';
import { iconUrl } from '@/lib/manifest-icons';
import { CONTACT, SITE_NAME, SITE_URL } from '@/lib/site';

/** The dictionaries' no-break spaces are typography for the page; structured data gets ordinary ones */
const plain = (text: string) => text.replace(/\u00a0/g, ' ');

/**
 * Structured data for search engines: the bakery (no address or opening hours: it bakes to order and has no shop to visit),
 * the website, and this language's page.
 *
 * The bakery is one entity in both languages: the same @id and url (the site's root, which proxy.ts sends to the visitor's
 * language) on /bg and /en, described in each page's language; each language's WebPage points at it (about).
 *
 * Its six flavours are its menu (hasMenu, a FoodEstablishment's own property: Menu > MenuSection > MenuItem), each with its name
 * and the short note shown under its pop. Not Products in an OfferCatalog: Google reads any Product as a candidate for its product
 * snippets and merchant listings, and reports one without a price (offers), review or rating as an error in Search Console. The
 * price is quoted per order and there are no reviews to cite, so a Product could only be fixed by inventing one. Menus have no
 * Google rich result, so nothing validates them against requirements the bakery can't meet; they stay plain, truthful data.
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
        url: SITE_URL,
        description: t.meta.description,
        email: CONTACT.email,
        telephone: CONTACT.telephone,
        sameAs: [CONTACT.instagram, CONTACT.tiktok],
        image: `${SITE_URL}/img/pop-06-hero-vase-cut-1200.webp`,
        logo: `${SITE_URL}${iconUrl('icon-512.png')}`,
        areaServed: { '@type': 'Country', name: 'Bulgaria' },
        // Organization has no inLanguage (that belongs to the pages below); knowsLanguage is its counterpart
        knowsLanguage: ['bg', 'en'],
        hasMenu: {
          '@type': 'Menu',
          '@id': `${pageUrl}#menu`,
          name: SITE_NAME,
          url: `${pageUrl}#flavours`,
          inLanguage: htmlLang[locale],
          hasMenuSection: {
            '@type': 'MenuSection',
            name: plain(t.flavours.title),
            description: plain(t.flavours.intro),
            hasMenuItem: flavourIds.map((id) => {
              const f = t.flavours.items[id];
              return {
                '@type': 'MenuItem',
                '@id': `${pageUrl}#flavour-${id}`,
                name: plain(f.name),
                // the note under the pop, as the page shows it (the bubbles' ingredient lists are stand-ins until confirmed)
                description: plain(f.note),
                image: `${SITE_URL}/img/pop-flavour-${id}-cut.webp`,
              };
            }),
          },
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
