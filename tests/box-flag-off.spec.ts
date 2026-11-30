import { expect, test, type Page } from '@playwright/test';
import { boxSizes } from '../lib/box';
import { boxFiles, popSrc } from '../lib/box-art';
import { SAVED_BOX_KEY } from '../lib/box-storage';
import { prices } from '../lib/prices';
import { flavourIds } from '../dictionaries';

/*
 * Flag off: production is unchanged by Create your box until the prices are confirmed (issue #31, decision 3). Runs against the
 * hidden server (the `VERCEL_ENV=production` build, port 3101; see playwright.config.ts).
 *
 * The golden snapshots in box-flag-off.spec.ts-snapshots/ were taken on main before any of the section's code existed. They hold
 * everything a visitor, a crawler or the privacy notice can see, not the HTML (chunk hashes and the inline RSC payload change with
 * any code change): the accessibility tree of the body (roles, names, text and every link's URL); every id and link target in the
 * body, hidden ones and the no-script fallback included; every meta and link tag in the head; the JSON-LD; and the sitemap. Stored once, not per project (snapshotPathTemplate), and taken in desktop
 * Chromium only (@golden). A deliberate change to what they hold updates them with `--update-snapshots` in the same PR.
 *
 * Nothing in them may change from build to build: the addresses come from SITE_URL (http://localhost:3000 with no
 * NEXT_PUBLIC_SITE_URL), the dates from CONTENT_UPDATED, and the one moving value, the footer's copyright year, is written as YYYY.
 * The pages carry no CSP nonce (next.config.ts); the content-hashed links in the head are normalised (headTags).
 */

// Once the prices are confirmed there is no flag-off state left anywhere: the hidden build is live too (#31 decision 2)
test.skip(prices.confirmed, 'prices confirmed: production shows Create your box, so the flag-off state no longer exists');

const documents = ['/bg', '/en', '/bg/privacy', '/en/privacy'] as const;

/** `/bg/privacy` → `bg-privacy`: the snapshot files' names */
const slug = (path: string) => path.slice(1).replaceAll('/', '-');

/** The copyright year moves on by itself every January (components/Home.tsx); nothing else in the snapshots may move */
const yearless = (text: string) => text.replace(/©\s\d{4}/g, '© YYYY');

/** PageEffects has run (it unhides the pops' buttons and labels the bubbles), so the tree is the one a visitor gets */
async function settled(page: Page, path: string) {
  if (path === '/bg' || path === '/en') await expect(page.locator('.pops.live')).toHaveCount(1);
}

/**
 * Every <meta> and <link> in the served head (what crawlers and link previews read first), one per line in document order, with
 * all its attributes in a fixed order; then the title and <html lang>. Two kinds of link are changed so that a rebuild of the same
 * code gives the same text: Next's own files under /_next/ (stylesheets, script preloads: content-hashed chunk names) are left out,
 * and an icon link's query, a hash of the icon's content, is written as ?[hash].
 */
function headTags(page: Page, html: string) {
  return page.evaluate((html) => {
    const served = new DOMParser().parseFromString(html, 'text/html');
    const lines = [`html lang="${served.documentElement.lang}"`, `title ${served.title}`];
    for (const tag of served.head.querySelectorAll('meta, link')) {
      const href = tag.getAttribute('href') ?? '';
      if (tag.localName === 'link' && href.startsWith('/_next/')) continue;
      const icon = tag.localName === 'link' && /(^|\s)(icon|apple-touch-icon)(\s|$)/.test(tag.getAttribute('rel') ?? '');
      const attributes = [...tag.attributes]
        .map(({ name, value }) => [name, name === 'href' && icon ? value.replace(/\?.*$/, '?[hash]') : value])
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([name, value]) => `${name}="${value}"`);
      lines.push(`${tag.localName} ${attributes.join(' ')}`);
    }
    return `${lines.join('\n')}\n`;
  }, html);
}

/**
 * Every element with an id and every link's target in the body, hidden ones included, so nothing can hide in the page unseen by
 * the accessibility tree: a hidden section, a popover, a <template>, or the no-script fallback. Taken twice: from the served HTML
 * parsed with scripting off (so <noscript> content is elements, as for a visitor without JavaScript), and from the live page once
 * its script has run (anything the script adds).
 */
async function anchors(page: Page, html: string) {
  return page.evaluate((html) => {
    const list = (root: ParentNode): string[] =>
      // not <script>: Next's bootstrap scripts carry framework ids, not the page's
      [...root.querySelectorAll('[id]:not(script), a[href], template')].flatMap((el) => {
        const lines: string[] = [];
        if (el.id) lines.push(`${el.localName}#${el.id}${el.closest('[hidden]') ? ' (hidden)' : ''}`);
        if (el.localName === 'a' && el.hasAttribute('href')) lines.push(`a -> ${el.getAttribute('href')}`);
        if (el instanceof HTMLTemplateElement) lines.push(...list(el.content).map((line) => `template: ${line}`));
        return lines;
      });
    // DOMParser documents have scripting off: <noscript> is parsed as markup
    const served = new DOMParser().parseFromString(html, 'text/html');
    return `served, without scripts:\n${list(served.body).join('\n')}\n\nlive, after the script:\n${list(document.body).join('\n')}\n`;
  }, html);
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
    test(`${path}: the page, its head tags and its JSON-LD are as on main`, async ({ page, request }) => {
      const response = await request.get(path);
      expect(response.status()).toBe(200);
      const html = await response.text();
      await page.goto(path);
      await settled(page, path);
      expect(yearless(await page.locator('body').ariaSnapshot())).toMatchSnapshot(`${slug(path)}.aria.yml`);
      expect(await anchors(page, html)).toMatchSnapshot(`${slug(path)}.ids.txt`);
      expect(await headTags(page, html)).toMatchSnapshot(`${slug(path)}.head.txt`);
      expect(await jsonLd(page)).toMatchSnapshot(`${slug(path)}.jsonld.json`);
    });
  }

  test('sitemap.xml is as on main', async ({ request }) => {
    const response = await request.get('/sitemap.xml');
    expect(response.status()).toBe(200);
    expect(await response.text()).toMatchSnapshot('sitemap.xml');
  });
});

/* Targeted checks (issue #31, decision 3b), on desktop and the phone: the section and its pictures, scripts and storage (slice 4 of
   #33); the links to it (nav, hero), the JSON-LD offers and the privacy notice's count (slice 6). */

/** Every key in a parsed JSON value, at any depth */
function keys(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(keys);
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([key, inner]) => [key, ...keys(inner)]);
  return [];
}

test.describe('targeted checks', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const path of ['/bg', '/en']) {
    test(`${path}: no section, and no box, shadow, lip, pop or shape picture is asked for`, async ({ page }) => {
      const asked: string[] = [];
      page.on('request', (request) => asked.push(new URL(request.url()).pathname));
      await page.goto(path);
      await settled(page, path);
      await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
      await expect(page.locator('footer')).toBeInViewport();
      await expect(page.locator('#box, #box-live, #box-title')).toHaveCount(0);
      const pictures = new Set<string>([
        ...boxSizes.flatMap((size) => boxFiles(size)),
        ...flavourIds.flatMap((id) => popSrc[id]),
      ]);
      expect(asked.filter((url) => pictures.has(url) || url.startsWith('/img/box-') || url.startsWith('/img/shape-'))).toEqual([]);
    });

    test(`${path}: no script or stylesheet the page loads carries the builder`, async ({ page, request }) => {
      await page.goto(path);
      await settled(page, path);
      const files = await page
        .locator('script[src], link[rel="stylesheet"]')
        .evaluateAll((els) => els.map((el) => (el as HTMLScriptElement).src || (el as HTMLLinkElement).href));
      expect(files.length).toBeGreaterThan(1);
      for (const src of files) {
        const body = await (await request.get(src)).text();
        expect(body.includes('box__strip') || body.includes('viber://'), src).toBe(false);
      }
    });
  }

  test('storage after loading, scrolling to the end and opening a bubble: only pops-talked, and in session storage only pops-craft-opened', async ({
    page,
  }, info) => {
    await page.goto('/en');
    await settled(page, '/en');
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    const pop = page.locator('.pops > li').nth(1);
    await pop.scrollIntoViewIfNeeded();
    if (info.project.use.hasTouch) await pop.tap();
    else await pop.click();
    await expect(page.locator('#say-blueberry')).toBeVisible();
    const stored = await page.evaluate(() => ({ local: Object.keys(localStorage), session: Object.keys(sessionStorage) }));
    expect(stored.local.filter((key) => key !== 'pops-talked')).toEqual([]);
    expect(stored.session.filter((key) => key !== 'pops-craft-opened')).toEqual([]); // the pop scrolled open, if the scroll played it
  });

  test('a saved box left from before is deleted (#29 item 15)', async ({ page }) => {
    await page.addInitScript((key) => {
      if (!sessionStorage.getItem('planted')) {
        sessionStorage.setItem('planted', '1');
        localStorage.setItem(key, JSON.stringify({ v: 1, size: 6, slots: ['lemon', null, null, null, null, null], order: [0], step: 2, changed: Date.now() }));
      }
    }, SAVED_BOX_KEY);
    await page.goto('/bg');
    await settled(page, '/bg');
    await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), SAVED_BOX_KEY)).toBeNull();
  });

  for (const locale of ['bg', 'en'] as const) {
    test(`/${locale}: nothing links to the Create your box section; "Order a box" still goes to How to order`, async ({ page }) => {
      await page.goto(`/${locale}`);
      await expect(page.locator('a[href*="#box"], [aria-controls="box"]')).toHaveCount(0);
      // the nav's link is in the page on the phone too, only not shown (the hero's one button goes to the flavours)
      await expect(page.locator('.nav__actions a[href="#how"]')).toHaveCount(1);
      await expect(page.locator('.hero a.btn')).toHaveAttribute('href', '#flavours');
    });

    test(`/${locale}/privacy: the nav's "Order a box" goes to How to order`, async ({ page }) => {
      await page.goto(`/${locale}/privacy`);
      await expect(page.locator('a[href*="#box"]')).toHaveCount(0);
      await expect(page.locator(`.nav__actions a[href="/${locale}#how"]`)).toHaveCount(1);
    });

    test(`/${locale}: no offers anywhere in the JSON-LD`, async ({ page }) => {
      await page.goto(`/${locale}`);
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      expect(blocks.length).toBeGreaterThan(0);
      for (const block of blocks) expect(keys(JSON.parse(block))).not.toContain('offers');
    });
  }

  test('the privacy notice says "Four things may be saved", with no saved box and no messages paragraph', async ({ page }) => {
    await page.goto('/en/privacy');
    await expect(page.locator('main')).toContainText('Four things may be saved in your browser');
    await expect(page.locator('main')).toContainText('You can delete all four');
    await expect(page.locator('main')).not.toContainText('pops-box');
    await expect(page.locator('main')).not.toContainText('Viber');
    await page.goto('/bg/privacy');
    await expect(page.locator('main')).toContainText('само четири неща');
    await expect(page.locator('main')).toContainText(/и\s+четирите/);
    await expect(page.locator('main')).not.toContainText('pops-box');
    await expect(page.locator('main')).not.toContainText('Viber');
  });
});
