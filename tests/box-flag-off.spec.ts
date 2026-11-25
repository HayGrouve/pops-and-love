import { expect, test, type Page } from '@playwright/test';

/*
 * Flag off: production is unchanged by Create your box until the prices are confirmed (issue #31, decision 3). Runs against the
 * hidden server (the `VERCEL_ENV=production` build, port 3101; see playwright.config.ts).
 *
 * The golden snapshots in box-flag-off.spec.ts-snapshots/ were taken on main before any of the section's code existed. They hold
 * everything a visitor, a crawler or the privacy notice can see, not the HTML (chunk hashes and the inline RSC payload change with
 * any code change): the accessibility tree of the body (roles, names, text and every link's URL), the head tags search engines
 * and link previews read, the JSON-LD, and the sitemap. Stored once, not per project (snapshotPathTemplate), and taken in desktop
 * Chromium only (@golden). A deliberate change to what they hold updates them with `--update-snapshots` in the same PR.
 *
 * Nothing in them may change from build to build: the addresses come from SITE_URL (http://localhost:3000 with no
 * NEXT_PUBLIC_SITE_URL), the dates from CONTENT_UPDATED, and the one moving value, the footer's copyright year, is written as YYYY.
 * The pages carry no CSP nonce (next.config.ts), and the icon links with their content hashes are not among the tags kept.
 */

const documents = ['/bg', '/en', '/bg/privacy', '/en/privacy'] as const;

/** `/bg/privacy` → `bg-privacy`: the snapshot files' names */
const slug = (path: string) => path.slice(1).replaceAll('/', '-');

/** The copyright year moves on by itself every January (components/Home.tsx); nothing else in the snapshots may move */
const yearless = (text: string) => text.replace(/©\s\d{4}/g, '© YYYY');

/** PageEffects has run (it unhides the pops' buttons and labels the bubbles), so the tree is the one a visitor gets */
async function settled(page: Page, path: string) {
  if (path === '/bg' || path === '/en') await expect(page.locator('.pops.live')).toHaveCount(1);
}

/** The head tags search engines and link previews read, one per line, in document order */
function headTags(page: Page) {
  return page.evaluate(() => {
    const lines = [`html lang: ${document.documentElement.lang}`, `title: ${document.title}`];
    const selector = [
      'meta[name="description"]',
      'meta[name="robots"]',
      'meta[name="googlebot"]',
      'link[rel="canonical"]',
      'link[rel="alternate"][hreflang]',
      'meta[property^="og:"]',
      'meta[name^="twitter:"]',
    ].join(', ');
    for (const tag of document.head.querySelectorAll(selector)) {
      if (tag instanceof HTMLLinkElement) {
        const hreflang = tag.getAttribute('hreflang');
        lines.push(`link ${tag.rel}${hreflang ? ` ${hreflang}` : ''}: ${tag.getAttribute('href')}`);
      } else {
        lines.push(`meta ${tag.getAttribute('property') ?? tag.getAttribute('name')}: ${tag.getAttribute('content')}`);
      }
    }
    return `${lines.join('\n')}\n`;
  });
}

/** Every JSON-LD block, parsed and pretty-printed */
async function jsonLd(page: Page) {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  if (blocks.length === 0) return '(no JSON-LD)\n';
  return `${blocks.map((block) => JSON.stringify(JSON.parse(block), null, 2)).join('\n\n')}\n`;
}

test.describe('golden snapshots from main', { tag: '@golden' }, () => {
  // no scroll reveal or entrance half-way through when the tree is read
  test.use({ reducedMotion: 'reduce' });

  for (const path of documents) {
    test(`${path}: the page, its head tags and its JSON-LD are as on main`, async ({ page }) => {
      await page.goto(path);
      await settled(page, path);
      expect(yearless(await page.locator('body').ariaSnapshot())).toMatchSnapshot(`${slug(path)}.aria.yml`);
      expect(await headTags(page)).toMatchSnapshot(`${slug(path)}.head.txt`);
      expect(await jsonLd(page)).toMatchSnapshot(`${slug(path)}.jsonld.json`);
    });
  }

  test('sitemap.xml is as on main', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(await response.text()).toMatchSnapshot('sitemap.xml');
  });
});
