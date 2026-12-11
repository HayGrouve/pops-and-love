import { expect, test } from '@playwright/test';
import { craft, craftAt, craftIsClosed, craftIsOpen, craftIsServed, craftP, craftUntil, toCraft } from './craft-helpers';
import { hydrated } from './page-helpers';

test.describe('the craft figure is as served', () => {
  test.use({ serviceWorkers: 'block' }); // or the worker would answer for the pictures these tests hold back

  for (const [name, files, how] of [
    ['the whole pop fails', 'whole', 'abort'],
    ['the whole pop never arrives', 'whole', 'stall'],
    ['its own picture fails', 'open', 'abort'],
    ['its own picture never arrives', 'open', 'stall'],
  ] as const) {
    test(`when ${name}`, async ({ page }) => {
      await page.route(`**/img/pop-18-craft-${files}-*`, (route) => (how === 'abort' ? route.abort() : new Promise(() => {})));
      await page.goto('/en');
      await hydrated(page);
      await toCraft(page);
      const figure = (await page.locator(craft.figure).boundingBox())!;
      await expect(page.locator(craft.lid)).toHaveCount(0, { timeout: 8000 }); // on screen, the pictures have 3s
      await craftIsServed(page);
      // let go of where it stood: the page moved only as much as keeps the figure where it was on screen
      const after = (await page.locator(craft.figure).boundingBox())!;
      expect(Math.abs(after.y - figure.y)).toBeLessThan(4);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });
  }

  test('when the whole pop is slow: open as served meanwhile, then the scrub takes over', async ({ page }) => {
    // the whole pop held back until the figure has been seen open (when it is asked for depends on the page's load and the
    // screen; held, its arrival is the test's to decide), then let through inside the 3s the pictures are given
    const held: (() => void)[] = [];
    await page.route('**/img/pop-18-craft-whole-*', (route) => new Promise<void>((resolve) => held.push(() => resolve(route.continue()))));
    await page.goto('/en');
    await hydrated(page);
    await toCraft(page);
    await expect(page.locator(craft.figure)).not.toHaveClass(/loading/, { timeout: 1500 }); // its own picture is in: shown
    expect(await craftP(page)).toBe('');
    await craftIsOpen(page);
    await expect.poll(() => held.length).toBeGreaterThan(0);
    held.forEach((release) => release());
    await expect.poll(() => craftP(page), { timeout: 8000 }).toBe('1.0000'); // the lid has arrived
    await craftIsOpen(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('a pop that is already showing open is never closed by the script: the scroll takes it over where that shows nothing', async ({ page }) => {
    // the whole pop late, as on a slow connection (or after a reload part of the way in, which takes the same path)
    await page.route('**/img/pop-18-craft-whole-*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 0.45); // part of the way in: the scroll alone would have the lid half off
    const lid = page.locator(craft.lid);
    // the whole pop has arrived and the script is listening (the lid is on its own layer while it does)
    await expect.poll(() => lid.evaluate((el: HTMLElement) => el.style.willChange), { timeout: 8000 }).not.toBe('');
    expect(await craftP(page)).toBe(''); // and still nothing is written: as served,
    await craftIsOpen(page); // open, the lid nowhere to be seen
    await toCraft(page); // on to where it is open anyway: taken over there,
    await expect.poll(() => craftP(page), { timeout: 15_000 }).toBe('1.0000');
    await craftAt(page, 1); // and from then on it follows the scroll
    await craftIsClosed(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('with reduced motion: static and open, nothing added, nothing hidden', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.goto('/en');
    await hydrated(page);
    await craftIsServed(page); // while it is still below the fold
    await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/); // nothing pinned: the page scrolls as it always did
    await craftAt(page, 0.7);
    await craftIsServed(page); // and part of the way in
    await context.close();
  });

  test('when reduced motion is switched on part of the way in', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 1);
    await craftIsClosed(page);
    await craftUntil(page, 0.15);
    await toCraft(page); // part of the way through the pinned stretch
    const figure = (await page.locator(craft.figure).boundingBox())!;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await craftIsServed(page);
    const after = (await page.locator(craft.figure).boundingBox())!;
    expect(Math.abs(after.y - figure.y)).toBeLessThan(4); // unpinned where it stood, no jump
    // and nothing inside the figure is still moving (the figure's own rise belongs to the scroll reveal)
    const moving = () =>
      page.locator(craft.figure).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => (a.effect as KeyframeEffect | null)?.target !== el).length);
    await expect.poll(moving).toBe(0);
  });

  test('without scripts: one picture, three callouts', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/bg');
    await page.locator(craft.figure).scrollIntoViewIfNeeded();
    await expect(page.locator('.craft__pop img')).toHaveCount(1); // the whole pop is the script's
    await expect(page.locator(craft.figure)).not.toHaveClass(/loading/);
    await expect(page.locator(craft.figure)).not.toHaveAttribute('style', /--p/);
    for (const words of await page.locator(craft.words).all()) {
      await expect(words).toBeVisible();
      await expect(words).toHaveCSS('opacity', '1');
    }
    await context.close();
  });
});
