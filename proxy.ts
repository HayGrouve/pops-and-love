import { NextResponse, type NextRequest } from 'next/server';
import { livePages } from '@/lib/fact-pages';
import { factPagePaths, isLocale, isPagePath, LOCALE_COOKIE, LOCALE_HEADER, visitorLocale, type Locale, type PagePath } from '@/lib/i18n';

/*
 * Language routing. Every page lives under /bg or /en, and those are never redirected (crawlers reach both).
 *   /, /privacy   a page's unprefixed address (its hreflang x-default): 307 to that page in a language: 1. the NEXT_LOCALE cookie,
 *                 set when the visitor picked a language with the switcher; 2. else Accept-Language: the first entry, by q-order,
 *                 that is Bulgarian or English; 3. else English. Any capitalisation (/Privacy) goes to the same page. A page that
 *                 shows the owners' answers (/allergens) does so only once it exists (lib/fact-pages.ts); until then it is a 404.
 *   /BG/Privacy   308 to /bg/privacy: the whole path in lower case (every page's address is), query string kept. The browser keeps
 *                 a #fragment across the redirect itself (it never reaches the server).
 *   ?lang=bg|en   the prototype's shared links: 307 to that language's page (on /, and on /bg, /en and the pages under them).
 *   /xyz/...      any other first segment is a real 404 (status 404 at that address, not a redirect to one), like an unknown
 *                 path under /bg or /en: Next answers with app/global-not-found.tsx. This passes it the language in a request
 *                 header: the address's (/bg/nope), else the one chosen as for / (or by ?lang=).
 * Trailing slashes are Next's own: /bg/ is 308 to /bg before this runs.
 */

/** The fact pages that don't exist with this build's answers, worked out once. Where the answers can't be read here (FACTS=sample on a
    preview, whose function doesn't carry the test fixture) every one counts as missing: their unprefixed addresses are 404s, not errors. */
let missing: readonly PagePath[] | undefined;
const isMissing = (page: PagePath) => (missing ??= missingPages()).includes(page);

function missingPages(): readonly PagePath[] {
  try {
    const live = livePages();
    return factPagePaths.filter((path) => !live.includes(path));
  } catch {
    return factPagePaths;
  }
}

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
      url.pathname = ['', legacy, ...rest].join('/').toLowerCase();
      return NextResponse.redirect(url, 307);
    }
    const lower = url.pathname.toLowerCase();
    if (lower === url.pathname) return onward(request, named);
    url.pathname = lower;
    return NextResponse.redirect(url, 308);
  }

  const locale = isLocale(legacy) ? legacy : pickLocale(request);

  // A page's unprefixed address (/, /privacy): the page in the visitor's language
  const page = url.pathname === '/' ? '' : url.pathname.toLowerCase();
  if (isPagePath(page) && !isMissing(page)) {
    url.searchParams.delete('lang');
    url.pathname = `/${locale}${page}`;
    return personal(NextResponse.redirect(url, 307));
  }

  // No page lives here: Next answers 404 with app/global-not-found.tsx, in the visitor's language
  return personal(onward(request, locale));
}

export const config = {
  matcher: [
    /*
     * Everything except Next's own files, the public folder's (anything with a file extension: fonts, images, favicon.ico,
     * sitemap.xml, robots.txt), the generated icons and link-preview images, and /_vercel/*.
     * Vercel Web Analytics and Speed Insights: on Vercel their scripts and endpoints live under a hashed first-party prefix per
     * project (/18518ad607e76dff/script.js, /18518ad607e76dff/view, /758314d521a471c8/vitals), which Vercel's edge answers
     * itself, before the deployment and this proxy are reached; /_vercel/* is their unprefixed default. Neither would be
     * redirected here anyway: only a language, / and a page's unprefixed address are, and a hash is none of them.
     */
    '/((?!_next/|_vercel/|api/|fonts/|img/|icon|apple-icon|.*opengraph-image|.*twitter-image|.*\\..*).*)',
  ],
};
