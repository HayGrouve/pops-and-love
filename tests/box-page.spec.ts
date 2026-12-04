import { readFileSync } from 'node:fs';
import { expect, test, type Browser, type Page, type Route } from '@playwright/test';
import { flavourIds, getDictionary } from '../dictionaries';
import { startBox } from '../lib/box';
import { channelsPrivacyParagraph, didntOpenNote, notLoadedText, priceNoteText, tallyParts } from '../lib/box-text';
import { htmlLang } from '../lib/i18n';
import { isSold, popPrice } from '../lib/prices';
import { decimalPrice } from '../lib/seo';
import { callSectionLinks, channelChatUrl, CONTACT, CONTENT_UPDATED, ORDER_CHANNELS } from '../lib/site';
import { boxOf, copyingButton, heading, live, MIDDLE_BOX, onViber, openBox, savedBeforeLoad, section, slider, toDone, words } from './box-helpers';
import { stillFor } from './page-helpers';

/*
 * The page around Create your box: "Order a box",
 * How to order, the call section, the privacy notice, the meta descriptions and the JSON-LD. Words an owner's answer may change are
 * read from the dictionaries, and numbers from lib/rules.ts; the privacy notice's own are written out here by hand.
 *
 * Projects (playwright.config.ts): desktop Chromium runs everything; the phone runs all but the per-language strings and the sending
 * (@desktop), as in the section's own specs.
 */

const locales = ['en', 'bg'] as const;

/** The page's text with its no-break spaces and word joiners as plain text, so the copy reads as the tickets wrote it */
const plain = (text: string) => text.replace(/ /g, ' ').replace(/⁠/g, '').replace(/\s+/g, ' ').trim();

async function texts(page: Page, selector: string) {
  return (await page.locator(selector).allTextContents()).map(plain);
}

const copy = {
  en: {
    privacyDescription:
      'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
    five: 'Five things may be saved in your browser',
    allFive: 'You can delete all five at any time',
    popsBox:
      'Your box while you put it together: its size, the flavour and shape of each pop in it, and the date and the way to get it, if you pick them. It’s kept in your browser’s local storage so it’s still there after a reload, a trip to Viber or closing the tab. It never leaves your device. It’s deleted 24 hours after your last change, or straight away when you tap “Start over”.',
  },
  bg: {
    privacyDescription:
      'Как Pops and Love се грижи за данните ти: без проследяващи бисквитки, само една за езика, статистика без бисквитки и съобщения само за поръчката ти.',
    five: 'само пет неща',
    allFive: 'Можеш да изтриеш и петте',
    popsBox:
      'Кутията ти, докато я подреждаш – размерът ѝ, вкусът и формата на всичко в нея и датата и начинът да я получиш, ако ги избереш. Пази се в локалното хранилище на браузъра (localStorage), за да не изчезне при презареждане, след като отвориш Viber или затвориш раздела. Никога не напуска устройството ти. Изтрива се 24 часа след последната ти промяна или веднага щом натиснеш „Започни отначало“.',
  },
} as const;

/** Collects console errors, uncaught exceptions and CSP violations from the moment the page starts loading */
async function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') problems.push(`console: ${message.text()} (${message.location().url})`);
  });
  page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP violation: ${e.violatedDirective} blocked ${e.blockedURI || 'inline'}`);
    });
  });
  return problems;
}

async function head(page: Page, selector: string) {
  return plain((await page.locator(`head ${selector}`).getAttribute('content'))!);
}

async function jsonLd(page: Page) {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(blocks).toHaveLength(1);
  return JSON.parse(blocks[0]);
}

for (const locale of locales) {
  const c = copy[locale];
  const t = getDictionary(locale);

  test.describe(`/${locale}`, () => {
    test('the nav\'s "Order a box" goes to How to order, which Create your box follows; the hero\'s one button to the flavours', async ({
      page,
      isMobile,
    }) => {
      await page.goto(`/${locale}`);
      const nav = page.locator('.nav__actions a', { hasText: t.nav.cta });
      await expect(nav).toHaveAttribute('href', '#how');
      // the phone hides the nav's two links (the hero's button right below goes to the flavours, and the guide on from there)
      if (isMobile) await expect(nav).toBeHidden();
      else await expect(nav).toBeVisible();
      const hero = page.locator('.hero a');
      await expect(hero).toHaveCount(1);
      await expect(hero).toHaveText(t.hero.cta);
      await expect(hero).toHaveAttribute('href', '#flavours');
      await expect(hero).toBeVisible();
      // How to order is the nav's link and the footer's; nothing skips past it to the box (the guide reaches the box only from
      // How to order: at the top of the page it points to the flavours)
      await expect(page.locator('.footer a[href="#how"]')).toHaveCount(1);
      await expect(page.locator('a[href="#how"]')).toHaveCount(2);
      await expect(page.locator('a[href*="#box"]')).toHaveCount(0);
    });

    test('"Order a box" lands on How to order (the nav\'s, on desktop); the hero\'s button on the flavours', async ({ page, isMobile }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openBox(page, locale);
      await page.locator('.hero a.btn').click();
      await expect(page).toHaveURL(new RegExp(`/${locale}#flavours$`));
      await expect(page.locator('#flavours-title')).toBeInViewport();
      if (isMobile) return;
      await page.evaluate(() => scrollTo(0, 0));
      await page.locator('.nav__actions a', { hasText: t.nav.cta }).click();
      await expect(page.locator('#how-title')).toBeInViewport();
    });

    test('the price note shows; prices only inside the section', async ({
      page,
    }) => {
      await openBox(page, locale);
      await expect(section(page).locator('.box__pricenote')).toHaveText(priceNoteText(t));
      // the empty box's cake pop range
      await expect(section(page)).toContainText(tallyParts(startBox, t, locale).price);
      // everywhere else on the page, hidden text included: no money
      const outside = await page.evaluate(() => {
        const body = document.body.cloneNode(true) as HTMLElement;
        body.querySelector('#box')?.remove();
        body.querySelectorAll('script, style').forEach((el) => el.remove());
        return body.textContent ?? '';
      });
      expect(outside).not.toMatch(/€|EUR|\d[.,]\d\d\b|лв/);
    });

    // #30: the section rises like How to order, the heading, then the slider and the box together, then the flavours, on the 70 ms
    // stagger: hidden only while it is just below the fold and about to scroll in (components/box/hooks.ts useRise), then risen
    test('the section reveals with the site\'s data-rise: the heading, the slider and the box, then the flavours', { tag: '@desktop' }, async ({
      page,
    }) => {
      await page.goto(`/${locale}`);
      await expect(section(page).locator('#box-title[data-rise]')).toHaveCount(1);
      const blocks = section(page).locator('.box__fill > [data-rise]');
      await expect(blocks).toHaveCount(3);
      for (const [i, n] of [0, 0, 1].entries()) await expect(blocks.nth(i)).toHaveAttribute('style', new RegExp(`--i:\\s*${n}`));
      await page.evaluate(() => scrollBy({ top: document.getElementById('box')!.getBoundingClientRect().top - innerHeight - 80, behavior: 'instant' }));
      await expect(section(page).locator('[data-rise].wait')).toHaveCount(4);
      await section(page).scrollIntoViewIfNeeded();
      await expect(section(page).locator('[data-rise].in')).toHaveCount(4);
    });

    test('How to order\'s three steps', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      expect(await texts(page, '#how .steps h3')).toEqual(t.how.steps.map(({ title }) => plain(title)));
      expect(await texts(page, '#how .steps p')).toEqual(t.how.steps.map(({ body }) => plain(body)));
    });

    test('the call section: its words, the phone button, then the order channels, email, Instagram, TikTok', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      expect(plain(await page.locator('#order-title').innerText())).toBe(plain(t.close.title.join(' ')));
      expect(plain(await page.locator('#order > p').first().innerText())).toBe(plain(t.close.body));
      await expect(page.locator('#order .close__cta a')).toHaveAttribute('href', `tel:${CONTACT.telephone}`);
      const links = page.locator('#order .close__links a');
      expect(await links.evaluateAll((as) => as.map((a) => a.getAttribute('href')))).toEqual([
        ...ORDER_CHANNELS.map(({ id }) => channelChatUrl(id)),
        `mailto:${CONTACT.email}`,
        CONTACT.instagram,
        CONTACT.tiktok,
      ]);
      expect((await links.allInnerTexts()).map(plain)).toEqual([
        ...ORDER_CHANNELS.map(({ name }) => name),
        CONTACT.email,
        `Instagram ${CONTACT.instagramHandle}`,
        `TikTok ${CONTACT.tiktokHandle}`,
      ]);
      // every link carries its small line icon, decoration only; the order channels' own drawings (components/Icon.tsx), told
      // apart by their bubbles: Viber's squarish one with the tail straight down, WhatsApp's round one
      await expect(links.locator('svg.icon[aria-hidden="true"]')).toHaveCount(callSectionLinks().length);
      const icons = {
        viber: { bubble: 'M7 17.9V20l3-2H16a5 5 0 0 0 5-5V8a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v5a5 5 0 0 0 4 4.9z', paths: 3 },
        whatsapp: { bubble: 'M5.04 16.38L3.5 20.5l4.91-1.3A8.5 8.5 0 1 0 5.04 16.38z', paths: 2 },
      };
      for (const [i, { id }] of ORDER_CHANNELS.entries()) {
        const paths = links.nth(i).locator('svg.icon path');
        expect(await paths.first().getAttribute('d')).toBe(icons[id].bubble);
        await expect(paths).toHaveCount(icons[id].paths);
      }
    });

    test('meta: the description everywhere it goes, the title and the preview image', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      await expect(page).toHaveTitle(t.meta.title);
      expect(await head(page, 'meta[name="description"]')).toBe(plain(t.meta.description));
      expect(await head(page, 'meta[property="og:description"]')).toBe(plain(t.meta.description));
      expect(await head(page, 'meta[name="twitter:description"]')).toBe(plain(t.meta.description));
      expect(await head(page, 'meta[property="og:image"]')).toMatch(new RegExp(`/${locale}/og-image\\.jpg$`));
      const graph = (await jsonLd(page))['@graph'];
      expect(graph.find((node: { '@type': string }) => node['@type'] === 'Bakery').description).toBe(t.meta.description);
      expect(graph.find((node: { '@type': string }) => node['@type'] === 'WebPage').description).toBe(t.meta.description);
    });

    test('JSON-LD: one plain Offer per flavour MenuItem, and all of it as in the snapshot', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      const data = await jsonLd(page);
      const text = JSON.stringify(data);
      for (const word of ['AggregateOffer', 'priceRange', 'Product', 'priceSpecification', 'valueAddedTaxIncluded']) {
        expect(text).not.toContain(word);
      }
      const items = data['@graph'][0].hasMenu.hasMenuSection.hasMenuItem;
      expect(items).toHaveLength(6);
      items.forEach((item: { '@id': string; offers: unknown }, i: number) => {
        const id = flavourIds[i];
        expect(item['@id']).toMatch(new RegExp(`/${locale}#flavour-${id}$`));
        expect(item.offers).toEqual(
          isSold(id, 'cakepop')
            ? { '@type': 'Offer', price: decimalPrice(popPrice(id, 'cakepop').cents), priceCurrency: 'EUR' }
            : undefined,
        );
      });
      // what an owner's answer changes is left out of the snapshot: prices (above), contacts
      for (const item of items) delete item.offers;
      const bakery = data['@graph'][0];
      expect([bakery.email, bakery.telephone, bakery.sameAs]).toEqual([CONTACT.email, CONTACT.telephone, [CONTACT.instagram, CONTACT.tiktok]]);
      Object.assign(bakery, { email: 'EMAIL', telephone: 'PHONE', sameAs: [] });
      // and the words, which are the dictionary's
      const { hasMenuSection: menu } = bakery.hasMenu;
      const page_ = data['@graph'][2];
      expect([bakery.description, page_.description, page_.name]).toEqual([t.meta.description, t.meta.description, t.meta.title]);
      expect([menu.name, menu.description].map(plain)).toEqual([t.flavours.title, t.flavours.intro].map(plain));
      items.forEach((item: { name: string; description: string }, i: number) => {
        const { name, note } = t.flavours.items[flavourIds[i]];
        expect([item.name, item.description]).toEqual([name, note].map(plain));
      });
      for (const part of [bakery, page_, menu, ...items]) delete part.description;
      for (const part of [page_, menu, ...items]) delete part.name;
      const fixed = JSON.parse(JSON.stringify(data));
      // the snapshot holds http://localhost:3000 as the site's address: build with no NEXT_PUBLIC_SITE_URL
      expect(fixed).toEqual(JSON.parse(readFileSync(`${__dirname}/box-page.spec.ts-snapshots/${locale}-jsonld.json`, 'utf8')));
    });

    test('no console errors and no CSP violations', async ({ page }) => {
      const problems = await watch(page);
      await page.goto(`/${locale}`);
      await expect(page.locator('.pops.live')).toHaveCount(1);
      await page.locator('#order').scrollIntoViewIfNeeded();
      await page.goto(`/${locale}/privacy`);
      await expect(page.locator('main h1')).toBeVisible();
      expect(problems).toEqual([]);
    });

    test('no console errors and no CSP violations with the builder driven to "Your box" and Send pressed', { tag: '@desktop' }, async ({
      page,
      context,
    }) => {
      const problems = await watch(page);
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.clock.install();
      await openBox(page, locale);
      await toDone(page, locale);
      // Send copies the summary and opens viber:, which Chromium answers with a failed request and no app; the page stays
      const viber = onViber && page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
      await copyingButton(page, locale).click();
      await viber;
      await expect(section(page).locator('.box__said')).toHaveText(onViber ? t.box.finish.copiedSend : t.box.finish.copied);
      await page.clock.runFor(2500);
      const last = didntOpenNote(t, locale) ?? t.box.finish.copied;
      await expect(section(page).locator('.box__said')).toHaveText(last);
      await page.clock.runFor(500);
      await expect(live(page)).toHaveText(last);
      await page.goto(`/${locale}/privacy`);
      await expect(page.locator('main h1')).toBeVisible();
      expect(problems).toEqual([]);
    });
  });

  test.describe(`/${locale}/privacy`, () => {
    test('the saved box, "five things", and the messages-and-calls paragraph after the email one', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}/privacy`);
      const main = page.locator('main');
      const body = plain(await main.innerText());
      expect(body).toContain(c.five);
      expect(body).toContain(c.allFive);
      // the items in order: the saved box after pops-talked
      expect(await texts(page, 'main dl dt')).toEqual([
        'NEXT_LOCALE',
        'pops-talked',
        'pops-box',
        'pops-craft-opened',
        locale === 'en' ? 'Offline copies' : 'Офлайн копия',
      ]);
      await expect(page.locator('main dl dt').nth(2).locator('code')).toHaveText('pops-box');
      expect(plain(await page.locator('main dl dd').nth(2).innerText())).toBe(c.popsBox);
      // "Orders and messages": the email paragraph, then the new one
      const ordersTitle = locale === 'en' ? 'Orders and messages' : 'Поръчки и съобщения';
      const orders = page.locator('main section').filter({ has: page.locator('h2', { hasText: ordersTitle }) });
      const paragraphs = (await orders.locator('p').allTextContents()).map(plain);
      expect(paragraphs).toHaveLength(4);
      expect(paragraphs[0]).toMatch(locale === 'en' ? /^When you email us/ : /^Когато ни пишеш по имейл/);
      expect(paragraphs[1]).toBe(plain(channelsPrivacyParagraph(t, locale)));
    });

    test('"Last updated" follows CONTENT_UPDATED.privacy; the nav\'s "Order a box" goes to How to order', async ({ page }) => {
      await page.goto(`/${locale}/privacy`);
      const updated = new Intl.DateTimeFormat(htmlLang[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
        new Date(`${CONTENT_UPDATED.privacy}T00:00:00Z`),
      );
      await expect(page.locator('.legal__updated time')).toHaveAttribute('datetime', CONTENT_UPDATED.privacy);
      await expect(page.locator('.legal__updated time')).toHaveText(updated);
      await expect(page.locator('.nav__actions a', { hasText: t.nav.cta })).toHaveAttribute('href', `/${locale}#how`);
    });

    test('meta: the description and the title', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}/privacy`);
      await expect(page).toHaveTitle(t.privacy.meta.title);
      expect(await head(page, 'meta[name="description"]')).toBe(c.privacyDescription);
      expect(await head(page, 'meta[property="og:description"]')).toBe(c.privacyDescription);
      expect(await head(page, 'meta[name="twitter:description"]')).toBe(c.privacyDescription);
    });
  });
}

const steps = (page: Page) => section(page).locator('.box__steps');
/** With the idle moment's timer (3 s after loading) never running: only what must not wait fetches the builder. Not the page's
    clock stopped, which also hides that a navigation was a reload */
const open = async (page: Page, path: string) => {
  await page.addInitScript(() => {
    const real = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) =>
      ms === 3000 ? 0 : real(run, ms, ...rest)) as typeof window.setTimeout;
  });
  await page.goto(path, { waitUntil: 'networkidle' });
};

/** A key, the visitor's first sign, pressed again until the builder is in: a first press may come before the page has hydrated */
const pressUntilBuilt = (page: Page) =>
  expect(async () => {
    await page.keyboard.press('Shift');
    await expect(steps(page)).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 15_000 });

test.describe('the builder is fetched after the first screen', { tag: '@chromium' }, () => {
  test('a fresh visit waits for the visitor, then swaps it in without moving the page', async ({ page }) => {
    await open(page, '/en');
    await expect(steps(page)).toHaveCount(0);
    await expect(section(page).locator('.box__sizesline')).toHaveText(words('en').box.sizesLine);
    await pressUntilBuilt(page);
    expect(await page.evaluate(() => scrollY)).toBe(0);
  });

  test('untouched, it still comes in an idle moment', async ({ page }) => {
    await page.goto('/en');
    await expect(steps(page)).toBeVisible({ timeout: 15_000 });
  });

  test('a #section in the address does not wait, and lands on it', async ({ page }) => {
    await open(page, '/bg#box');
    await expect(steps(page)).toBeVisible();
    await expect(section(page)).toBeInViewport();
  });

  test('a saved box does not wait', async ({ page }) => {
    await savedBeforeLoad(page, boxOf(MIDDLE_BOX, 'lemon'));
    await open(page, '/en');
    await expect(steps(page)).toBeVisible();
  });

  test('a reload does not wait', async ({ page }) => {
    await open(page, '/en');
    await expect(steps(page)).toHaveCount(0);
    await page.reload();
    await expect(steps(page)).toBeVisible();
  });

  /** The builder's own files, which a fresh page fetches only once asked */
  const builderFiles = async (browser: Browser) => {
    const page = await browser.newPage({ serviceWorkers: 'block' });
    await open(page, '/en');
    const files: string[] = [];
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith('/_next/static/')) files.push(pathname);
    });
    await pressUntilBuilt(page);
    await page.close();
    expect(files.some((file) => file.endsWith('.js'))).toBe(true);
    return (url: URL) => files.includes(url.pathname);
  };

  test.describe('its files held back or missing', () => {
    test.use({ serviceWorkers: 'block' });

    test('focus on the heading is on the new heading after the swap, and the page stays where it is', async ({ page, browser }) => {
      const isBuilder = await builderFiles(browser);
      let holding = true;
      const held: Route[] = [];
      await page.route(isBuilder, (route) => (holding ? void held.push(route) : route.continue()));
      await open(page, '/en');
      await page.evaluate(() => (location.hash = '#box'));
      await expect.poll(() => held.length).toBeGreaterThan(0);
      await expect(section(page)).toBeInViewport();
      await heading(page).evaluate((el) => el.focus({ preventScroll: true }));
      await expect(heading(page)).toBeFocused();
      await stillFor(page, 10);
      const before = await page.evaluate(() => scrollY);
      holding = false;
      for (const route of held) await route.continue();
      await expect(steps(page)).toBeVisible();
      await expect(heading(page)).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(before);
    });

    for (const locale of ['bg', 'en'] as const) {
      test(`${locale}: out of reach, it is asked for less and less often, then the section says so, as tall as before`, async ({ page, browser }) => {
        const isBuilder = await builderFiles(browser);
        const asked: number[] = [];
        await page.route(isBuilder, (route) => {
          asked.push(Date.now());
          return route.abort();
        });
        await page.goto(`/${locale}#box`);
        const tall = await section(page).evaluate((el) => el.getBoundingClientRect().height);
        const line = section(page).locator('.box__notloaded');
        await expect(line).toBeHidden();
        for (let i = 0; i < 20; i++) {
          await page.evaluate((y) => scrollTo(0, y), 100 * i);
          await page.waitForTimeout(100);
        }
        await expect(line).toBeVisible({ timeout: 15_000 });
        await expect(line).toContainText(CONTACT.telephoneLocal);
        await expect(line.getByRole('link')).toHaveAttribute('href', `tel:${CONTACT.telephone}`);
        await expect(live(page)).toHaveText(notLoadedText(words(locale)));
        expect(await section(page).evaluate((el) => el.getBoundingClientRect().height)).toBe(tall);
        // three tries in three seconds or more, each a few requests (its files, and the loader's own second go)
        expect(asked.at(-1)! - asked[0]).toBeGreaterThanOrEqual(2500);
        expect(asked.length).toBeLessThan(20);
        await page.unroute(isBuilder);
        await page.evaluate(() => dispatchEvent(new Event('online')));
        await expect(steps(page)).toBeVisible();
        await expect(live(page)).toHaveText('');
      });
    }
  });

  test('two short visits, unscrolled, and it works without a network', { tag: '@desktop' }, async ({ page, context }) => {
    await open(page, '/en');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await open(page, '/bg');
    await page.evaluate(() => navigator.serviceWorker.ready);
    await expect(steps(page)).toBeVisible();
    await page.waitForLoadState('networkidle');
    await context.setOffline(true);
    await page.goto('/bg#box');
    await expect(steps(page)).toBeVisible();
    await expect(slider(page)).toBeVisible();
  });
});

test.describe('until the builder comes', { tag: ['@engines', '@desktop'] }, () => {
  test.use({ serviceWorkers: 'block' });

  // Where the step bar, the box size and the price note wrap, and either side: each engine wraps them at widths of its own
  for (const [locale, widths] of [
    ['bg', [320, 382, 390, 393, 402, 412, 430, 768, 900, 932, 1024, 1440]],
    ['en', [320, 390, 393, 402, 430, 768, 932, 1440]],
  ] as const) {
    test(`${locale}: the fallback is as tall as the builder`, async ({ page, browser }) => {
      await open(page, `/${locale}`);
      const built = await browser.newPage({ serviceWorkers: 'block' });
      await openBox(built, locale);
      await built.evaluate(() => document.getElementById('box')!.scrollIntoView({ behavior: 'instant' }));
      const tall = async (p: Page, width: number) => {
        await p.setViewportSize({ width, height: 800 });
        await p.evaluate(() => document.fonts.ready);
        return section(p).evaluate((el) => el.getBoundingClientRect().height);
      };
      for (const width of widths) {
        await expect
          .poll(async () => Math.abs((await tall(page, width)) - (await tall(built, width))), { message: `${width}px` })
          .toBeLessThanOrEqual(2);
      }
      await expect(steps(page)).toHaveCount(0);
      await built.close();
    });
  }
});
