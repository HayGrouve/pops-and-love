import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { flavourIds, getDictionary } from '../dictionaries';
import { startBox } from '../lib/box';
import { channelsPrivacyParagraph, didntOpenNote, priceNoteText, tallyParts } from '../lib/box-text';
import { htmlLang } from '../lib/i18n';
import { isSold, popPrice } from '../lib/prices';
import { boxLimitsText, leadDaysText, mixText } from '../lib/rules';
import { decimalPrice } from '../lib/seo';
import { callSectionLinks, channelChatUrl, CONTACT, CONTENT_UPDATED, ORDER_CHANNELS } from '../lib/site';
import { live, openBox, section, toDone } from './box-helpers';

/*
 * The page around Create your box: "Order a box",
 * How to order, the call section, the privacy notice, the meta descriptions and the JSON-LD. Expected copy is written out here by
 * hand, not read from the dictionaries, so a wrong string in a dictionary fails; only what an owner's answer changes (days, sizes,
 * prices, contacts) is filled in from lib/rules.ts.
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

const days = { en: plain(leadDaysText('en')), bg: plain(leadDaysText('bg')) };
const sizes = { en: plain(boxLimitsText('en')), bg: plain(boxLimitsText('bg')) };

const copy = {
  en: {
    how: [
      ['Fill your box', `Choose ${sizes.en} pops in any mix of ${mixText('en')}. You see the price as you go.`],
      ['Send it to us', `In one message, with your date. Order at least ${days.en} ahead.`],
      ['Collect or have it delivered', 'Fresh on the day, boxed and ready to give. Delivery is extra, priced when you order.'],
    ],
    closeTitle: 'Something bigger in mind?',
    closeBody: 'An event, macarons, a cake, or just a question? Call or message us and we’ll work it out together.',
    description:
      `Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Fill a box of ${sizes.en} and see the price as you go.`,
    privacyDescription:
      'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
    five: 'Five things may be saved in your browser',
    allFive: 'You can delete all five at any time',
    popsBox:
      'Your box while you put it together: its size and the flavour and shape of each pop in it. It’s kept in your browser’s local storage so it’s still there after a reload, a trip to Viber or closing the tab. It never leaves your device. It’s deleted 24 hours after your last change, or straight away when you tap “Start over”.',
  },
  bg: {
    how: [
      ['Напълни кутията', `Избери от ${sizes.bg} броя с каквито искаш ${mixText('bg').replace('\u00a0', ' ')}. Цената виждаш, докато избираш.`],
      ['Изпрати ни я', `С едно съобщение, заедно с датата. Поръчай поне ${days.bg} предварително.`],
      ['Вземи на място или с доставка', 'Приготвяме ги в самия ден – в кутия и готови за подарък. Доставката се доплаща.'],
    ],
    closeTitle: 'Нещо по-голямо?',
    closeBody: 'Събитие, макарони, торта или просто въпрос? Обади се или ни пиши и ще го измислим заедно.',
    description:
      `Кейк попс в 6 вкуса – оформени и глазирани на ръка, приготвени специално за твоя празник. Напълни кутия от ${sizes.bg} броя и виж цената, докато избираш.`,
    privacyDescription:
      'Как Pops and Love се грижи за данните ти: без проследяващи бисквитки, само една за езика, статистика без бисквитки и съобщения само за поръчката ти.',
    five: 'само пет неща',
    allFive: 'Можеш да изтриеш и петте',
    popsBox:
      'Кутията ти, докато я подреждаш – размерът ѝ и вкусът и формата на всичко в нея. Пази се в локалното хранилище на браузъра (localStorage), за да не изчезне при презареждане, след като отвориш Viber или затвориш раздела. Никога не напуска устройството ти. Изтрива се 24 часа след последната ти промяна или веднага щом натиснеш „Започни отначало“.',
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
      expect(await texts(page, '#how .steps h3')).toEqual(c.how.map(([title]) => title));
      expect(await texts(page, '#how .steps p')).toEqual(c.how.map(([, body]) => body));
    });

    test('the call section: its words, the phone button, then the order channels, email, Instagram, TikTok', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      expect(plain(await page.locator('#order-title').innerText())).toBe(c.closeTitle);
      expect(plain(await page.locator('#order > p').first().innerText())).toBe(c.closeBody);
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
      expect(await head(page, 'meta[name="description"]')).toBe(c.description);
      expect(await head(page, 'meta[property="og:description"]')).toBe(c.description);
      expect(await head(page, 'meta[name="twitter:description"]')).toBe(c.description);
      expect(await head(page, 'meta[property="og:image"]')).toMatch(new RegExp(`/${locale}/og-image\\.jpg$`));
      const graph = (await jsonLd(page))['@graph'];
      expect(graph.find((node: { '@type': string }) => node['@type'] === 'Bakery').description.replace('\u00a0', ' ')).toBe(c.description);
      expect(graph.find((node: { '@type': string }) => node['@type'] === 'WebPage').description.replace('\u00a0', ' ')).toBe(c.description);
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
      // what an owner's answer changes is left out of the snapshot: prices (above), contacts, the box sizes
      for (const item of items) delete item.offers;
      const bakery = data['@graph'][0];
      expect([bakery.email, bakery.telephone, bakery.sameAs]).toEqual([CONTACT.email, CONTACT.telephone, [CONTACT.instagram, CONTACT.tiktok]]);
      Object.assign(bakery, { email: 'EMAIL', telephone: 'PHONE', sameAs: [] });
      const fixed = JSON.parse(JSON.stringify(data).replaceAll('\u00a0', ' ').replaceAll(sizes[locale], 'SIZES'));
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
      const viber = page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
      await section(page).getByRole('button', { name: t.box.finish.send }).click();
      await viber;
      await expect(section(page).locator('.box__said')).toHaveText(t.box.finish.copiedSend);
      await page.clock.runFor(2500);
      await expect(section(page).locator('.box__said')).toHaveText(didntOpenNote(t, locale)!);
      await page.clock.runFor(500);
      await expect(live(page)).toHaveText(didntOpenNote(t, locale)!);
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
