import type { Metadata } from 'next';
import { flavourIds, getDictionary, type FlavourId } from '@/dictionaries';
import { locales, ogLocale, otherLocale, type Locale, type PagePath } from './i18n';
import { cakePopPrices, type PriceMode } from './prices';
import { SITE_NAME } from './site';

/** The link preview drawn by app/[locale]/og-image.jpg/route.tsx */
export const OG_IMAGE = { width: 1200, height: 630, type: 'image/jpeg' } as const;

export type { PagePath } from './i18n';

/**
 * The per-page metadata both pages share: canonical URL, hreflang alternates (x-default is the unprefixed path, which proxy.ts
 * sends to the visitor's language), Open Graph and the Twitter card, with this language's link preview. Relative URLs resolve
 * against metadataBase (app/[locale]/layout.tsx), so on production every one of them is absolute on the site's own domain.
 */
export function pageMetadata({
  locale,
  path,
  title,
  description,
}: {
  locale: Locale;
  path: PagePath;
  title: string;
  description: string;
}): Metadata {
  const url = `/${locale}${path}`;
  const image = {
    url: `/${locale}/og-image.jpg`,
    width: OG_IMAGE.width,
    height: OG_IMAGE.height,
    type: OG_IMAGE.type,
    alt: getDictionary(locale).hero.alt,
  };
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: { ...Object.fromEntries(locales.map((l) => [l, `/${l}${path}`])), 'x-default': path || '/' },
    },
    openGraph: {
      type: 'website',
      url,
      siteName: SITE_NAME,
      title,
      description,
      locale: ogLocale[locale],
      alternateLocale: [ogLocale[otherLocale(locale)]],
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

/* -- The menu's prices in the JSON-LD (#28; components/JsonLd.tsx) -- */

/** One flavour's per-pop price as a schema.org Offer: plain, with no VAT properties (whether prices include VAT is an open owner fact) */
export interface FlavourOffer {
  '@type': 'Offer';
  price: string;
  priceCurrency: 'EUR';
}

/** Whole cents as schema.org wants a price: a dot-decimal string, never the page's Intl.NumberFormat money (250 → "2.50") */
export function decimalPrice(cents: number): string {
  if (!Number.isInteger(cents) || cents < 0) throw new Error(`not a price in whole cents: ${cents}`);
  return `${Math.floor(cents / 100)}.${String(cents % 100).padStart(2, '0')}`;
}

/**
 * Each flavour MenuItem's Offer, its cake pop price from the one price table (lib/prices.ts; the disc and the cakesicle stay out
 * of the JSON-LD), or null in hidden price mode, where the JSON-LD carries no prices at all. No box offers, AggregateOffer or priceRange: a box's price is a sum the builder works out, and nothing reads them.
 */
export function flavourOffers(
  mode: PriceMode,
  table: Record<FlavourId, { cents: number } | null> = cakePopPrices,
): Partial<Record<FlavourId, FlavourOffer>> | null {
  if (mode === 'hidden') return null;
  // a flavour not sold as a cake pop has no offer
  return Object.fromEntries(
    flavourIds.flatMap((id) => {
      const price = table[id];
      return price ? [[id, { '@type': 'Offer', price: decimalPrice(price.cents), priceCurrency: 'EUR' }]] : [];
    }),
  );
}
