import { expect, test, type Page } from '@playwright/test';
import { getDictionary } from '../dictionaries';
import { boxOf, heading, savedBeforeLoad, section } from './box-helpers';

/*
 * The way to the box: the links to #box, and where they land. Landing is an engine's business (scroll, focus), so those tests are
 * tagged @engines (playwright.config.ts).
 */

const locales = ['en', 'bg'] as const;
const nav = (page: Page) => page.locator('.nav__actions a[href$="#box"]');

/** The page's scripts run */
const hydrated = (page: Page) => expect(page.locator('.pops.live')).toHaveCount(1);

/** How far the section is from where a link lands it, and where its heading's top edge is, once the page has been still a second */
async function landed(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ off: number; heading: number; screen: number }>((resolve) => {
        let last = scrollY;
        let since = performance.now();
        const began = since;
        const tick = () => {
          const now = performance.now();
          if (scrollY !== last) since = now;
          last = scrollY;
          if (now - since < 1000 && now - began < 15_000) return void requestAnimationFrame(tick);
          const box = document.getElementById('box')!;
          resolve({
            off: Math.abs(box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop)),
            heading: document.getElementById('box-title')!.getBoundingClientRect().top,
            screen: innerHeight,
          });
        };
        requestAnimationFrame(tick);
      }),
  );
}

/** Landed within 2px, the heading in the top quarter of the screen (on a phone the step bar stands over it), and focused */
async function onTheBox(page: Page) {
  const at = await landed(page);
  expect(at.off).toBeLessThanOrEqual(2);
  expect(at.heading).toBeGreaterThanOrEqual(0);
  expect(at.heading).toBeLessThan(at.screen / 4);
  await expect(heading(page)).toBeFocused();
}

for (const locale of locales) {
  const t = getDictionary(locale);

  test.describe(`/${locale}: links to the box`, () => {
    test('the nav, the flavour guide, How to order and the footer each have one; the hero keeps its one button', async ({ page }) => {
      await page.goto(`/${locale}`);
      await expect(page.locator('a[href="#box"]')).toHaveCount(4);
      await expect(nav(page)).toHaveText(t.nav.cta);
      await expect(page.locator('.card__more a[href="#box"]')).toHaveText(t.flavours.toBox);
      await expect(page.locator('#how h3 a')).toHaveCount(1);
      await expect(page.locator('#how li:first-child h3 a[href="#box"]')).toHaveText(t.how.steps[0].title);
      await expect(page.locator('.footer a[href="#box"]')).toHaveText(t.nav.cta);
      await expect(page.locator('.footer a[href="#how"]')).toHaveText(t.nav.how);
      await expect(page.locator('.hero a')).toHaveCount(1);
      await expect(page.locator('.hero a[href="#flavours"]')).toHaveText(t.hero.cta);
    });

    test('the same place has the same icon in the nav and the footer, and no two places share one', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      const icon = (selector: string) => page.locator(`${selector} svg`).innerHTML();
      const box = await icon('.nav a[href="#box"]');
      const flavours = await icon('.nav a[href="#flavours"]');
      expect(await icon('.footer a[href="#box"]')).toBe(box);
      expect(await icon('.footer a[href="#flavours"]')).toBe(flavours);
      const all = await page.locator('.footer nav svg').evaluateAll((icons) => icons.map((el) => el.innerHTML));
      expect(new Set(all).size).toBe(all.length);
    });

    for (const path of ['/privacy', '/offline', '/xyz'])
      test(`${path}: the nav and the footer go to the home page's box`, { tag: '@desktop' }, async ({ page }) => {
        await page.goto(`/${locale}${path}`);
        await expect(nav(page)).toHaveAttribute('href', `/${locale}#box`);
        await expect(page.locator('.footer a[href$="#box"]')).toHaveAttribute('href', `/${locale}#box`);
        await expect(page.locator('.footer a[href$="#how"]')).toHaveAttribute('href', `/${locale}#how`);
      });

    for (const width of [320, 360, 390, 412])
      for (const path of ['', '/privacy', '/offline'])
        test(`${path || 'home'}, ${width}px wide: "Order a box" fits the nav, on one line, 44px tall`, { tag: '@phone' }, async ({ page }) => {
          await page.setViewportSize({ width, height: 740 });
          await page.goto(`/${locale}${path}`);
          await page.evaluate(() => document.fonts.ready);
          await expect(nav(page)).toBeVisible();
          await expect(page.locator('.nav a[href$="#flavours"]')).toBeHidden();
          const at = await page.evaluate(() => {
            const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            const link = document.querySelector('.nav__actions a[href$="#box"]')!;
            const words = document.createRange();
            words.selectNodeContents(link);
            const logo = document.querySelector<HTMLImageElement>('.nav__brand img')!;
            return {
              logo: rect('.nav__brand img').toJSON() as DOMRect,
              shape: logo.width / logo.height - logo.naturalWidth / logo.naturalHeight,
              link: link.getBoundingClientRect().toJSON() as DOMRect,
              words: words.getBoundingClientRect().toJSON() as DOMRect,
              lines: new Set([...words.getClientRects()].filter((r) => r.height < 24 && r.width > 20).map((r) => Math.round(r.top))).size,
              lang: rect('.lang__flag').toJSON() as DOMRect,
              page: document.documentElement.scrollWidth,
              still: getComputedStyle(document.querySelector('.nav')!).position,
            };
          });
          expect(at.link.height).toBeGreaterThanOrEqual(44);
          expect(at.lines).toBe(1);
          expect(at.words.left).toBeGreaterThanOrEqual(at.logo.right + 8);
          expect(at.link.left).toBeGreaterThanOrEqual(at.logo.right - 1); // its tap area too stays off the logo
          expect(at.words.right).toBeLessThanOrEqual(at.lang.left - 8);
          expect(Math.abs(at.shape)).toBeLessThan(0.05); // the logo isn't squeezed
          expect(at.page).toBeLessThanOrEqual(width);
          expect(at.still).toBe('static');
        });

    test('links on the page are tall enough for a finger', { tag: '@phone' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      for (const selector of ['.card__more a', '.footer a[href="#box"]']) {
        expect((await page.locator(selector).boundingBox())!.height, selector).toBeGreaterThanOrEqual(44);
      }
      // the step's title: its tap area reaches past its words
      const reach = await page.locator('#how h3 a').evaluate((a) => {
        a.scrollIntoView({ block: 'center', behavior: 'instant' });
        const box = a.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        return [box.top + box.height / 2 - 21.5, box.top + box.height / 2 + 21.5].every((y) => document.elementFromPoint(middle, y) === a);
      });
      expect(reach).toBe(true);
    });
  });
}

/* -- A flavour's bubble and the guide's link -- */

test('a bubble over the guide’s link fades it out, and gives it back; focus always shows it', { tag: '@phone' }, async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto('/bg');
  await hydrated(page);
  const more = page.locator('.card__more');
  const last = page.locator('.pops > li').last();
  await page.evaluate(() =>
    scrollTo({ top: document.querySelector('.pops > li:last-child')!.getBoundingClientRect().top + scrollY - 120, behavior: 'instant' }),
  );
  await last.locator('.pops__btn').evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('.say:popover-open')).toBeVisible();
  // the bubble reaches the link here, once it has grown
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('.say:popover-open')!.getBoundingClientRect().bottom -
          document.querySelector('.card__more .link')!.getBoundingClientRect().top,
      ),
    )
    .toBeGreaterThan(0);
  await expect(more).toHaveCSS('opacity', '0');
  await more.locator('a').evaluate((a: HTMLElement) => a.focus({ preventScroll: true }));
  await expect(more).toHaveCSS('opacity', '1');
  await more.locator('a').evaluate((a: HTMLElement) => a.blur());
  await page.keyboard.press('Escape');
  await expect(more).toHaveCSS('opacity', '1');
});

test('at 1024px the first pop’s greeting leaves the guide’s link alone', { tag: '@desktop' }, async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto('/bg');
  await hydrated(page);
  await page.locator('.pops').evaluate((pops) => scrollTo({ top: pops.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
  await page.locator('.pops__btn').first().evaluate((b: HTMLElement) => b.click());
  await expect(page.locator('.say:popover-open')).toBeVisible();
  await expect(page.locator('.card__more')).not.toHaveClass(/hush/);
});

/* -- Landing -- */

test.describe('landing on the box', { tag: '@engines' }, () => {
  for (const locale of locales)
    test(`/${locale}: from the nav on a first visit, past the pop that has not opened yet`, async ({ page }) => {
      await page.goto(`/${locale}`);
      await hydrated(page);
      await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
      await nav(page).click();
      await onTheBox(page);
      await expect(page).toHaveURL(new RegExp(`/${locale}#box$`));
    });

  for (const [from, selector] of [
    ['the flavour guide', '.card__more a'],
    ['How to order', '#how h3 a'],
    ['the footer', '.footer a[href="#box"]'],
  ])
    test(`from ${from}`, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      await page.locator(selector).click();
      await onTheBox(page);
    });

  test('from the privacy page', async ({ page }) => {
    await page.goto('/bg/privacy');
    await nav(page).click();
    await page.waitForURL(/\/bg#box$/);
    await hydrated(page);
    await onTheBox(page);
  });

  test('from the privacy page, the pop already opened this visit', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('pops-craft-opened', '1'));
    await page.goto('/en/privacy');
    await nav(page).click();
    await page.waitForURL(/\/en#box$/);
    await hydrated(page);
    await onTheBox(page);
  });

  for (const how of ['clicked', 'opened'] as const)
    test(`with a saved box being restored, ${how}`, async ({ page }) => {
      await savedBeforeLoad(page, boxOf(12, 'lemon', 'raspberry'));
      await page.goto(how === 'opened' ? '/en#box' : '/en');
      await hydrated(page);
      if (how === 'clicked') await nav(page).click();
      await onTheBox(page);
      await expect(section(page).locator('[data-note="restored"]')).toHaveCount(1);
    });

  test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    for (const how of ['clicked', 'opened'] as const)
      test(`${how}`, async ({ page }) => {
        await page.goto(how === 'opened' ? '/en#box' : '/en');
        await hydrated(page);
        if (how === 'clicked') await nav(page).click();
        await onTheBox(page);
      });
  });

  test('the craft pin let go in the middle of the glide', async ({ page }) => {
    // its pictures fail as the glide goes by, which takes the pin away and the page a stretch shorter
    await page.route('**/pop-09-craft-**', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.abort();
    });
    await page.goto('/en', { waitUntil: 'commit' });
    await hydrated(page);
    await nav(page).click();
    await onTheBox(page);
    await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  });

  for (const how of ['opened', 'reloaded'] as const)
    test(`clicked before the scripts ran, on a page ${how}`, async ({ page }) => {
      const hold = () =>
        page.route('**/_next/static/chunks/**', async (route) => {
          await new Promise((resolve) => setTimeout(resolve, 1200));
          await route.continue();
        });
      if (how === 'opened') {
        await hold();
        await page.goto('/en', { waitUntil: 'commit' });
      } else {
        await page.goto('/en');
        await hydrated(page);
        await hold();
        await page.reload({ waitUntil: 'commit' });
      }
      await nav(page).click();
      await hydrated(page);
      await onTheBox(page);
    });

  test('fonts arriving after the landing', async ({ page }) => {
    await page.route('**/*.woff2', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto('/en#box', { waitUntil: 'commit' });
    await hydrated(page);
    await page.evaluate(() => document.fonts.ready);
    await onTheBox(page);
  });

  test('a visitor who scrolls on is not pulled back', { tag: '@desktop' }, async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await nav(page).click();
    await page.waitForFunction(() => {
      const box = document.getElementById('box')!;
      return Math.abs(box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop)) < 1;
    });
    await page.mouse.move(400, 400);
    await page.mouse.wheel(0, -900);
    expect((await landed(page)).off).toBeGreaterThan(200);
  });

  test('a reload stays where it was left, away from the box, and takes no focus', async ({ page }) => {
    await page.goto('/en#box');
    await hydrated(page);
    await onTheBox(page);
    await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
    await landed(page);
    await page.reload();
    await hydrated(page);
    await landed(page);
    expect(Math.abs((await page.evaluate(() => scrollY)) - 300)).toBeLessThanOrEqual(2);
    await expect(heading(page)).not.toBeFocused();
  });

  for (const path of ['/en', '/en/privacy'])
    test(`without scripts, from ${path}: Tab goes on from the box`, async ({ browser, browserName, baseURL }) => {
      const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
      const page = await context.newPage();
      await page.goto(path);
      await nav(page).click();
      await page.waitForURL(/\/en#box$/);
      await expect(heading(page)).toBeInViewport();
      const off = await section(page).evaluate((el) => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop)));
      expect(off).toBeLessThanOrEqual(2);
      if (browserName !== 'webkit') {
        // Safari's Tab skips links unless it is set to stop at them
        await page.keyboard.press('Tab');
        await expect(page.locator('#order .close__cta a')).toBeFocused();
      }
      await context.close();
    });
});
