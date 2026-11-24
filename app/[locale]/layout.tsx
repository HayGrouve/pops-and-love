import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import { preload } from 'react-dom';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { ConnectionStatus } from '@/components/ConnectionStatus';
import { ServiceWorker } from '@/components/ServiceWorker';
import { StatusChromeProvider } from '@/components/StatusChrome';
import { getDictionary } from '@/dictionaries';
import { htmlLang, isLocale, locales } from '@/lib/i18n';
import { BRAND_BG, SITE_NAME, SITE_URL } from '@/lib/site';
import { statusChrome } from '@/lib/status';
import '../fonts.css';
import '../globals.css';

/** /bg and /en, each prerendered as complete HTML; any other first segment is a 404 */
export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export const dynamicParams = false;

/** Relative URLs in the metadata (canonical, hreflang, Open Graph) resolve against the site's address (lib/site.ts) */
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // SEO: who publishes the site, how it may be indexed, and search-console ownership (see the README)
  applicationName: SITE_NAME,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'food',
  robots: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 },
  // Safari on iOS may guess that runs of digits are phone numbers and link them; the real contact links are marked up already
  formatDetection: { telephone: false, email: false, address: false },
  // The home-screen label on iOS (else the long <title>). Only the title: appleWebApp would also declare the site a standalone
  // web app (mobile-web-app-capable), against the manifest's display: 'browser' (app/manifest.ts)
  other: { 'apple-mobile-web-app-title': SITE_NAME },
  verification: siteVerification(),
};

/** The search consoles' ownership tokens, from the environment (.env.example); a tag is rendered only when its token is set */
function siteVerification(): Metadata['verification'] {
  const google = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
  const bing = process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION?.trim();
  if (!google && !bing) return undefined;
  return { ...(google && { google }), ...(bing && { other: { 'msvalidate.01': bing } }) };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: BRAND_BG,
  colorScheme: 'dark',
};

/* The faces the first screen needs, fetched before the stylesheet asks for them: Fraunces (headline, both styles) and Sofia Sans
   (body) in Latin, and on the Bulgarian page their Cyrillic: Vollkorn for the headings' letters, Sofia's Cyrillic for the body.
   All six render on /bg's first screen too: the brand is Fraunces, and spaces, digits and "EN" fall in the Latin subsets. Leaving
   the Latin ones out of /bg's preloads was tried (November 2026): the later swap moved the brand (CLS above 0), so they stay. */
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
        {/* Vercel Web Analytics and Speed Insights: cookieless, their scripts load after hydration from hashed paths on this origin
            (/18518ad607e76dff/script.js and the like), which Vercel's edge answers before the app (README, Analytics).
            Only in Vercel builds: elsewhere (pnpm start, CI) their scripts don't exist and would only log 404s. */}
        {process.env.VERCEL === '1' && (
          <>
            <Analytics />
            <SpeedInsights />
          </>
        )}
      </body>
    </html>
  );
}
