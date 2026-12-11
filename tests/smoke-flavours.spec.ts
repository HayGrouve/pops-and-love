import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../dictionaries';
import { en } from '../dictionaries/en';
import { hydrated, stillFor } from './page-helpers';

test('the first pop greets: its bubble opens by itself once the guide is in view', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  const bubble = page.locator('#say-cocoa');
  await expect(bubble).toBeHidden(); // the hero fills the screen: the guide is out of view
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(bubble).toBeVisible();
  await expect(page.locator('.pops__btn').first()).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#say-live')).toHaveText(''); // nothing is announced
  // on screen: at most the foot of its list below the fold
  const box = (await bubble.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + 0.75 * box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test('a flavour pop opens its speech bubble, and Esc closes it', async ({ page }, info) => {
  await page.goto('/en');
  await hydrated(page);
  // the second pop, by its ball: the first may already be greeting (a click on an open pop closes it), its bubble over the
  // middle of the column next to it
  const pop = page.locator('.pops > li').nth(1);
  const ball = pop.locator('.pops__btn');
  const bubble = page.locator('#say-vanilla');
  await ball.scrollIntoViewIfNeeded();
  if (info.project.use.hasTouch) await ball.tap();
  else await ball.click();
  await expect(bubble).toBeVisible();
  await expect(bubble).toContainText(en.flavours.items.vanilla.hi);
  await expect(ball).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(bubble).toBeHidden();
  await expect(ball).toHaveAttribute('aria-expanded', 'false');
});

test('a flavour pop opens from the keyboard', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  const ball = page.locator('.pops__btn').nth(1);
  await ball.focus();
  // Focusing scrolls the guide into view, and the first pop's greeting may open by itself once the page is still (a moment
  // later, on a slow machine possibly just as Enter lands, and opening one bubble closes another). Let the page settle first.
  await stillFor(page, 40);
  await page.keyboard.press('Enter');
  const bubble = page.locator('#say-vanilla');
  await expect(bubble).toBeVisible();
  // Tab goes on into the bubble, to its close button, which puts focus back on the ball
  await page.keyboard.press('Tab');
  await expect(bubble.locator('.say__x')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bubble).toBeHidden();
  await expect(ball).toBeFocused();
});

test('a bubble shows "Made with" only for a flavour whose ingredients are given (none yet, 2026-12-11)', async ({ page }) => {
  for (const locale of ['bg', 'en'] as const) {
    await page.goto(`/${locale}`);
    const items = getDictionary(locale).flavours.items;
    for (const id of flavourIds) {
      const say = page.locator(`#say-${id}`);
      await expect(say.locator('.say__hi')).toHaveText(items[id].hi);
      await expect(say.locator('.say__label'), `${locale} ${id}`).toHaveCount(items[id].made.length > 0 ? 1 : 0);
      await expect(say.locator('.say__made li'), `${locale} ${id}`).toHaveCount(items[id].made.length);
    }
  }
  // while every list is empty, no bubble has any of it: no heading left over without its list
  if (flavourIds.every((id) => en.flavours.items[id].made.length === 0)) await expect(page.locator('.say__label, .say__made')).toHaveCount(0);
});
