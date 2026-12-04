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
    // the sample has every flavour's ingredients, so the allergens page promises them too
    const head = path === '/allergens' ? factPageWords[locale].allergens.full : w;
    test(`${url}: its title, description, canonical and languages`, async ({ page }) => {
      const response = await page.goto(url);
      expect(response?.status()).toBe(200);
      await expect(page.locator('html')).toHaveAttribute('lang', htmlLang[locale]);
      await expect(page).toHaveTitle(head.meta.title);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(w.title);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', head.meta.description);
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

  test('the allergens: first how to ask, then the table, then every flavour, a shape’s extra named with the shape', async ({ page }) => {
    await page.goto('/en/allergens');
    await expect(page.locator('.legal section h2')).toHaveText(['Allergies', 'At a glance', 'Raspberry', 'Blueberry', 'Salted caramel', 'Strawberry & cream', 'Vanilla bean', 'Lemon', 'Storage', 'Made by']);
    await expect(page.locator('.legal section').first()).toContainText('Have an allergy? Ask us');
    // the sample's cakesicles add almonds; the cake pops don't have them
    const raspberry = page.locator('.legal section').nth(2);
    const contains = raspberry.locator('dl > div', { has: page.getByText('Allergens', { exact: true }) }).locator('.legal__line');
    await expect(contains).toHaveText(['Cake pop and disc: gluten (wheat), eggs, milk', 'Cakesicle: gluten (wheat), eggs, soya, milk, nuts (almonds)']);
    await page.goto('/bg');
    await expect(page.locator('.flavours__more a')).toHaveAttribute('href', '/bg/allergens');
  });

  test('the allergens table: a header per allergen present, a row per flavour, a shape’s extra and traces said', async ({ page }) => {
    await page.goto('/en/allergens');
    const table = page.getByRole('region', { name: 'Allergens by flavour' }).getByRole('table', { name: 'Allergens by flavour' });
    await expect(table.locator('thead th')).toHaveText(['Flavour', 'Gluten', 'Eggs', 'Peanuts', 'Soya', 'Milk', 'Nuts']);
    await expect(table.locator('thead th').first()).toHaveAttribute('scope', 'col');
    await expect(table.locator('tbody th[scope="row"]')).toHaveCount(6);
    await expect(table.locator('tbody tr').first().locator('td')).toHaveText(['Yes', 'Yes', 'Traces', 'Cakesicle', 'Yes', 'Cakesicle, traces']);
  });

  test('every allergen name in the lists is bold, in <strong>, and nothing else is', async ({ page }) => {
    for (const locale of locales) {
      await page.goto(`/${locale}/allergens`);
      const lists = page.locator('.legal section dl > div').filter({ has: page.locator('dt', { hasText: factPageWords[locale].allergens.contains }) });
      await expect(lists.first()).toBeVisible();
      for (const dd of await lists.locator('dd').all()) {
        const none = factPageWords[locale].none;
        const { parts, strong, bold } = await dd.evaluate((el, none) => {
          // a line per group of shapes ("Cakesicle: …"), or the list alone; each comma-separated name must be a whole <strong>
          const lines = el.querySelectorAll('.legal__line').length ? [...el.querySelectorAll('.legal__line')].map((line) => line.textContent!.replace(/^[^:]*:\s*/, '')) : [el.textContent!];
          const names = el.querySelectorAll('strong');
          return {
            parts: lines.flatMap((line) => line.split(/,\s*/)).map((part) => part.trim()).filter((part) => part !== none),
            strong: [...names].map((name) => name.textContent),
            bold: [...names].every((name) => Number(getComputedStyle(name).fontWeight) >= 700),
          };
        }, none);
        expect(strong, locale).toEqual(parts);
        expect(bold).toBe(true);
      }
    }
  });

  test('the allergens table scrolls inside its own box on a phone; the page doesn’t', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const locale of locales) {
      await page.goto(`/${locale}/allergens`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      const box = page.locator('.legal__table');
      await expect(box).toHaveAttribute('tabindex', '0');
      expect((await box.boundingBox())!.width).toBeLessThanOrEqual(390);
    }
  });

  test('the terms name the seller, link the ordering information, the privacy notice and the consumer authority', async ({ page }) => {
    await page.goto('/en/terms');
    const main = page.locator('main');
    await expect(main).toContainText('Sample: Sample Ltd');
    await expect(main.locator('a[href="/en/ordering"]').first()).toBeVisible();
    await expect(main.locator('a[href="/en/privacy"]')).toBeVisible();
    await expect(main.locator('a[href="https://kzp.bg/"]')).toBeVisible();
    await expect(main).toContainText('Art. 57, point 4');
    await expect(main.locator('h2', { hasText: 'Right of withdrawal' })).toBeVisible();
    await expect(main).toContainText('Cancelling an order');
    await expect(main).toContainText('legal guarantee of conformity');
    // checked: no draft note, and the check's date
    await expect(main.locator('.legal__draft')).toHaveCount(0);
    await expect(main.locator('.legal__updated time')).toHaveAttribute('datetime', '2026-12-01');
    await page.goto('/bg/terms');
    await expect(page.locator('main h2', { hasText: 'Право на отказ' })).toBeVisible();
    await expect(page.locator('main')).toContainText('Анулиране на поръчката');
    await expect(page.locator('main')).toContainText('Аванс');
    await expect(page.locator('main')).not.toContainText('апаро');
  });

  test('the privacy notice names the controller as the footer names the company, and how long messages are kept', async ({ page }) => {
    await page.goto('/en/privacy');
    const who = page.locator('.legal section').first();
    await expect(who.locator('p').nth(1)).toHaveText('The controller of your personal data is Sample: Sample Ltd, EIK 999999995, Sample: Sample Street 1.');
    await expect(page.locator('.legal section', { hasText: 'Orders and messages' })).toContainText('For us, that is Sample: 99 months.');
    await page.goto('/bg/privacy');
    await expect(page.locator('.legal section').first().locator('p').nth(1)).toHaveText('Администратор на личните ти данни е Примерно: Примерна ООД, ЕИК 999999995, Примерно: ул. „Примерна“ 1.');
  });

  test('printed: dark words on white, no header, footer or logo, the allergens bold and black', async ({ page }) => {
    await page.emulateMedia({ media: 'print' });
    for (const url of ['/en/allergens', '/bg/allergens', '/en/privacy', '/bg/privacy', '/en/terms', '/bg/terms']) {
      await page.goto(url);
      await expect(page.locator('header#top'), url).toBeHidden();
      await expect(page.locator('.footer'), url).toBeHidden();
      const looks = await page.evaluate(() => {
        const css = (selector: string) => {
          const el = document.querySelector(selector);
          return el && getComputedStyle(el);
        };
        return {
          body: css('body')!.backgroundColor,
          h1: css('.legal h1')!.color,
          card: css('.legal dl div')?.backgroundColor ?? 'rgba(0, 0, 0, 0)',
          strong: css('.legal dd strong') && { color: css('.legal dd strong')!.color, weight: css('.legal dd strong')!.fontWeight },
        };
      });
      expect(looks.body, url).toBe('rgb(255, 255, 255)');
      expect(looks.h1, url).toBe('rgb(0, 0, 0)');
      expect(looks.card, url).toBe('rgba(0, 0, 0, 0)');
      if (url.endsWith('allergens')) expect(looks.strong, url).toEqual({ color: 'rgb(0, 0, 0)', weight: '700' });
    }
  });

  test('a review keeps its own language', async ({ page }) => {
    await page.goto('/bg/about');
    await expect(page.locator('.legal__quote blockquote')).toHaveAttribute('lang', 'en-GB');
  });

  test('the box’s last step links the allergens, the ordering information and the terms, above the send buttons', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    const info = section(page).locator('.box__info');
    await expect(info).toHaveText(/^Before you send:/);
    await expect(info.locator('a')).toHaveText([factPageWords.en.links['/allergens'], factPageWords.en.links['/ordering'], factPageWords.en.links['/terms']]);
    await expect(info.locator('a').nth(2)).toHaveAttribute('href', '/en/terms');
    // it comes before the buttons that send
    expect(await info.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('.box__lead')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  });
});
