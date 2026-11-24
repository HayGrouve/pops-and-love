import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { Icon } from '@/components/Icon';
import { StatusPage } from '@/components/StatusPage';
import { getDictionary } from '@/dictionaries';
import { htmlLang, isLocale, LOCALE_COOKIE, LOCALE_HEADER, visitorLocale } from '@/lib/i18n';
import { BRAND_BG, SITE_URL } from '@/lib/site';
import { statusChrome } from '@/lib/status';
import './fonts.css';
import './globals.css';

/*
 * The 404 page, for every address no page claims: /bg/nope, /en/old/link, /xyz, /old.html. Next sends it with status 404, as
 * complete server-rendered HTML. (app/[locale]/not-found.tsx only serves a notFound() thrown inside a page, which Next 16 renders in
 * the browser.) The root layout lives under [locale], so this page brings its own document and part of its head: the robots tag
 * (noindex, but follow its links home) and the manifest link are set below, because on Vercel Next adds neither to this page by
 * itself (`next start` does, which hid the gap); the icons come from the file conventions (app/icon.tsx, apple-icon.tsx,
 * favicon.ico). It speaks the language proxy.ts names in a request header (the address's, else the visitor's); where the proxy
 * does not run (paths with a file extension) it picks the same way itself: the language cookie, else Accept-Language, else English.
 */

async function locale() {
  const [list, jar] = await Promise.all([headers(), cookies()]);
  const named = list.get(LOCALE_HEADER);
  return isLocale(named) ? named : visitorLocale(jar.get(LOCALE_COOKIE)?.value, list.get('accept-language'));
}

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: BRAND_BG, colorScheme: 'dark' };

export async function generateMetadata(): Promise<Metadata> {
  return {
    metadataBase: new URL(SITE_URL),
    title: getDictionary(await locale()).status.notFound.title,
    robots: { index: false, follow: true },
    manifest: '/manifest.webmanifest',
  };
}

export default async function GlobalNotFound() {
  const chrome = statusChrome(await locale());
  return (
    <html lang={htmlLang[chrome.locale]}>
      <body>
        <StatusPage
          chrome={chrome}
          kind="notFound"
          actions={
            <a className="btn" href={`/${chrome.locale}`}>
              <Icon name="arrow-left" />
              {chrome.status.home}
            </a>
          }
        />
      </body>
    </html>
  );
}
