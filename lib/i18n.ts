export const locales = ['bg', 'en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

/** The pages that exist only once the owners' answers they show are in (lib/fact-pages.ts) */
export const factPagePaths = ['/allergens', '/ordering', '/terms', '/about'] as const;
export type FactPagePath = (typeof factPagePaths)[number];

/** Every page's path below its language: '' for the home page (/bg, /en), '/privacy' for the privacy notice, and the fact pages. Each
    also answers at its unprefixed address (/, /privacy: hreflang x-default), which proxy.ts sends to the visitor's language. */
export const pagePaths = ['', '/privacy', ...factPagePaths] as const;
export type PagePath = (typeof pagePaths)[number];

export function isPagePath(value: string): value is PagePath {
  return (pagePaths as readonly string[]).includes(value);
}

/** The cookie the language switcher sets: a visitor's own choice, which beats Accept-Language on `/` */
export const LOCALE_COOKIE = 'NEXT_LOCALE';

/** The request header proxy.ts adds for app/global-not-found.tsx: the language a 404 should speak */
export const LOCALE_HEADER = 'x-pops-locale';

export function isLocale(value: string | undefined | null): value is Locale {
  return value === 'bg' || value === 'en';
}

/** <html lang>: Bulgarian, and British English (the copy is written in it). Also the locale every Intl formatter uses (dates, money,
    lists), so the page formats in the language it declares. */
export const htmlLang: Record<Locale, string> = { bg: 'bg', en: 'en-GB' };

/** Open Graph locale */
export const ogLocale: Record<Locale, string> = { bg: 'bg_BG', en: 'en_GB' };

export function otherLocale(locale: Locale): Locale {
  return locale === 'bg' ? 'en' : 'bg';
}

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

/** A visitor's language when the address names none (proxy.ts, app/global-not-found.tsx): the NEXT_LOCALE cookie, else the first
    of Bulgarian or English in Accept-Language, else English */
export function visitorLocale(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  return acceptedLanguages(acceptLanguage).find(isLocale) ?? defaultLocale;
}
