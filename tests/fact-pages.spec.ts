import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { factPageWords } from '../dictionaries/fact-pages';
import { factPagePaths, htmlLang, locales } from '../lib/i18n';
import { openBox, section, toDone } from './box-helpers';

/*
 * The pages that show the owners' answers (lib/fact-pages.ts). Built with today's answers, none exists and nothing points to one.
 * The @sample tests run on a build with the made-up answers instead (FACTS=sample, playwright.config.ts), where all four exist.
 */

const addresses = locales.flatMap((locale) => factPagePaths.map((path) => ({ locale, path, url: `/${locale}${path}` })));
const factLinks = (page: Page) => page.locator(factPagePaths.map((path) => `a[href$="${path}"]`).join(', '));
const words = { '/allergens': 'allergens', '/ordering': 'ordering', '/terms': 'terms', '/about': 'about' } as const;

test.describe('with today’s answers', () => {
  test('every fact page is a 404, at its own address and its unprefixed one', async ({ request }) => {
    for (const { url, path } of addresses) {
      expect((await request.get(url, { maxRedirects: 0 })).status(), url).toBe(404);
      expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
  });

  test('nothing links to them, no company line, nothing in the sitemap', async ({ page, request }) => {
    for (const url of ['/en', '/bg', '/en/privacy', '/bg/privacy']) {
      await page.goto(url);
      await expect(factLinks(page), url).toHaveCount(0);
      await expect(page.locator('.footer__company, .flavours__more')).toHaveCount(0);
    }
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const path of factPagePaths) expect(sitemap).not.toContain(path);
  });

  test('the box’s last step links nothing more @chromium', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    await expect(section(page).locator('.box__info')).toHaveCount(0);
  });
});

test.describe('with every answer in @sample', () => {
  for (const { locale, path, url } of addresses) {
    const w = factPageWords[locale][words[path]];
    test(`${url}: its title, description, canonical and languages`, async ({ page }) => {
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', htmlLang[locale]);
      await expect(page).toHaveTitle(w.meta.title);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(w.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', w.meta.description);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/${locale}${path}$`));
      for (const other of locales)
        await expect(page.locator(`link[rel="alternate"][hreflang="${other}"]`)).toHaveAttribute('href', new RegExp(`/${other}${path}$`));
      await expect(page.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', new RegExp(`[^/]${path}$`));
      // the footer links every fact page, this one marked as current; the language link stays on this page
      const footer = page.locator('.footer nav');
      for (const each of factPagePaths) await expect(footer.locator(`a[href="/${locale}${each}"]`)).toHaveText(factPageWords[locale].links[each]);
      await expect(footer.locator('[aria-current="page"]')).toHaveAttribute('href', url);
      await expect(page.locator('a.lang')).toHaveAttribute('href', `/${locale === 'bg' ? 'en' : 'bg'}${path}`);
      await expect(page.locator('.footer__company')).toContainText('999999995');
    });

    test(`${url} has no axe violations`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(url);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze();
      expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
    });
  }

  test('the unprefixed addresses go to the visitor’s language', async ({ request }) => {
    for (const path of factPagePaths) {
      const response = await request.get(path, { headers: { 'Accept-Language': 'bg-BG,bg;q=0.9' }, maxRedirects: 0 });
      expect(response.status(), path).toBe(307);
      expect(response.headers().location).toMatch(new RegExp(`/bg${path}$`));
    }
  });

  test('the sitemap lists each in both languages, with the other as its alternate', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const { url, path } of addresses) {
      expect(sitemap).toContain(`${url}</loc>`);
      expect(sitemap).toMatch(new RegExp(`hreflang="x-default" href="[^"]*[^/]${path}"`));
    }
  });

  test('the allergens: every flavour, a shape’s extra named with the shape, linked from the flavours', async ({ page }) => {
    await page.goto('/en/allergens');
    await expect(page.locator('.legal section h2').first()).toHaveText('Raspberry');
    // the sample's cakesicles add almonds; the cake pops don't have them
    const raspberry = page.locator('.legal section').first();
    const contains = raspberry.locator('dl > div', { has: page.getByText('Allergens', { exact: true }) }).locator('.legal__line');
    await expect(contains).toHaveText(['Cake pop and disc: gluten (wheat), eggs, milk', 'Cakesicle: gluten (wheat), eggs, soya, milk, nuts (almonds)']);
    await page.goto('/bg');
    await expect(page.locator('.flavours__more a')).toHaveAttribute('href', '/bg/allergens');
  });

  test('the terms name the seller, link the ordering information, the privacy notice and the consumer authority', async ({ page }) => {
    await page.goto('/en/terms');
    const main = page.locator('main');
    await expect(main).toContainText('Sample: Sample Ltd');
    await expect(main.locator('a[href="/en/ordering"]').first()).toBeVisible();
    await expect(main.locator('a[href="/en/privacy"]')).toBeVisible();
    await expect(main.locator('a[href="https://kzp.bg/"]')).toBeVisible();
    await expect(main).toContainText('Art. 57');
  });

  test('a review keeps its own language', async ({ page }) => {
    await page.goto('/bg/about');
    await expect(page.locator('.legal__quote blockquote')).toHaveAttribute('lang', 'en-GB');
  });

  test('the box’s last step links the allergens, the ordering information and the terms', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    const links = section(page).locator('.box__info a');
    await expect(links).toHaveText([factPageWords.en.allergensLink, factPageWords.en.links['/ordering'], factPageWords.en.terms.title]);
    await expect(links.nth(2)).toHaveAttribute('href', '/en/terms');
  });
});
