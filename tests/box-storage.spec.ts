import { expect, test, type Page } from '@playwright/test';
import { boxSizes, emptyBox, SMALLEST_BOX, type BoxSize } from '../lib/box';
import { boxLabel, popMessage, stepHeading } from '../lib/box-text';
import { SAVED_BOX_KEY } from '../lib/box-storage';
import { add, asPop, boxOf, copyingButton, fillable, onViber, drawnPops, heading, cakesicle, live, disc, MIDDLE_BOX, openBox, recordLive, section, setSize, slider, toDone, words } from './box-helpers';

/*
 * The saved box in a browser: restore after a reload and in a new tab,
 * expiry on page.clock, bad records, throwing storage, two tabs, "Start over". Desktop Chromium; the two-tab sync also in WebKit
 * (@webkit); restore after a reload also in Firefox and WebKit (@engines). The record's shape and its rules are tested as plain
 * logic in tests/logic/box-storage.spec.ts.
 */

const HOUR = 60 * 60 * 1000;
/** Three flavours made as cake pops, for the old records, which had no others */
const [first, second, third] = (['cocoa', 'oreo', 'funfetti'] as const).map(fillable);
/** A record's empty slots, up to a box of `size` */
const padded = <T,>(size: BoxSize, ...slots: T[]) => [...slots, ...Array<null>(size - slots.length).fill(null)];
const fillHeading = stepHeading('fill', emptyBox(SMALLEST_BOX), words('en'));
const doneHeading = (size: BoxSize) => stepHeading('done', emptyBox(size), words('en'));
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
  await setSize(page, MIDDLE_BOX);
  await add(page, 'en', 'cocoa', cakesicle('oreo'));
  const said = page.waitForFunction(() => document.getElementById('box-live')?.textContent !== '');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue(String(MIDDLE_BOX));
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(MIDDLE_BOX, 'cocoa', cakesicle('oreo')), t));
  await said;
  await expect(live(page)).toHaveText(t.box.restored);
  // Opened afresh (a reload may put back the visitor's own scroll position, as WebKit does), the page stays at the top
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  // the line goes at the first change
  await add(page, 'en', 'funfetti');
  await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
  // or at a size change
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await setSize(page, SMALLEST_BOX);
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
  await add(page, 'en', 'oreo');
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toBeVisible();
  await expect(live(page)).toHaveText(t.box.restored);
  // then one more message, so anything said in between would be in the list
  await add(page, 'en', 'cocoa');
  const then = popMessage(boxOf(SMALLEST_BOX, 'oreo', 'cocoa'), asPop('cocoa'), t, 'en');
  await expect(live(page)).toHaveText(then);
  expect(await page.evaluate(() => (window as unknown as { boxSaid: string[] }).boxSaid)).toEqual([t.box.restored, then]);
});

test('a page without the section keeps the box: the privacy notice and back, the box is restored', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await add(page, 'en', 'oreo');
  await page.goto('/en/privacy');
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/en');
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(SMALLEST_BOX, 'oreo'), t));
});

test('a full box that reached "Your box" opens on it, in a new tab too', async ({ page, context }) => {
  const t = words('en');
  await openBox(page, 'en');
  await toDone(page, 'en');
  const other = await context.newPage();
  await openBox(other, 'en');
  await expect(heading(other)).toHaveText(doneHeading(MIDDLE_BOX));
  await expect(other.locator('.box__note--restored')).toContainText(t.box.restored);
});

test('a box built on /bg reopens correctly on /en', async ({ page }) => {
  const en = words('en');
  await openBox(page, 'bg');
  await add(page, 'bg', 'brownie', disc('redvelvet'));
  await openBox(page, 'en');
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(SMALLEST_BOX, 'brownie', disc('redvelvet')), en));
});

test('expiry on page.clock: gone after 24 h; reading and Send in between don’t restart the clock', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00Z') });
  await openBox(page, 'en');
  await toDone(page, 'en');
  await page.clock.fastForward(23 * HOUR);
  await page.reload();
  await expect(heading(page)).toHaveText(doneHeading(MIDDLE_BOX));
  // Send copies and tries Viber (a failed navigation here); let it settle before the reload
  const viber = onViber && page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
  await copyingButton(page, 'en').click();
  await viber;
  await page.clock.fastForward(HOUR + 60_000);
  await page.reload();
  await expect(section(page).locator('.box__steps')).toBeVisible();
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue(String(SMALLEST_BOX));
  await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
  expect(await record(page)).toBeNull();
});

/** A size the three-step flow had (6, 12 or 24) and that is still sold */
const OLD_BOX = boxSizes.find((size) => size === 12) ?? boxSizes.find((size) => size === 6 || size === 24)!;
const oldTest = OLD_BOX ? test : test.skip;

oldTest('a record from the three-step flow (version 1) comes back, its pops cake pops, on its step, rewritten as version 3', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  const pops = [first, first, second, second, second, third];
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 1, size: slots.length, slots, order: [0, 1, 2, 3, 4, 5], step: 2, changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(OLD_BOX, ...pops)] as const);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(slider(page)).toHaveValue(String(OLD_BOX));
  const box = boxOf(OLD_BOX, ...pops);
  expect(await drawnPops(page)).toEqual(box.slots.flatMap((pop) => (pop ? [`${pop.flavour}:cakepop`] : [])));
  expect(JSON.parse((await record(page))!)).toMatchObject({ v: 3, size: OLD_BOX, step: 'fill', slots: padded(OLD_BOX, ...pops.map((flavour) => [flavour, 'cakepop'])) });
  // a full one that reached step 3 opens on "Your box"
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 1, size: slots.length, slots, order: [...slots.keys()], step: 3, changed: Date.now() }));
  }, [SAVED_BOX_KEY, Array(OLD_BOX).fill(second)] as const);
  await page.reload();
  await expect(heading(page)).toHaveText(doneHeading(OLD_BOX));
});

test('a record from the pop sizes (version 2): a Classic comes back a cake pop; Minis and Larges come out, with their own line', async ({
  page,
}) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 2, size: slots.length, slots, order: [0, 1, 2, 3], step: 'fill', changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(SMALLEST_BOX, [first, 'classic'], [second, 'large'], [second, 'mini'], [third, 'classic'])] as const);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.offMenu.sizes);
  expect(await drawnPops(page)).toEqual([`${first}:cakepop`, `${third}:cakepop`]);
  expect(JSON.parse((await record(page))!)).toMatchObject({ v: 3, slots: padded(SMALLEST_BOX, [first, 'cakepop'], null, null, [third, 'cakepop']) });
  // only Classics: back as they were, with the plain restored line
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 2, size: slots.length, slots, order: [1, 0], step: 'fill', changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(SMALLEST_BOX, [first, 'classic'], [second, 'classic'])] as const);
  await page.reload();
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
  expect(await drawnPops(page)).toEqual([`${first}:cakepop`, `${second}:cakepop`]);
});

oldTest('a version-1 record written by another tab (the three-step flow still open there) comes in migrated, and is kept', async ({
  context,
}) => {
  const t = words('en');
  const a = await context.newPage();
  const b = await context.newPage();
  await openBox(a, 'en');
  await openBox(b, 'en');
  // tab A plays an old tab: it writes the old record; tab B hears the storage event
  await a.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 1, size: slots.length, slots, order: [0, 1, 2], step: 2, changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(OLD_BOX, first, second, second)] as const);
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(OLD_BOX, first, second, second), t));
  // B rewrote it as version 3, and it stays
  await expect.poll(async () => JSON.parse((await record(b)) ?? 'null')?.v).toBe(3);
  expect(JSON.parse((await record(b))!).slots[0]).toEqual([first, 'cakepop']);
});

test('a record with a flavour no longer on the menu: those pops are gone, the gaps stay, filling', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 3, size: slots.length, slots, order: [0, 1, 2], step: 'done', changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(SMALLEST_BOX, ['cocoa', disc('cocoa').shape], ['pistachio', 'cakepop'], ['oreo', cakesicle('oreo').shape])] as const);
  await page.reload();
  await expect(heading(page)).toHaveText(fillHeading);
  const pops = section(page).locator('.box__stage .boxpic__pop');
  await expect(pops).toHaveCount(2);
  await expect(pops.nth(1)).toHaveAttribute('data-slot', '2');
  // no flavour has left the menu, so the dictionaries can't name "pistachio": the plain restored line (lib/box-text offMenuLine)
  await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
});

test('a box saved before the flavours changed (2026-12-11): the old ones come out, named; vanilla stays', async ({ page }) => {
  await openBox(page, 'bg');
  await page.evaluate(([key, slots]) => {
    localStorage.setItem(key, JSON.stringify({ v: 3, size: slots.length, slots, order: [0, 1, 2], step: 'done', changed: Date.now() }));
  }, [SAVED_BOX_KEY, padded(SMALLEST_BOX, ['raspberry', 'cakepop'], ['vanilla', 'disc'], ['lemon', 'cakesicle'])] as const);
  await page.reload();
  await expect(heading(page)).toHaveText(stepHeading('fill', emptyBox(SMALLEST_BOX), words('bg')));
  const pops = section(page).locator('.box__stage .boxpic__pop');
  await expect(pops).toHaveCount(1);
  await expect(pops.first()).toHaveAttribute('data-slot', '1');
  await expect(section(page).locator('.box__note--restored')).toContainText(
    'Малината и Лимонът вече не са в менюто, затова ги извадихме от кутията ти.',
  );
});

for (const [name, value] of [
  ['garbage', '{not json'],
  ['an unknown version', JSON.stringify({ v: 9, size: 6, slots: [['oreo', 'cakepop'], null, null, null, null, null], order: [0], step: 'fill', changed: 1 })],
  ['an unknown size', JSON.stringify({ v: 3, size: 7, slots: [['oreo', 'cakepop']], order: [0], step: 'fill', changed: 1 })],
  ['a pop shape that isn’t a word', JSON.stringify({ v: 3, size: 6, slots: [['oreo', 'Huge 2'], null, null, null, null, null], order: [0], step: 'fill', changed: 1 })],
] as const) {
  test(`${name}: an empty box of the smallest size, the record deleted, no console error`, async ({ page }) => {
    const errors = await noConsoleErrors(page);
    const t = words('en');
    await openBox(page, 'en');
    await page.evaluate(([key, v]) => localStorage.setItem(key, v), [SAVED_BOX_KEY, value]);
    await page.reload();
    await expect(section(page).locator('.box__steps')).toBeVisible();
    await expect(heading(page)).toHaveText(stepHeading('fill', emptyBox(SMALLEST_BOX), t));
    await expect(slider(page)).toHaveValue(String(SMALLEST_BOX));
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
  await setSize(page, boxSizes[1]);
  await add(page, 'en', 'oreo');
  await expect(live(page)).toHaveText(popMessage(boxOf(boxSizes[1], 'oreo'), asPop('oreo'), t, 'en'));
  expect(errors).toEqual([]);
});

test('two tabs share one box: a change in A shows in B at once, B says nothing and never overwrites it @webkit', async ({ context }) => {
  const t = words('en');
  const a = await context.newPage();
  const b = await context.newPage();
  await openBox(a, 'en');
  await openBox(b, 'en');
  await setSize(a, MIDDLE_BOX);
  await add(a, 'en', 'cocoa');
  // B was on its empty box: it now has A's box, slider and all, and announces nothing
  const silent = await recordLive(b);
  await add(a, 'en', 'oreo');
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(MIDDLE_BOX, 'cocoa', 'oreo'), t));
  await expect(slider(b)).toHaveValue(String(MIDDLE_BOX));
  await add(a, 'en', 'funfetti');
  await expect(b.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(MIDDLE_BOX, 'cocoa', 'oreo', 'funfetti'), t));
  // B's own next change builds on the newest box
  await add(b, 'en', 'brownie');
  await expect(a.locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(boxOf(MIDDLE_BOX, 'cocoa', 'oreo', 'funfetti', 'brownie'), t));
  const own = popMessage(boxOf(MIDDLE_BOX, 'cocoa', 'oreo', 'funfetti', 'brownie'), asPop('brownie'), t, 'en');
  expect((await silent()).filter((text) => text !== own)).toEqual([]);
});

test('"Start over" deletes the record', async ({ page }) => {
  const t = words('en');
  await openBox(page, 'en');
  await add(page, 'en', 'oreo');
  expect(await record(page)).not.toBeNull();
  await page.reload();
  await section(page).getByRole('button', { name: t.box.startOver }).click();
  expect(await record(page)).toBeNull();
  await expect(heading(page)).toHaveText(fillHeading);
  await expect(section(page).locator('.box__stage > .box__note')).toContainText(t.box.live.startedOver);
});
