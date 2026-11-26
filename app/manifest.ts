import type { MetadataRoute } from 'next';
import { en } from '@/dictionaries/en';
import { pageDictionary } from '@/lib/page-copy';
import { iconUrl, MANIFEST_ICONS } from '@/lib/manifest-icons';
import { BRAND_BG, SITE_NAME } from '@/lib/site';

/*
 * The web app manifest (/manifest.webmanifest): the name, colours and icons a browser uses when someone adds the site to their
 * home screen. One manifest serves both languages, so its words are the English page's; start_url is `/`, which proxy.ts sends to
 * the visitor's language (their switcher choice first).
 *
 * display: 'browser'. The site is one page to read and then leave for an email app or Instagram, not a tool to keep open: a
 * home-screen shortcut should open it in the browser, with an address bar to share the link from and the back button people expect.
 * 'standalone' would make it installable as an app (Chrome asks for that), which buys a customer nothing here. Revisit if the site
 * ever grows into something people return to, such as order tracking.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: `${SITE_NAME}: ${en.hero.line1.replace(/,$/, '')} ${en.hero.line2.replace(/\.$/, '')}`,
    short_name: SITE_NAME,
    description: pageDictionary('en').meta.description,
    lang: 'en-GB',
    dir: 'ltr',
    start_url: '/',
    scope: '/',
    display: 'browser',
    background_color: BRAND_BG,
    theme_color: BRAND_BG,
    categories: ['food', 'shopping'],
    icons: MANIFEST_ICONS.map(({ file, size, purpose }) => ({
      src: iconUrl(file),
      sizes: `${size}x${size}`,
      type: 'image/png',
      purpose,
    })),
  };
}
