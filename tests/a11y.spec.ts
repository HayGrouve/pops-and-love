import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

/* axe-core on every page, after PageEffects has run (it unhides the pops' buttons and labels the bubbles), against WCAG 2.2 A/AA
   and axe's best practices. Engine-independent, so it runs in Chromium on desktop and on the phone. */
test.skip(({ browserName }) => browserName !== 'chromium');
/* Reduced motion: no entrance animation or scroll reveal is half-way through its fade when axe measures contrast (the colours are
   the same either way); the motion itself is covered by the smoke tests. */
test.use({ reducedMotion: 'reduce' });

for (const path of ['/bg', '/en', '/bg/privacy', '/en/privacy', '/bg/offline', '/en/offline', '/xyz']) {
  test(`${path} has no axe violations`, async ({ page }) => {
    await page.goto(path);
    if (path === '/bg' || path === '/en') await expect(page.locator('.pops.live')).toHaveCount(1);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
      .analyze();
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      help: v.help,
      targets: v.nodes.map((n) => n.target.join(' ')),
    }));
    expect(summary).toEqual([]);
  });
}

test('/en with a speech bubble open has no axe violations', async ({ page }, info) => {
  await page.goto('/en');
  await expect(page.locator('.pops.live')).toHaveCount(1);
  const pop = page.locator('.pops > li').nth(2);
  await pop.scrollIntoViewIfNeeded();
  if (info.project.use.hasTouch) await pop.tap();
  else await pop.click();
  await expect(page.locator('#say-caramel')).toBeVisible();
  // the bubble itself; the labels it lies over are faded out on purpose (.hush) and are checked closed above
  const results = await new AxeBuilder({ page }).include('#say-caramel').analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
});
