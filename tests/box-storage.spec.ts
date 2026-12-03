import { expect, test, type Page } from '@playwright/test';
import { emptyBox, type Pop } from '../lib/box';
import { boxLabel, popMessage, stepHeading } from '../lib/box-text';
import { SAVED_BOX_KEY } from '../lib/box-storage';
import { add, boxOf, drawnPops, heading, cakesicle, live, disc, openBox, recordLive, section, setSize, slider, toDone, words } from './box-helpers';

/*
 * The saved box in a browser: restore after a reload and in a new tab,
 * expiry on page.clock, bad records, throwing storage, two tabs, "Start over". Desktop Chromium; the two-tab sync also in WebKit
 * (@webkit); restore after a reload also in Firefox and WebKit (@engines). The record's shape and its rules are tested as plain
 * logic in tests/logic/box-storage.spec.ts.
 */

const HOUR = 60 * 60 * 1000;
const cakePop = (flavour: Pop['flavour']): Pop => ({ flavour, shape: 'cakepop' });
const fillHeading = stepHeading('fill', emptyBox(6), words('en'));
const doneHeading = (size: 6 | 12) => stepHeading('done', emptyBox(size), words('en'));
const record = (page: Page) => page.evaluate((key) => localStorage.getItem(key), SAVED_BOX_KEY);

async function noConsoleErrors(page: Page) {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
}

test('restore after a reload, filling, with the restored line said once; the page does not move @engines', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await setSize(page, 12);
  await add(page, 'en', 'raspberry', cakesicle('lemon'));
  const said = page.waitForFunction(() => document.getElementById('box-live')?.textContent !== '');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue('12');
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', cakesicle('lemon')), t));
  await said;
  await expect(live(page)).toHaveText(t.box.restored);
  // Opened afresh (a reload may put back the visitor's own scroll position, as WebKit does), the page stays at the top
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // the line goes at the first change
  await add(page, 'en', 'vanilla');
  await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
  // or at a size change
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await setSize(page, 14);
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
  await add(page, 'en', 'lemon');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toBeVisible();
  await expect(live(page)).toHaveText(t.box.restored);
  // then one more message, so anything said in between would be in the list
  await add(page, 'en', 'raspberry');
  const then = popMessage(boxOf(6, 'lemon', 'raspberry'), cakePop('raspberry'), t, 'en');
  await expect(live(page)).toHaveText(then);
  expect(await page.evaluate(() => (window as unknown as { boxSaid: string[] }).boxSaid)).toEqual([t.box.restored, then]);
});

test('a page without the section keeps the box: the privacy notice and back, the box is restored', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await add(page, 'en', 'lemon');
  await page.goto('/en/privacy');
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(6, 'lemon'), t));
});

test('a full box that reached "Your box" opens on it, in a new tab too', async ({ page, context }) => {
  const t = words('en');
  await openBox(page, 'en');
  await toDone(page, 'en');
  const other = await context.newPage();
  await openBox(other, 'en');
  await expect(heading(other)).toHaveText(doneHeading(12));
  await expect(other.locator('.box__note--restored')).toContainText(t.box.restored);
});

test('a box built on /bg reopens correctly on /en', async ({ page }) => {
  const en = words('en');
  await openBox(page, 'bg');
  await add(page, 'bg', 'caramel', disc('strawberry'));
  await openBox(page, 'en');
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(6, 'caramel', disc('strawberry')), en));
});

test('expiry on page.clock: gone after 24 h; reading and Send in between don’t restart the clock', async ({ page }) => {
  const t = words('en');
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await openBox(page, 'en');
  await toDone(page, 'en');
  await page.clock.fastForward(23 * HOUR);
  await page.reload();
  await expect(heading(page)).toHaveText(doneHeading(12));
  // Send copies and tries Viber (a failed navigation here); let it settle before the reload
  const viber = page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
  await section(page).getByRole('button', { name: t.box.finish.send }).click();
  await viber;
  await page.clock.fastForward(HOUR + 60_000);
  await page.reload();
  await expect(section(page).locator('.box__steps')).toBeVisible();
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue('6');
  await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
  expect(await record(page)).toBeNull();
});

test('a record from the three-step flow (version 1) comes back, its pops cake pops, on its step, rewritten as version 3', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate((key) => {
    const slots = ['raspberry', 'raspberry', 'lemon', 'lemon', 'lemon', 'vanilla', ...Array(6).fill(null)];
    localStorage.setItem(key, JSON.stringify({ v: 1, size: 12, slots, order: [0, 1, 2, 3, 4, 5], step: 2, changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue('12');
  const box = boxOf(12, 'raspberry', 'raspberry', 'lemon', 'lemon', 'lemon', 'vanilla');
  expect(await drawnPops(page)).toEqual(box.slots.flatMap((pop) => (pop ? [`${pop.flavour}:cakepop`] : [])));
  expect(JSON.parse((await record(page))!)).toMatchObject({ v: 3, size: 12, step: 'fill', slots: [['raspberry', 'cakepop'], ['raspberry', 'cakepop'], ['lemon', 'cakepop'], ['lemon', 'cakepop'], ['lemon', 'cakepop'], ['vanilla', 'cakepop'], null, null, null, null, null, null] });
  // a full one that reached step 3 opens on "Your box"
  await page.evaluate((key) => {
    const slots = Array(6).fill('lemon');
    localStorage.setItem(key, JSON.stringify({ v: 1, size: 6, slots, order: [0, 1, 2, 3, 4, 5], step: 3, changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await page.reload();
  await expect(heading(page)).toHaveText(doneHeading(6));
});

test('a record from the pop sizes (version 2): a Classic comes back a cake pop; Minis and Larges come out, with their own line', async ({
  page,
}) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate((key) => {
    const slots = [['raspberry', 'classic'], ['lemon', 'large'], ['lemon', 'mini'], ['vanilla', 'classic'], null, null];
    localStorage.setItem(key, JSON.stringify({ v: 2, size: 6, slots, order: [0, 1, 2, 3], step: 'fill', changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.offMenu.sizes);
  expect(await drawnPops(page)).toEqual(['raspberry:cakepop', 'vanilla:cakepop']);
  expect(JSON.parse((await record(page))!)).toMatchObject({ v: 3, slots: [['raspberry', 'cakepop'], null, null, ['vanilla', 'cakepop'], null, null] });
  // only Classics: back as they were, with the plain restored line
  await page.evaluate((key) => {
    const slots = [['raspberry', 'classic'], ['lemon', 'classic'], null, null, null, null];
    localStorage.setItem(key, JSON.stringify({ v: 2, size: 6, slots, order: [1, 0], step: 'fill', changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  expect(await drawnPops(page)).toEqual(['raspberry:cakepop', 'lemon:cakepop']);
});

test('a version-1 record written by another tab (the three-step flow still open there) comes in migrated, and is kept', async ({
  context,
}) => {
  const t = words('en');
  const a = await context.newPage();
  const b = await context.newPage();
  await openBox(a, 'en');
  await openBox(b, 'en');
  // tab A plays an old tab: it writes the old record; tab B hears the storage event
  await a.evaluate((key) => {
    const slots = ['raspberry', 'lemon', 'lemon', null, null, null];
    localStorage.setItem(key, JSON.stringify({ v: 1, size: 6, slots, order: [0, 1, 2], step: 2, changed: Date.now() }));
  }, SAVED_BOX_KEY);
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(6, 'raspberry', 'lemon', 'lemon'), t));
  // B rewrote it as version 3, and it stays
  await expect.poll(async () => JSON.parse((await record(b)) ?? 'null')?.v).toBe(3);
  expect(JSON.parse((await record(b))!).slots[0]).toEqual(['raspberry', 'cakepop']);
});

test('a record with a flavour no longer on the menu: those pops are gone, the gaps stay, filling', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate(([key, first, third]) => {
    const slots = [['raspberry', first], ['pistachio', 'cakepop'], ['lemon', third], null, null, null];
    localStorage.setItem(key, JSON.stringify({ v: 3, size: 6, slots, order: [0, 1, 2], step: 'done', changed: Date.now() }));
  }, [SAVED_BOX_KEY, disc('raspberry').shape, cakesicle('lemon').shape] as const);
  await page.reload();
  await expect(heading(page)).toHaveText(fillHeading);
  const pops = section(page).locator('.box__stage .boxpic__pop');
  await expect(pops).toHaveCount(2);
  await expect(pops.nth(1)).toHaveAttribute('data-slot', '2');
  // no flavour has left the menu, so the dictionaries can't name "pistachio": the plain restored line (lib/box-text offMenuLine)
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
});

for (const [name, value] of [
  ['garbage', '{not json'],
  ['an unknown version', JSON.stringify({ v: 9, size: 6, slots: [['lemon', 'cakepop'], null, null, null, null, null], order: [0], step: 'fill', changed: 1 })],
  ['an unknown size', JSON.stringify({ v: 3, size: 7, slots: [['lemon', 'cakepop']], order: [0], step: 'fill', changed: 1 })],
  ['a pop shape that isn’t a word', JSON.stringify({ v: 3, size: 6, slots: [['lemon', 'Huge 2'], null, null, null, null, null], order: [0], step: 'fill', changed: 1 })],
] as const) {
  test(`${name}: an empty box of 6, the record deleted, no console error`, async ({ page }) => {
    const errors = await noConsoleErrors(page);
    const t = words('en');
    await openBox(page, 'en');
    await page.evaluate(([key, v]) => localStorage.setItem(key, v), [SAVED_BOX_KEY, value]);
    await page.reload();
    await expect(section(page).locator('.box__steps')).toBeVisible();
    await expect(heading(page)).toHaveText(stepHeading('fill', emptyBox(6), t));
    await expect(slider(page)).toHaveValue('6');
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
  await setSize(page, 8);
  await add(page, 'en', 'lemon');
  await expect(live(page)).toHaveText(popMessage(boxOf(8, 'lemon'), cakePop('lemon'), t, 'en'));
  expect(errors).toEqual([]);
});

test('two tabs share one box: a change in A shows in B at once, B says nothing and never overwrites it @webkit', async ({ context }) => {
  const t = words('en');
  const a = await context.newPage();
  const b = await context.newPage();
  await openBox(a, 'en');
  await openBox(b, 'en');
  await setSize(a, 12);
  await add(a, 'en', 'raspberry');
  // B was on its empty 6: it now has A's box, slider and all, and announces nothing
  const silent = await recordLive(b);
  await add(a, 'en', 'lemon');
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon'), t));
  await expect(slider(b)).toHaveValue('12');
  await add(a, 'en', 'vanilla');
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon', 'vanilla'), t));
  // B's own next change builds on the newest box
  await add(b, 'en', 'caramel');
  await expect(a.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'lemon', 'vanilla', 'caramel'), t));
  const own = popMessage(boxOf(12, 'raspberry', 'lemon', 'vanilla', 'caramel'), cakePop('caramel'), t, 'en');
  expect((await silent()).filter((text) => text !== own)).toEqual([]);
});

test('"Start over" deletes the record', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await add(page, 'en', 'lemon');
  expect(await record(page)).not.toBeNull();
  await page.reload();
  await section(page).getByRole('button', { name: t.box.startOver }).click();
  expect(await record(page)).toBeNull();
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(section(page).locator('.box__stage > .box__note')).toContainText(t.box.live.startedOver);
});
