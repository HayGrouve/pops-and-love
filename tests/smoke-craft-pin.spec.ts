import { expect, test } from '@playwright/test';
import { craft, craftAt, craftHasOpened, craftIsClosed, craftIsOpen, craftP, craftRest, toCraftMiddle } from './craft-helpers';
import { hydrated, stillFor } from './page-helpers';

/* -- The craft section's pin: where links and reloads land, and windows that change (components/effects/craft/pin.ts, landings.ts) -- */

test('a page opened at #craft shows the open pop at once', async ({ page }) => {
  // every value of --p the script writes, and whether the figure was ever made to wait
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const figure = document.querySelector<HTMLElement>('.craft__fig')!;
      const seen = new Set<string>();
      new MutationObserver(() => {
        seen.add(figure.classList.contains('loading') ? 'loading' : figure.style.getPropertyValue('--p'));
        document.documentElement.dataset.craftSeen = [...seen].join(' ');
      }).observe(figure, { attributes: true });
    });
  });
  await page.goto('/en#craft');
  await hydrated(page);
  await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
  await craftHasOpened(page); // taken over open, or left as served where Firefox moved it first
  await craftIsOpen(page);
  // never closed, never hidden; never written at all where Firefox moved it first and the figure was left as served
  expect(await page.evaluate(() => document.documentElement.dataset.craftSeen ?? '')).toMatch(/^(?: ?(?:1\.0000)?)+$/);
});

test('a reload part of the way through the pinned stretch stays where it was', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await craftIsClosed(page);
  const before = await toCraftMiddle(page, 0.3);
  const at = await stillFor(page, 10);
  const figure = (await page.locator(craft.figure).boundingBox())!;
  await page.reload();
  await hydrated(page);
  // where it was, and staying there (the same for a quarter of a second, well after the page has started)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY)), { timeout: 8000 }).toBe(at);
  expect(await stillFor(page, 15)).toBe(at);
  const after = (await page.locator(craft.figure).boundingBox())!;
  expect(Math.abs(after.y - figure.y)).toBeLessThan(4); // the figure where it stood
  await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
  // --p: as it was, or (its pictures in only after the figure was on screen) the pop as served, open, which the script never
  // closes by itself
  const p = await craftP(page);
  expect(p === '' || Math.abs(Number(p) - before) < 0.15).toBe(true);
});

for (const how of ['opened', 'reloaded'] as const) {
  test(`a page ${how} at #how shows How to order`, async ({ page }) => {
    if (how === 'opened') await page.goto('/en#how');
    else {
      await page.goto('/en');
      await hydrated(page);
      await page.locator('.footer a[href="#how"]').evaluate((a: HTMLAnchorElement) => a.click());
      await expect(page.locator('#how-title')).toBeInViewport();
      await stillFor(page, 15); // the glide over
      await page.reload();
    }
    await hydrated(page);
    await stillFor(page, 15);
    await expect(page.locator('#how-title')).toBeInViewport();
    // at the top of the screen, where a link lands it
    await expect.poll(() => page.locator('#how').evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(80);
  });
}

test.describe('on a 390 by 844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a page opened at #order lands on the call section, and stays', async ({ page }) => {
    await page.goto('/en#order');
    await hydrated(page);
    const off = () =>
      page.locator('#order').evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop))));
    await expect.poll(off, { timeout: 8000 }).toBeLessThan(2);
    await page.evaluate(() => document.fonts.ready);
    await stillFor(page, 15);
    expect(await off()).toBeLessThan(2);
  });

  test('a link to the craft section lands where the pop has opened, with nothing of How to order on screen', { tag: '@chromium' }, async ({ page }) => {
    // Viewport arithmetic at one phone size: Chromium (desktop, phone) is enough
    await page.goto('/en#craft');
    await hydrated(page);
    await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('1.0000');
    await stillFor(page, 15);
    await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
    const howTop = await page.locator('#how').evaluate((el) => el.getBoundingClientRect().top);
    expect(howTop).toBeGreaterThan(844);
  });
});

test('a phone toolbar sliding away inside the pinned stretch scrolls nothing and moves nothing', { tag: '@chromium' }, async ({ page }) => {
  // A faked toolbar resize, the same script in every engine: Chromium (desktop, phone) is enough
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await craftIsClosed(page);
  const before = await toCraftMiddle(page);
  // What a toolbar does: the window grows by its height (innerHeight, and a resize event), the small viewport (100svh), which
  // the stretch is measured against, stays as it was. Every scroll the page's own scripts ask for meanwhile is counted.
  const at = await page.evaluate(() => {
    const calls = { n: 0 };
    for (const name of ['scrollTo', 'scrollBy', 'scroll'] as const) {
      const real = window[name].bind(window) as (...args: unknown[]) => void;
      (window as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
        calls.n++;
        real(...args);
      };
    }
    (window as unknown as { scrollCalls: { n: number } }).scrollCalls = calls;
    const height = innerHeight + 70;
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => height });
    dispatchEvent(new Event('resize'));
    return scrollY;
  });
  expect(Math.abs((await craftRest(page)) - before)).toBeLessThan(0.01);
  expect(await stillFor(page, 10)).toBe(Math.round(at)); // the page where it was,
  expect(await page.evaluate(() => (window as unknown as { scrollCalls: { n: number } }).scrollCalls.n)).toBe(0); // and no scroll asked for
});

test('a new window height part of the way through the pinned stretch keeps the visitor as far through it, the figure centred', { tag: '@chromium' }, async ({
  page,
}) => {
  // A resize's arithmetic, the same script in every engine: Chromium (desktop, phone) is enough; rotation is covered on the engines
  // A real resize: the small viewport (100svh) changes with it, unlike a phone's toolbar ("a phone toolbar sliding away inside
  // the pinned stretch", above, leaves 100svh as it was, and so the page where it is)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await craftIsClosed(page);
  const before = await toCraftMiddle(page);
  for (const height of [784, 904, 844]) {
    await page.setViewportSize({ width: 390, height });
    expect(Math.abs((await craftRest(page)) - before), `at ${height}px tall`).toBeLessThan(0.05);
    const box = (await page.locator(craft.figure).boundingBox())!;
    expect(box.y, `at ${height}px tall`).toBeGreaterThanOrEqual(0);
    expect(Math.abs(box.y + box.height / 2 - height / 2), `at ${height}px tall`).toBeLessThan(0.2 * height);
  }
});

// a fresh page for each: a second goto of the same URL in one tab can reuse its history entry, and the scroll kept in it
for (const [from, to] of [
  [{ width: 390, height: 844 }, { width: 844, height: 390 }],
  [{ width: 844, height: 390 }, { width: 390, height: 844 }],
] as const) {
  test(`a new window part of the way through the pinned stretch keeps the visitor as far through it: ${from.width}x${from.height} to ${to.width}x${to.height}`, async ({ page }) => {
    await page.setViewportSize(from);
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 1);
    await craftIsClosed(page);
    const before = await toCraftMiddle(page);
    await page.setViewportSize(to);
    const after = await craftRest(page);
    expect(Math.abs(after - before)).toBeLessThan(0.15);
    await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.6 });
  });
}
