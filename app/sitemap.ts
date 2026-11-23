import type { MetadataRoute } from 'next';
import { locales } from '@/lib/i18n';
import type { PagePath } from '@/lib/seo';
import { CONTENT_UPDATED, SITE_URL } from '@/lib/site';

/** Each page in both languages, each listing every language as its alternate (hreflang), with x-default as the unprefixed path */
const pages: { path: PagePath; updated: string; changeFrequency: 'monthly' | 'yearly'; priority: number }[] = [
  { path: '', updated: CONTENT_UPDATED.home, changeFrequency: 'monthly', priority: 1 },
  { path: '/privacy', updated: CONTENT_UPDATED.privacy, changeFrequency: 'yearly', priority: 0.3 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap(({ path, updated, changeFrequency, priority }) => {
    const languages = Object.fromEntries(locales.map((l) => [l, `${SITE_URL}/${l}${path}`]));
    return locales.map((locale) => ({
      url: `${SITE_URL}/${locale}${path}`,
      // the date the page's words last changed (lib/site.ts), not the build's: a lastmod that moves every deploy gets ignored
      lastModified: updated,
      changeFrequency,
      priority,
      // x-default as the pages' <head> renders it: the site's root (no trailing slash) or the unprefixed path
      alternates: { languages: { ...languages, 'x-default': `${SITE_URL}${path}` } },
    }));
  });
}
