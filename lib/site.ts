/**
 * The site's address, in one place. Set NEXT_PUBLIC_SITE_URL to the real domain (e.g. https://popsandlove.bg) and every
 * canonical URL, hreflang link, Open Graph URL, sitemap entry and JSON-LD id follows. Without it, a Vercel deployment uses its
 * production domain, and local development uses localhost.
 */
function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL;
  if (explicit) return explicit.replace(/\/+$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

export const SITE_URL = siteUrl();

export const SITE_NAME = 'Pops and Love';

export const CONTACT = {
  email: 'popsandlove@gmail.com',
  /** E.164; shown locally as 0878 837 052 */
  telephone: '+359878837052',
  telephoneDisplay: '+359 878 837 052',
  /** The local form, as on the business card: the order button's label */
  telephoneLocal: '0878 837 052',
  instagram: 'https://www.instagram.com/popsandlovee/',
  instagramHandle: '@popsandlovee',
  tiktok: 'https://www.tiktok.com/@popsandlovee',
  tiktokHandle: '@popsandlovee',
} as const;

/** The page background (black cherry): theme colour, icons, Open Graph image */
export const BRAND_BG = '#1F0D17';
export const BRAND_TEXT = '#F4E6DF';

/**
 * When each page's words last changed (YYYY-MM-DD): the sitemap's <lastmod> and the date on the privacy notice. Change the date
 * by hand along with the copy. A build-time date would move on every deploy, and search engines learn to ignore a lastmod that
 * always changes; Vercel exposes the deployed commit's SHA but not its date, and its shallow clone has no history to ask.
 */
export const CONTENT_UPDATED = {
  home: '2026-11-25',
  privacy: '2026-11-24',
} as const;
