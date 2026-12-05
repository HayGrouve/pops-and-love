import { expect, test, type Page } from '@playwright/test';
import { atRest, boxOf, heading, MIDDLE_BOX, openBox, savedBeforeLoad, section } from './box-helpers';
import { hydrated, stillFor } from './page-helpers';

/*
 * Reloads, Back and Forward, and a phone turned (components/effects/restore.ts, place.ts): the page comes back showing what it
 * showed, focus on the section the address names. Scroll and focus are an engine's business, so these run in every engine.
 */

const PHONE = { width: 390, height: 844 };
const TURNED = { width: 844, height: 390 };

/** How far the section is from where a link lands it */
const boxOff = (page: Page) =>
  section(page).evaluate((box) => Math.abs(box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop)));

/** Loaded, the fonts in, and the page still for half a second's worth of frames: whatever puts it back has had its say */
async function settled(page: Page) {
  await page.waitForLoadState('load');
  await page.evaluate(() => document.fonts.ready);
  await stillFor(page, 30);
}

/** Holds the page's scripts back, until the returned call */
async function holdScripts(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}

/** A saved box: the builder comes at once, and opens a flavour, which makes the box taller than the closed one it was left as */
async function savedBoxClosed(page: Page, locale: 'en' | 'bg') {
  await savedBeforeLoad(page, boxOf(MIDDLE_BOX, 'raspberry', 'lemon'));
  await openBox(page, locale);
  await section(page)
    .locator('.box__flavourbtn[aria-expanded="true"]')
    .evaluateAll((buttons) => buttons.forEach((b) => (b as HTMLElement).click()));
  await expect(section(page).locator('.box__flavourbtn[aria-expanded="true"]')).toHaveCount(0);
}

test.describe('put back', { tag: '@engines' }, () => {
  for (const locale of ['en', 'bg'] as const)
    for (const size of [PHONE, { width: 1280, height: 800 }])
      test(`/${locale}, ${size.width}px: a reload with a saved box, below the box, shows the same`, async ({ page }) => {
        // the page stands shorter as the browser puts it back (the box not in yet), and the box comes back taller
        await page.setViewportSize(size);
        await savedBoxClosed(page, locale);
        const order = page.locator('#order');
        await order.evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
        const before = await atRest(order);
        await page.reload();
        await hydrated(page);
        await expect(section(page).locator('.box__steps')).toBeVisible();
        await settled(page);
        expect(Math.abs((await atRest(order)).top - before.top)).toBeLessThanOrEqual(2);
      });

  /** A reload with a saved box, below the box, returned the moment the page has loaded: the put back is still going on */
  async function reloadBelowSavedBox(page: Page) {
    await savedBoxClosed(page, 'en');
    await page.locator('#order').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
    const before = await atRest(page.locator('#order'));
    await page.reload();
    return before;
  }

  test('the visitor turns the wheel just after a reload: the page stays where the wheel takes it', { tag: '@desktop' }, async ({ page }) => {
    const before = await reloadBelowSavedBox(page);
    await page.mouse.move(300, 300);
    await page.mouse.wheel(0, -600);
    const wheeled = await stillFor(page, 10);
    await settled(page);
    expect(await stillFor(page, 30)).toBe(wheeled);
    expect((await atRest(page.locator('#order'))).top - before.top).toBeGreaterThan(300); // not pulled back to where it was
  });

  test('a tap and a swipe just after a reload: the page stays where the swipe takes it', { tag: '@phone' }, async ({ page }) => {
    const before = await reloadBelowSavedBox(page);
    await page.evaluate(() => {
      dispatchEvent(new Event('touchstart'));
      scrollBy({ top: -600, behavior: 'instant' });
    });
    const swiped = await stillFor(page, 10);
    await settled(page);
    expect(await stillFor(page, 30)).toBe(swiped);
    expect((await atRest(page.locator('#order'))).top - before.top).toBeGreaterThan(300);
  });

  test('a scroll with no input event (a scrollbar, a screen reader) just after a reload: it stays', async ({ page }) => {
    await reloadBelowSavedBox(page);
    await page.evaluate(() => new Promise((resolve) => setTimeout(() => resolve(scrollTo({ top: 500, behavior: 'instant' })), 150)));
    await settled(page);
    expect(await stillFor(page, 30)).toBe(500);
  });

  test('a saved box growing as it arrives, below it on a phone: nothing moves', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await savedBoxClosed(page, 'en');
    const fresh = await page.context().newPage();
    const release = await holdScripts(fresh);
    await fresh.goto('/en#order', { waitUntil: 'commit' });
    await expect(fresh.locator('.footer__mark')).toBeAttached();
    await fresh.evaluate(() => document.fonts.ready);
    await stillFor(fresh, 30);
    await fresh.evaluate(() => scrollBy({ top: 100, behavior: 'instant' })); // off the landing: a visitor's own place
    const order = fresh.locator('#order');
    const before = await atRest(order);
    release();
    await hydrated(fresh);
    await expect(section(fresh).locator('.box__steps')).toBeVisible();
    await settled(fresh);
    expect(Math.abs((await atRest(order)).top - before.top)).toBeLessThanOrEqual(2);
  });
});

test.describe('a phone turned', { tag: '@engines' }, () => {
  test('after a landing on the box, the visitor has touched the page: the box stays where it landed', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en');
    await hydrated(page);
    await page.locator('.nav__actions a[href="#box"]').click();
    await settled(page);
    expect(await boxOff(page)).toBeLessThanOrEqual(2);
    await page.evaluate(() => dispatchEvent(new Event('pointerdown'))); // the landing is over
    for (const size of [TURNED, PHONE]) {
      await page.setViewportSize(size);
      await stillFor(page, 30);
      expect(await boxOff(page), `${size.width}x${size.height}`).toBeLessThanOrEqual(2);
    }
  });

  test('scrolled into the flavours by hand: what is at the top of the screen stays there, each turn', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await page.goto('/en');
    await hydrated(page);
    await settled(page);
    await page.locator('.pops').evaluate((el) => scrollTo({ top: el.getBoundingClientRect().top + scrollY + 300, behavior: 'instant' }));
    await stillFor(page, 30);
    // the element drawn at the top of the screen before each turn, and where its top edge is laid out (the pops' own motion moves
    // what is drawn)
    const top = (fresh: boolean) =>
      page.evaluate((fresh) => {
        const w = window as unknown as { atTop?: HTMLElement };
        if (fresh) w.atTop = document.elementsFromPoint(innerWidth / 2, 1).find((e) => getComputedStyle(e).position !== 'fixed') as HTMLElement;
        let y = 0;
        for (let el: HTMLElement | null = w.atTop!; el; el = el.offsetParent as HTMLElement | null) y += el.offsetTop;
        return y - scrollY;
      }, fresh);
    for (const size of [TURNED, PHONE]) {
      const before = await top(true);
      await page.setViewportSize(size);
      await stillFor(page, 30);
      expect(Math.abs((await top(false)) - before), `${size.width}x${size.height}`).toBeLessThanOrEqual(2);
    }
  });
});

test.describe('focus, put back at the box', { tag: '@focus' }, () => {
  test('Back, then Forward to the box: focus on its heading, the box where it was', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await page.locator('.nav__actions a[href="#box"]').click();
    await settled(page);
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/\/en$/);
    await settled(page);
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur()); // a tap on the page leaves focus nowhere
    await page.evaluate(() => history.forward());
    await expect(page).toHaveURL(/#box$/);
    await settled(page);
    expect(await boxOff(page)).toBeLessThanOrEqual(2);
    await expect(heading(page)).toBeFocused();
  });

  test('to the flavours, to the box, Back, Forward: focus on the box heading, not where the first landing put it', async ({ page }) => {
    // on Back, Chromium focuses the flavours section by itself (a landing made it focusable)
    await page.goto('/en');
    await hydrated(page);
    for (const link of ['.footer a[href="#flavours"]', '.nav__actions a[href="#box"]']) {
      await page.locator(link).evaluate((a: HTMLElement) => a.click());
      await settled(page);
    }
    await page.evaluate(() => history.back());
    await expect(page).toHaveURL(/#flavours$/);
    await settled(page);
    await page.evaluate(() => history.forward());
    await expect(page).toHaveURL(/#box$/);
    await settled(page);
    expect(await boxOff(page)).toBeLessThanOrEqual(2);
    await expect(heading(page)).toBeFocused();
  });

  test('Forward to the box with focus on something the visitor chose: it stays there, unless the browser lets go of it', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await page.locator('.nav__actions a[href="#box"]').click();
    await settled(page);
    await page.evaluate(() => history.back());
    await settled(page);
    await page.locator('.nav__brand').focus();
    // Firefox and WebKit drop focus themselves as they go to a #section in history, before the page hears of it
    await page.evaluate(() =>
      addEventListener('popstate', () => (document.documentElement.dataset.keptFocus = String(document.activeElement !== document.body)), { once: true }),
    );
    await page.evaluate(() => history.forward());
    await expect(page).toHaveURL(/#box$/);
    await settled(page);
    const kept = (await page.locator('html').getAttribute('data-kept-focus')) === 'true';
    await expect(kept ? page.locator('.nav__brand') : heading(page)).toBeFocused();
  });

  test('a reload with focus already somewhere before the scripts ran: focus stays there', async ({ page }) => {
    await page.goto('/en#box');
    await hydrated(page);
    await settled(page);
    const release = await holdScripts(page);
    await page.reload({ waitUntil: 'commit' });
    await expect(page.locator('.footer__mark')).toBeAttached();
    await page.locator('.nav__brand').evaluate((a: HTMLElement) => a.focus({ preventScroll: true }));
    release();
    await hydrated(page);
    await settled(page);
    expect(await boxOff(page)).toBeLessThanOrEqual(2);
    await expect(page.locator('.nav__brand')).toBeFocused();
  });
});

test('Back from another page: the home page comes from the back/forward cache, as it was', { tag: ['@chromium', '@desktop'] }, async ({ playwright, baseURL }) => {
  // Playwright's own Chromium has the cache switched off, its Firefox and WebKit too; a full Chromium with it on
  const browser = await playwright.chromium.launch({ channel: 'chromium', ignoreDefaultArgs: ['--disable-back-forward-cache'] });
  const page = await browser.newPage({ baseURL });
  await page.addInitScript(() => addEventListener('pageshow', (e) => e.persisted && sessionStorage.setItem('fromCache', '1')));
  const places = {
    'the top': async () => {},
    'the pinned craft section': () => page.locator('#craft').evaluate((el) => (el.scrollIntoView(), scrollBy(0, -0.3 * innerHeight))),
    'the box': () => page.locator('.nav__actions a[href="#box"]').click(),
  };
  for (const [name, go] of Object.entries(places)) {
    await page.goto('/en');
    await hydrated(page);
    await page.evaluate(() => sessionStorage.removeItem('fromCache'));
    await go();
    const y = await stillFor(page, 30);
    await page.locator('.footer a[href$="/privacy"]').evaluate((a: HTMLElement) => a.click()); // not scrolled to first
    await page.waitForURL(/\/privacy$/);
    await page.goBack({ waitUntil: 'commit' }); // from the cache there is no load event to wait for
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('fromCache')), { message: name }).toBe('1');
    expect(await stillFor(page, 30), name).toBe(y);
  }
  await browser.close();
});
