export const locales = ['bg', 'en'] as const;
export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = 'en';

/** The cookie the language switcher sets: a visitor's own choice, which beats Accept-Language on `/` */
export const LOCALE_COOKIE = 'NEXT_LOCALE';

export function isLocale(value: string | undefined | null): value is Locale {
  return value === 'bg' || value === 'en';
}

/** <html lang>: Bulgarian, and British English (the copy is written in it) */
export const htmlLang: Record<Locale, string> = { bg: 'bg', en: 'en-GB' };

/** Open Graph locale */
export const ogLocale: Record<Locale, string> = { bg: 'bg_BG', en: 'en_GB' };

export function otherLocale(locale: Locale): Locale {
  return locale === 'bg' ? 'en' : 'bg';
}
