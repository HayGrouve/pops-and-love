import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { preload } from 'react-dom';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { ServiceWorker } from '@/components/ServiceWorker';
import { StatusChromeProvider } from '@/components/StatusChrome';
import { getDictionary } from '@/dictionaries';
import { htmlLang, isLocale, locales } from '@/lib/i18n';
import { BRAND_BG, SITE_URL } from '@/lib/site';
import { statusChrome } from '@/lib/status';
import '../fonts.css';
import '../globals.css';

/** /bg and /en, each prerendered as complete HTML; any other first segment is a 404 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export const dynamicParams = false;

/** Relative URLs in the metadata (canonical, hreflang, Open Graph) resolve against the site's address (lib/site.ts) */
export const metadata: Metadata = { metadataBase: new URL(SITE_URL) };

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: BRAND_BG,
  colorScheme: 'dark',
};

/* The faces the first screen needs, fetched before the stylesheet asks for them: Fraunces (headline, both styles) and Sofia Sans
   (body) in Latin, and on the Bulgarian page their Cyrillic: Vollkorn for the headings' letters, Sofia's Cyrillic for the body. */
const preloads = {
  en: ['fraunces-normal-latin', 'fraunces-italic-latin', 'sofia-sans-normal-latin'],
  bg: [
    'fraunces-normal-latin',
    'fraunces-italic-latin',
    'sofia-sans-normal-latin',
    'vollkorn-normal-cyrillic',
    'vollkorn-italic-cyrillic',
    'sofia-sans-normal-cyrillic',
  ],
};

export default async function LocaleLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  for (const font of preloads[locale]) {
    preload(`/fonts/${font}.woff2`, { as: 'font', type: 'font/woff2', crossOrigin: '' });
  }
  return (
    <html lang={htmlLang[locale]}>
      <body>
        {/* Edge pages: the 404 and error pages' copy, the offline banner, the service worker (offline support) */}
        <StatusChromeProvider value={statusChrome(locale)}>{children}</StatusChromeProvider>
        <ConnectionStatus {...getDictionary(locale).status.banner} />
        <ServiceWorker />
      </body>
    </html>
  );
}
