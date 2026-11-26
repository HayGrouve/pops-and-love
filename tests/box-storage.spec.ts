import { expect, test, type Page } from '@playwright/test';
import { boxLabel, popMessage } from '../lib/box-text';
import { SAVED_BOX_KEY } from '../lib/box-storage';
import { add, boxOf, choose, heading, live, openBox, recordLive, section, toStep3, words } from './box-helpers';

/*
 * The saved box (#29) in a browser, on the sample build (issue #31, box-storage.spec.ts): restore after a reload and in a new tab,
 * expiry on page.clock, bad records, throwing storage, two tabs, "Start over". Desktop Chromium; the two-tab sync also in WebKit
 * (@webkit); restore after a reload also in Firefox and WebKit (@engines). The record's shape and its rules are tested as plain
 * logic in tests/logic/box-storage.spec.ts.
 */

const HOUR = 60 * 60 * 1000;
const record = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVED_BOX_KEY);

async function noConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('restore after a reload, on step 2, with the restored line said once; the page does not move @engines', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await choose(page, 'en', 12);
  await add(page, 'en', 'raspberry', 'lemon');
  const said = page.waitForFunction(() => document.getElementById('box-live')?.textContent !== '');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon'), t));
  await said;
  await expect(live(page)).toHaveText(t.box.restored);
  // Opened afresh (a reload may put back the visitor's own scroll position, as WebKit does), the page stays at the top
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // the line goes at the first change
  await add(page, 'en', 'vanilla');
  await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
  // or at a step change
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await section(page).locator('.box__steps button').first().click();
  await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
});

test('the restored line is said exactly once', async ({ page }) => {
  const t = words('en');
  await page.addInitScript(() => {
    const said: string[] = [];
    (window as unknown as { boxSaid: string[] }).boxSaid = said;
    document.addEventListener('DOMContentLoaded', () => {
      const region = document.getElementById('box-live');
      if (!region) return;
      new MutationObserver(() => {
        if (region.textContent) said.push(region.textContent);
      }).observe(region, { childList: true, characterData: true, subtree: true });
    });
  });
  await openBox(page, 'en');
  await choose(page, 'en', 6);
  await add(page, 'en', 'lemon');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toBeVisible();
  await expect(live(page)).toHaveText(t.box.restored);
  // then one more message, so anything said in between would be in the list
  await add(page, 'en', 'raspberry');
  await expect(live(page)).toHaveText(popMessage(boxOf(6, 'lemon', 'raspberry'), 'raspberry', t, 'en'));
  expect(await page.evaluate(() => (window as unknown as { boxSaid: string[] }).boxSaid)).toEqual([
    t.box.restored,
    popMessage(boxOf(6, 'lemon', 'raspberry'), 'raspberry', t, 'en'),
  ]);
});

test('a page without the section keeps the box: the privacy notice and back, the box is restored', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await choose(page, 'en', 6);
  await add(page, 'en', 'lemon');
  await page.goto('/en/privacy');
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(6, 'lemon'), t));
});

test('a full box that reached step 3 opens on step 3, in a new tab too', async ({ page, context }) => {
  const t = words('en');
  await openBox(page, 'en');
  await toStep3(page, 'en');
  const other = await context.newPage();
  await openBox(other, 'en');
  await expect(heading(other)).toHaveText(t.box.steps.headings[2].replace('{size}', '12'));
  await expect(other.locator('.box__note--restored')).toContainText(t.box.restored);
});

test('a box built on /bg reopens correctly on /en', async ({ page }) => {
  const en = words('en');
  await openBox(page, 'bg');
  await choose(page, 'bg', 6);
  await add(page, 'bg', 'caramel', 'strawberry');
  await openBox(page, 'en');
  await expect(heading(page)).toHaveText(en.box.steps.headings[1].replace('{size}', '6'));
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(6, 'caramel', 'strawberry'), en));
});

test('expiry on page.clock: gone after 24 h; reading and Send in between don’t restart the clock', async ({ page }) => {
  const t = words('en');
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await openBox(page, 'en');
  await toStep3(page, 'en');
  await page.clock.fastForward(23 * HOUR);
  await page.reload();
  await expect(heading(page)).toHaveText(t.box.steps.headings[2].replace('{size}', '12'));
  // Send copies and tries Viber (a failed navigation here); let it settle before the reload
  const viber = page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
  await section(page).getByRole('button', { name: t.box.finish.send }).click();
  await viber;
  await page.clock.fastForward(HOUR + 60_000);
  await page.reload();
  await expect(section(page).locator('.box__steps')).toBeVisible();
  await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
  expect(await record(page)).toBeNull();
});

test('a record with a flavour no longer on the menu: those pops are gone, the gaps stay, step 2', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate((key) => {
    const slots = ['raspberry', 'pistachio', 'lemon', null, null, null];
    localStorage.setItem(key, JSON.stringify({ v: 1, size: 6, slots, order: [0, 1, 2], step: 3, changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await page.reload();
  await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '6'));
  const pops = section(page).locator('.box__stage .boxpic__pop');
  await expect(pops).toHaveCount(2);
  await expect(pops.nth(1)).toHaveAttribute('data-slot', '2');
  // no flavour has left the menu, so the dictionaries can't name "pistachio": the plain restored line (lib/box-text offMenuLine)
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
});

for (const [name, value] of [
  ['garbage', '{not json'],
  ['an unknown version', JSON.stringify({ v: 9, size: 6, slots: ['lemon', null, null, null, null, null], order: [0], step: 2, changed: 1 })],
  ['an unknown size', JSON.stringify({ v: 1, size: 7, slots: ['lemon'], order: [0], step: 2, changed: 1 })],
] as const) {
  test(`${name}: step 1, the record deleted, no console error`, async ({ page }) => {
    const errors = await noConsoleErrors(page);
    const t = words('en');
    await openBox(page, 'en');
    await page.evaluate(([key, v]) => localStorage.setItem(key, v), [SAVED_BOX_KEY, value]);
    await page.reload();
    await expect(section(page).locator('.box__steps')).toBeVisible();
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await expect.poll(() => record(page)).toBeNull();
    expect(errors).toEqual([]);
  });
}

test('storage that throws: the builder still works, with no console error', async ({ page }) => {
  const errors = await noConsoleErrors(page);
  const t = words('en');
  await page.addInitScript(() => {
    for (const name of ['getItem', 'setItem', 'removeItem'] as const)
      Storage.prototype[name] = () => {
        throw new DOMException('blocked', 'SecurityError');
      };
  });
  await openBox(page, 'en');
  await choose(page, 'en', 6);
  await add(page, 'en', 'lemon');
  await expect(live(page)).toHaveText(popMessage(boxOf(6, 'lemon'), 'lemon', t, 'en'));
  expect(errors).toEqual([]);
});

test('two tabs share one box: a change in A shows in B at once, B says nothing and never overwrites it @webkit', async ({ context }) => {
  const t = words('en');
  const a = await context.newPage();
  const b = await context.newPage();
  await openBox(a, 'en');
  await openBox(b, 'en');
  await choose(a, 'en', 12);
  await add(a, 'en', 'raspberry');
  // B was on step 1: it now has the box (its card says so), and announces nothing
  const silent = await recordLive(b);
  await add(a, 'en', 'lemon');
  await expect(b.locator('.box__card[aria-current="true"]')).toHaveCount(1);
  await choose(b, 'en', 12);
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon'), t));
  await add(a, 'en', 'vanilla');
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon', 'vanilla'), t));
  // B's own next change builds on the newest box
  await add(b, 'en', 'caramel');
  await expect(a.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon', 'vanilla', 'caramel'), t));
  expect((await silent()).filter((text) => text !== popMessage(boxOf(12, 'raspberry', 'lemon', 'vanilla', 'caramel'), 'caramel', t, 'en'))).toEqual([]);
});

test('"Start over" deletes the record', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await choose(page, 'en', 6);
  await add(page, 'en', 'lemon');
  expect(await record(page)).not.toBeNull();
  await page.reload();
  await section(page).getByRole('button', { name: t.box.startOver }).click();
  expect(await record(page)).toBeNull();
  await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
  await expect(section(page).locator('.box__head + .box__note')).toContainText(t.box.live.startedOver);
});
