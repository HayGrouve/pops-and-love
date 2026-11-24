import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, LOCALE_COOKIE, LOCALE_HEADER, visitorLocale, type Locale } from '@/lib/i18n';

/*
 * Language routing. Every page lives under /bg or /en, and those are never redirected (crawlers reach both).
 *   /             307 to a language: 1. the NEXT_LOCALE cookie, set when the visitor picked a language with the switcher;
 *                 2. else Accept-Language: the first entry, by q-order, that is Bulgarian or English; 3. else English.
 *   /BG/...       308 to /bg/... (a language in capitals is still that language).
 *   ?lang=bg|en   the prototype's shared links: 307 to that language's page (on /, and on /bg, /en and the pages under them).
 *   /xyz/...      any other first segment is a real 404 (status 404 at that address, not a redirect to one), like an unknown
 *                 path under /bg or /en: Next answers with app/global-not-found.tsx. This passes it the language in a request
 *                 header: the address's (/bg/nope), else the one chosen as for / (or by ?lang=).
 * Trailing slashes are Next's own: /bg/ is 308 to /bg before this runs.
 */

function pickLocale(request: NextRequest): Locale {
  return visitorLocale(request.cookies.get(LOCALE_COOKIE)?.value, request.headers.get('accept-language'));
}

/** Carries on to the page, telling a 404 (app/global-not-found.tsx, which cannot see the address) which language to speak */
function onward(request: NextRequest, locale: Locale) {
  const headers = new Headers(request.headers);
  headers.set(LOCALE_HEADER, locale);
  return NextResponse.next({ request: { headers } });
}

/** The answer depends on these request headers: no shared cache may hand one visitor's language to another */
function personal(response: NextResponse) {
  response.headers.set('Vary', 'Cookie, Accept-Language');
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const [, first, ...rest] = url.pathname.split('/');
  const legacy = url.searchParams.get('lang');
  const named = first.toLowerCase();

  if (isLocale(named)) {
    // /bg?lang=en and the like: the old query string names the language
    if (isLocale(legacy)) {
      url.searchParams.delete('lang');
      url.pathname = ['', legacy, ...rest].join('/');
      return NextResponse.redirect(url, 307);
    }
    if (named === first) return onward(request, named);
    url.pathname = ['', named, ...rest].join('/');
    return NextResponse.redirect(url, 308);
  }

  const locale = isLocale(legacy) ? legacy : pickLocale(request);

  if (url.pathname === '/') {
    url.searchParams.delete('lang');
    url.pathname = `/${locale}`;
    return personal(NextResponse.redirect(url, 307));
  }

  // No page lives here: Next answers 404 with app/global-not-found.tsx, in the visitor's language
  return personal(onward(request, locale));
}

export const config = {
  matcher: [
    /*
     * Everything except Next's own files, the public folder's (anything with a file extension: fonts, images, favicon.ico,
     * sitemap.xml, robots.txt), the generated icons and link-preview images, and Vercel's /_vercel/* (Web Analytics and Speed
     * Insights report to /_vercel/insights/view and the like, which must not be sent to a language).
     */
    '/((?!_next/|_vercel/|api/|fonts/|img/|icon|apple-icon|.*opengraph-image|.*twitter-image|.*\\..*).*)',
  ],
};
