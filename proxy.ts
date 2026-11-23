import { NextResponse, type NextRequest } from 'next/server';
import { defaultLocale, isLocale, LOCALE_COOKIE, type Locale } from '@/lib/i18n';

/*
 * Language routing. Every page lives under /bg or /en, and those are never redirected (crawlers reach both).
 * Anything else is sent (307) to a language:
 *   1. the NEXT_LOCALE cookie, set when the visitor picked a language with the switcher;
 *   2. else Accept-Language: the first entry, by q-order, that is Bulgarian or English;
 *   3. else English.
 * The prototype's shared links (?lang=bg|en) go to that language's page, on any path.
 */

/** The browser's languages, best first (stable for equal q), as primary subtags: "bg-BG;q=0.9" -> "bg" */
function acceptedLanguages(header: string | null): string[] {
  if (!header) return [];
  return header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.trim().toLowerCase().split('-')[0], q: Number.isFinite(weight) ? weight : 0, index };
    })
    .filter((entry) => entry.lang && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
    .map((entry) => entry.lang);
}

function pickLocale(request: NextRequest): Locale {
  const chosen = request.cookies.get(LOCALE_COOKIE)?.value;
  if (isLocale(chosen)) return chosen;
  return acceptedLanguages(request.headers.get('accept-language')).find(isLocale) ?? defaultLocale;
}

export function proxy(request: NextRequest) {
  const url = request.nextUrl.clone();
  const [, first, ...rest] = url.pathname.split('/');
  const legacy = url.searchParams.get('lang');

  if (isLocale(first)) {
    // /bg?lang=en and the like: the old query string names the language
    if (!isLocale(legacy)) return NextResponse.next();
    url.searchParams.delete('lang');
    url.pathname = ['', legacy, ...rest].join('/');
    return NextResponse.redirect(url, 307);
  }

  const locale = isLocale(legacy) ? legacy : pickLocale(request);
  url.searchParams.delete('lang');
  url.pathname = `/${locale}${url.pathname === '/' ? '' : url.pathname}`;
  const response = NextResponse.redirect(url, 307);
  // The answer depends on these request headers: no shared cache may hand one visitor's language to another
  response.headers.set('Vary', 'Cookie, Accept-Language');
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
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
