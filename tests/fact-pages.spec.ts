import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { factPageWords } from '../dictionaries/fact-pages';
import { livePages } from '../lib/fact-pages';
import { answersInUse } from '../lib/facts-use';
import { factPagePaths, htmlLang, locales, type Locale } from '../lib/i18n';
import { CONTACT } from '../lib/site';
import { add, atRest, cakesicle, disc, fillWith, MIDDLE_BOX, openBox, section, seeYourBox, setSize, toDone } from './box-helpers';

/*
 * The pages that show the owners' answers (lib/fact-pages.ts). Built with today's answers, only the pages those answers complete exist,
 * and nothing points to the others.
 * The @sample tests run on a build with the made-up answers instead (FACTS=sample, playwright.config.ts), where all three exist.
 */

const addresses = locales.flatMap((locale) => factPagePaths.map((path) => ({ locale, path, url: `/${locale}${path}` })));
/** The footer's links, on a build with the allergens known: today's and the sample one */
const footerWords = (locale: Locale) => ({ ...factPageWords[locale].links, '/ordering': factPageWords[locale].orderingAndAllergens });
const words = { '/ordering': 'ordering', '/terms': 'terms', '/about': 'about' } as const;

test.describe('with today’s answers', () => {
  // the pages today's answers make: each answer that completes one brings it in
  const today = livePages(answersInUse({}));
  const off = factPagePaths.filter((path) => !today.includes(path));

  test('a page whose answers aren’t in is a 404, at its own address and its unprefixed one; the others are there', async ({ request }) => {
    for (const { url, path } of addresses) {
      const status = today.includes(path) ? 200 : 404;
      expect((await request.get(url, { maxRedirects: 0 })).status(), url).toBe(status);
      if (status === 404) expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
  });

  test('nothing links to a missing page, no company line, only the pages there in the sitemap', async ({ page, request }) => {
    const offLinks = (p: Page) => p.locator(off.map((path) => `a[href$="${path}"]`).join(', ') || 'a.never');
    for (const url of ['/en', '/bg', '/en/privacy', '/bg/privacy']) {
      await page.goto(url);
      await expect(offLinks(page), url).toHaveCount(0);
      for (const path of today) await expect(page.locator(`.footer a[href$="${path}"]`), url).toHaveCount(1);
      await expect(page.locator('.footer__company')).toHaveCount(0);
    }
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const path of off) expect(sitemap).not.toContain(path);
    for (const path of today) expect(sitemap).toContain(path);
  });

  test('the box’s last step links only the pages there @chromium', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    const links = await section(page).locator('.box__info a').evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    for (const href of links) expect(today.map((path) => `/en${path}`)).toContain(href);
  });

  test('the allergens: a section of the ordering page, the same words for every pop, the names bold, how to ask', async ({ page }) => {
    const exact = {
      en: [
        'Every flavour, in every shape (cake\u00a0pop, disc and cakesicle), contains gluten (wheat), eggs, soya and milk. They may contain traces of nuts.',
        `If you have an allergy, ask us before you order: at ${CONTACT.email} or on ${CONTACT.telephoneDisplay}.`,
      ],
      bg: [
        'Всички вкусове във всяка форма (кейк\u00a0поп, близалка и\u00a0ескимо) съдържат глутен (пшеница), яйца, соя и\u00a0мляко. Може да съдържат следи от ядки.',
        `Ако имаш алергия, попитай ни, преди да поръчаш: на ${CONTACT.email} или на ${CONTACT.telephoneDisplay}.`,
      ],
    };
    for (const locale of locales) {
      await page.goto(`/${locale}/ordering`);
      const allergens = page.locator('section#allergens');
      await expect(allergens.locator('h2')).toHaveText(factPageWords[locale].ordering.allergens.title);
      // exactly, no-break space and all
      expect(await allergens.locator('p').allTextContents()).toEqual(exact[locale]);
      const names = locale === 'en' ? ['gluten (wheat)', 'eggs', 'soya', 'milk', 'nuts'] : ['глутен (пшеница)', 'яйца', 'соя', 'мляко', 'ядки'];
      await expect(allergens.locator('strong')).toHaveText(names);
      expect(await allergens.locator('strong').evaluateAll((all) => all.every((el) => Number(getComputedStyle(el).fontWeight) >= 700))).toBe(true);
      await expect(allergens.locator(`a[href="mailto:${CONTACT.email}"]`)).toBeVisible();
      await expect(allergens.locator(`a[href="tel:${CONTACT.telephone}"]`)).toBeVisible();
      // after changes and cancelling, before the storage, the last section
      const w = factPageWords[locale].ordering;
      await expect(page.locator('.legal section h2')).toHaveText([
        w.when.title,
        w.replies.title,
        w.pickup.title,
        w.delivery.title,
        w.payment.title,
        w.changes.title,
        w.allergens.title,
        w.storage.title,
      ]);
    }
  });

  test('the box’s last step links the allergens on the ordering page; the flavours don’t @chromium', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    const first = section(page).locator('.box__info a').first();
    await expect(first).toHaveText(factPageWords.en.goodToKnow.allergens);
    await expect(first).toHaveAttribute('href', '/en/ordering#allergens');
    await first.click();
    await expect(page).toHaveURL(/\/en\/ordering#allergens$/);
    await expect(page.locator('section#allergens h2')).toBeInViewport();
    await page.goto('/bg');
    await expect(page.locator('#flavours a[href$="#allergens"]')).toHaveCount(0);
  });

  test('the footer names the allergens in the ordering page’s link, on every page', async ({ page }) => {
    const exact = { en: 'Ordering and allergens', bg: 'Поръчки и\u00a0алергени' };
    for (const locale of locales)
      for (const path of ['', '/privacy', '/ordering']) {
        await page.goto(`/${locale}${path}`);
        expect(await page.locator('.footer nav a[href$="/ordering"]').textContent(), `/${locale}${path}`).toBe(exact[locale]);
      }
  });

  test('/allergens is gone: a 404 like any unknown page, linked from nowhere, not in the sitemap', async ({ page, request }) => {
    for (const url of ['/bg/allergens', '/en/allergens', '/allergens']) {
      const response = await request.get(url, { maxRedirects: 0 });
      expect(response.status(), url).toBe(404);
      // the same 404 as any unknown address (smoke-routing.spec.ts)
      expect(await response.text(), url).toMatch(/<meta name="robots" content="noindex, follow"\/>/);
    }
    for (const url of ['/en', '/bg', '/en/ordering', '/bg/ordering']) {
      await page.goto(url);
      await expect(page.locator('a[href$="/allergens"]'), url).toHaveCount(0);
    }
    expect(await (await request.get('/sitemap.xml')).text()).not.toContain('allergens');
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
      for (const each of factPagePaths) await expect(footer.locator(`a[href="/${locale}${each}"]`)).toHaveText(footerWords(locale)[each]);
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

  test('the footer with every link keeps inside the page, from phones to desktops', async ({ page }) => {
    for (const locale of locales) {
      await page.goto(`/${locale}`);
      await page.evaluate(() => document.fonts.ready);
      for (const width of [320, 390, 768, 800, 1000, 1024, 1280, 1440]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth), `${locale} ${width}`).toBeLessThanOrEqual(width);
      }
    }
  });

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

  test('the allergens on the ordering page: in the law’s order, contained not also a trace', async ({ page }) => {
    await page.goto('/en/ordering');
    await expect(page.locator('section#allergens p').first()).toHaveText(
      'Every flavour, in every shape (cake\u00a0pop, disc and cakesicle), contains gluten (wheat), eggs and milk. They may contain traces of nuts.',
    );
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
    for (const url of ['/en/ordering', '/bg/ordering', '/en/privacy', '/bg/privacy', '/en/terms', '/bg/terms']) {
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
          strong: css('.legal section strong') && { color: css('.legal section strong')!.color, weight: css('.legal section strong')!.fontWeight },
        };
      });
      expect(looks.body, url).toBe('rgb(255, 255, 255)');
      expect(looks.h1, url).toBe('rgb(0, 0, 0)');
      expect(looks.card, url).toBe('rgba(0, 0, 0, 0)');
      if (url.endsWith('ordering')) expect(looks.strong, url).toEqual({ color: 'rgb(0, 0, 0)', weight: '700' });
    }
  });

  test('a review keeps its own language, under the line on which reviews are shown', async ({ page }) => {
    await page.goto('/bg/about');
    await expect(page.locator('.legal__quote blockquote')).toHaveAttribute('lang', 'en-GB');
    await expect(page.locator('.legal section', { has: page.locator('.legal__quote') }).locator('p').first()).toHaveText(factPageWords.bg.about.reviewsNote);
  });

  test('the box’s last step links the allergens, the ordering information and the terms, by the send buttons', async ({ page }) => {
    await openBox(page, 'en');
    await toDone(page, 'en');
    const info = section(page).locator('.box__info');
    await expect(info).toHaveText(new RegExp(`^${factPageWords.en.goodToKnow.lead}`));
    await expect(info.locator('a')).toHaveText([factPageWords.en.goodToKnow.allergens, factPageWords.en.links['/ordering'], factPageWords.en.goodToKnow.terms]);
    await expect(info.locator('a').first()).toHaveAttribute('href', '/en/ordering#allergens');
    await expect(info.locator('a').nth(2)).toHaveAttribute('href', '/en/terms');
    // side by side it comes before the buttons that send; stacked, on a phone, after them and before the order, so Send stays on screen
    const stacked = await page.evaluate(() => document.querySelector('.box__send')!.getAttribute('data-first') === 'send');
    const after = await info.evaluate((el, stacked) => {
      const other = document.querySelector(stacked ? '.box__alt' : '.box__lead')!;
      return !!(el.compareDocumentPosition(other) & (stacked ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING));
    }, stacked);
    expect(after).toBe(true);
    if (stacked) expect(await info.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('.box__order')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  });

  for (const locale of locales) {
    for (const width of [390, 430]) {
      test(`${locale} ${width}px: the line by the send buttons keeps to one row @chromium @desktop`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openBox(page, locale);
        await toDone(page, locale);
        const info = section(page).locator('.box__info');
        await expect(info.locator('span')).toHaveText(factPageWords[locale].goodToKnow.lead);
        // one row: every part centred on the same line (the lead is shorter than the 44px links)
        const middles = await info.evaluate((el) => [...el.children].map((child) => {
          const { top, bottom } = child.getBoundingClientRect();
          return Math.round((top + bottom) / 2);
        }));
        expect(new Set(middles).size).toBe(1);
      });
    }
  }

  // the line costs a row: Send must still be on the first screen of "Your box" in the tightest case, in every engine
  test('bg 390×664, a disc and a cakesicle: with the line, the send button still on the first screen @engines @desktop', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 664 });
    await openBox(page, 'bg');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'bg', disc('cocoa'), cakesicle('oreo'));
    await fillWith(page, 'bg', 'funfetti');
    await seeYourBox(page, 'bg').click();
    await expect(section(page).locator('.box__info')).toBeVisible();
    const { top, bottom } = await atRest(section(page).locator('.box__lead .btn'));
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBeLessThanOrEqual(664);
  });
});
