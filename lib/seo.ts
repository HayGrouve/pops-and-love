import type { Metadata } from 'next';
import { getDictionary } from '@/dictionaries';
import { locales, ogLocale, otherLocale, type Locale } from './i18n';
import { SITE_NAME } from './site';

/** The link preview drawn by app/[locale]/og-image.jpg/route.tsx */
export const OG_IMAGE = { width: 1200, height: 630, type: 'image/jpeg' } as const;

/** A page's path below its language: '' for the home page, '/privacy' for the privacy notice */
export type PagePath = '' | '/privacy';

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
