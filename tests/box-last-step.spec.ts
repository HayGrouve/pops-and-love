import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_BOX } from '../lib/box';
import { boxSummary, dayText, priceNoteText } from '../lib/box-text';
import { factsInUse } from '../lib/facts-use';
import { addDays, earliestDay, handoverRules, isClosed, todayIn, ways, type Handover } from '../lib/handover';
import { rules } from '../lib/rules';
import { shapeSrc } from '../lib/shape-art';
import { viberChatUrl, whatsappUrl } from '../lib/site';
import {
  add,
  atRest,
  boxOf,
  cakesicle,
  copyingButton,
  disc,
  filledWith,
  fillWith,
  heading,
  MIDDLE_BOX,
  onViber,
  openBox,
  section,
  seeYourBox,
  setSize,
  stepButton,
  toDone,
  words,
} from './box-helpers';

/*
 * "Your box", the last step: the day and the way to get it (lib/handover.ts), the send button within reach on a phone, each pop
 * drawn as its shape (docs/adr/0002), and the layout fixes round it. What the owners allow comes from their facts, as the page reads
 * them, so an answer changes what is expected here rather than breaking it.
 */

const locales = ['en', 'bg'] as const;
const allowed = handoverRules(factsInUse());
const summary = (page: Page) => section(page).locator('.box__summary');
const message = async (page: Page) => (await summary(page).textContent()) ?? '';
/** The way to pick in a test: Collect, while there is a choice */
const choice = allowed.ways.length > 1 ? ways[0] : null;

/** A MIDDLE_BOX with a disc and a cakesicle on "Your box" (sample-priced shapes, while they are: the mark beside the price) */
async function toDoneWithShapes(page: Page, locale: 'en' | 'bg') {
  await setSize(page, MIDDLE_BOX);
  await add(page, locale, disc('raspberry'), cakesicle('lemon'));
  await fillWith(page, locale, 'vanilla');
  await seeYourBox(page, locale).click();
  await expect(section(page).locator('.box__done')).toBeVisible();
}

/** The send button wholly on screen once the page has stopped scrolling (it can pass the screen on the way) */
async function sendAtRestOnScreen(page: Page, height: number) {
  const { top, bottom } = await atRest(section(page).locator('.box__lead .btn'));
  expect(top).toBeGreaterThanOrEqual(0);
  expect(bottom).toBeLessThanOrEqual(height);
}

for (const locale of locales) {
  const t = words(locale);

  test.describe(`${locale}: the day and the way`, { tag: '@engines' }, () => {
    test('picked, they are in the message and the WhatsApp link, and a second press takes the way back', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const today = todayIn();
      const date = section(page).locator('#box-date');
      await expect(date).toHaveAttribute('min', earliestDay(today, allowed, null));
      await expect(date).toHaveAttribute('max', addDays(today, 365));
      await expect(section(page).locator('#box-date-hint')).toHaveText(t.box.finish.orderAhead);
      expect(await message(page)).toContain(`${t.box.summary.date}`);

      const day = earliestDay(today, allowed, null);
      await date.fill(day);
      await expect(summary(page)).toContainText(`${t.box.summary.dateIs.replace('{date}', dayText(day, locale))}`);
      if (allowed.ways.length < 2) return;
      const pickup = section(page).getByRole('button', { name: t.box.handover.ways.pickup, exact: true });
      await pickup.click();
      await expect(pickup).toHaveAttribute('aria-pressed', 'true');
      await expect(summary(page)).toContainText(t.box.summary.ways.pickup);
      const whatsapp = section(page).locator('.box__done a[href^="https://wa.me"]');
      if (await whatsapp.count()) await expect(whatsapp.first()).toHaveAttribute('href', whatsappUrl(await message(page)));
      await pickup.click();
      await expect(pickup).toHaveAttribute('aria-pressed', 'false');
      await expect(summary(page)).toContainText(t.box.summary.way);
    });

    test('the empty field says "Choose a day" and shows none of its own text; a picked day shows instead', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const date = section(page).locator('#box-date');
      const empty = section(page).locator('.box__dateempty');
      await expect(empty).toBeVisible();
      await expect(empty).toHaveText(t.box.handover.choose);
      await expect(date).toHaveCSS('color', 'rgba(0, 0, 0, 0)');
      // being typed in, the field's own parts show and the words go
      await date.focus();
      await expect(empty).toBeHidden();
      await date.fill(earliestDay(todayIn(), allowed, null));
      await date.blur();
      await expect(empty).toBeHidden();
      await expect(date).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
    });

    test('a day too soon says the earliest, and the message leaves the date blank', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const today = todayIn();
      await section(page).locator('#box-date').fill(addDays(today, rules.leadDays - 1));
      const hint = section(page).locator('#box-date-hint');
      await expect(hint).toHaveText(t.box.handover.early.replace('{date}', dayText(earliestDay(today, allowed, null), locale, false)));
      await expect(section(page).locator('#box-date')).toHaveAttribute('aria-invalid', 'true');
      expect((await message(page)).split('\n')).toContain(t.box.summary.date);
    });
  });

  test(`${locale}: typed where the browser has no date picker, anything but a day is a format note, and never sent or saved`, { tag: '@chromium' }, async ({ page }) => {
    await openBox(page, locale);
    await toDone(page, locale);
    // the field as such a browser has it: plain text
    await section(page).locator('#box-date').evaluate((el) => ((el as HTMLInputElement).type = 'text'));
    await section(page).locator('#box-date').fill('13/12/2026');
    const today = todayIn();
    await expect(section(page).locator('#box-date-hint')).toHaveText(t.box.handover.format.replace('{example}', earliestDay(today, allowed, null)));
    await expect(section(page).locator('#box-date')).toHaveAttribute('aria-invalid', 'true');
    expect((await message(page)).split('\n')).toContain(t.box.summary.date);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pops-box')!).date)).toBeUndefined();
  });

  test.describe(`${locale}: Copy and Send`, { tag: '@desktop' }, () => {
    test('send the day and the way picked, the same text as on the screen', async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await openBox(page, locale);
      const box = await toDone(page, locale);
      const handover: Handover = { date: earliestDay(todayIn(), allowed, choice), way: choice };
      await section(page).locator('#box-date').fill(handover.date!);
      if (choice) await section(page).getByRole('button', { name: t.box.handover.ways[choice], exact: true }).click();
      const text = boxSummary(box, t, locale, undefined, { handover: { handover, rules: allowed } })!;
      expect(text).toContain(t.box.summary.dateIs.replace('{date}', dayText(handover.date!, locale)));
      if (choice) expect(text).toContain(t.box.summary.ways[choice]);
      await expect(summary(page)).toHaveText(text);
      const viber = onViber && page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
      await copyingButton(page, locale).click();
      if (viber) expect((await viber).url()).toBe(viberChatUrl(text));
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(text);
      await page.evaluate(() => navigator.clipboard.writeText(''));
      await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
      await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);
    });
  });

  test.describe(`${locale}: remembered with the box`, { tag: '@desktop' }, () => {
    test('a reload opens "Your box" with the day and the way still picked', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const day = earliestDay(todayIn(), allowed, null);
      await section(page).locator('#box-date').fill(day);
      const way = allowed.ways.length > 1 ? ways[1] : null;
      if (way) await section(page).getByRole('button', { name: t.box.handover.ways[way], exact: true }).click();
      await page.reload();
      await expect(section(page).locator('#box-date')).toHaveValue(day);
      if (way) await expect(section(page).getByRole('button', { name: t.box.handover.ways[way], exact: true })).toHaveAttribute('aria-pressed', 'true');
    });

    test('"Start over" in another tab takes the day and the way with the box', async ({ page, context }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      await section(page).locator('#box-date').fill(earliestDay(todayIn(), allowed, null));
      if (choice) await section(page).getByRole('button', { name: t.box.handover.ways[choice], exact: true }).click();
      const other = await context.newPage();
      await openBox(other, locale);
      await expect(section(other).locator('#box-date')).toHaveValue(earliestDay(todayIn(), allowed, null));
      await section(other).getByRole('button', { name: t.box.startOver, exact: true }).click();
      // this tab follows: an empty box to fill, and nothing picked when it is full again
      await expect(section(page).locator('.box__fill')).toBeVisible();
      await fillWith(page, locale, 'lemon');
      await seeYourBox(page, locale).click();
      await expect(section(page).locator('#box-date')).toHaveValue('');
      expect((await message(page)).split('\n')).toContain(t.box.summary.date);
    });
  });

  // with every answer in (@sample, a build with the made-up answers): a lead day that falls on a closed day moves the earliest on
  test(`${locale}: the earliest day skips the days the bakery is closed`, { tag: ['@sample', '@chromium'] }, async ({ page }) => {
    let today = todayIn();
    for (let i = 0; i < 7 && allowed.closedWeekdays.length > 0 && !isClosed(addDays(today, rules.leadDays), allowed, null); i++) today = addDays(today, 1);
    await page.clock.install({ time: new Date(`${today}T09:00:00Z`) });
    await openBox(page, locale);
    await toDone(page, locale);
    const earliest = earliestDay(today, allowed, null);
    await expect(section(page).locator('#box-date')).toHaveAttribute('min', earliest);
    const lead = addDays(today, rules.leadDays);
    if (isClosed(lead, allowed, null)) {
      expect(earliest > lead).toBe(true);
      await section(page).locator('#box-date').fill(lead);
      await expect(section(page).locator('#box-date-hint')).toHaveText(t.box.handover.closed);
    } else expect(earliest).toBe(lead);
  });

  test.describe(`${locale}: each pop drawn as its shape`, { tag: '@chromium' }, () => {
    test('a disc and a cakesicle lie over their holes on "Your box"; while filling every pop is the round one', async ({ page }) => {
      await openBox(page, locale);
      await add(page, locale, disc('raspberry'), cakesicle('lemon'));
      await fillWith(page, locale, 'vanilla');
      await expect(section(page).locator('.box__stage .boxpic__pop--flat')).toHaveCount(0);
      await seeYourBox(page, locale).click();
      const box = filledWith(boxOf(SMALLEST_BOX, disc('raspberry'), cakesicle('lemon')), 'vanilla');
      for (const [slot, pop] of box.slots.entries()) {
        const drawn = section(page).locator(`.box__done .boxpic__pop[data-slot="${slot}"]`);
        await expect(drawn).toHaveAttribute('data-pop-shape', pop!.shape);
        if (pop!.shape === 'cakepop') await expect(drawn).not.toHaveClass(/boxpic__pop--flat/);
        else {
          await expect(drawn.locator('img')).toHaveAttribute('src', shapeSrc[pop!.shape][pop!.flavour]);
          // the picture clipped to the head: a disc's round edge, a cakesicle's stick cut off
          await expect(drawn.locator('img')).toHaveCSS('clip-path', pop!.shape === 'disc' ? /^circle\(/ : /^inset\(0px 0px \d/);
        }
      }
      // no hole's lip over a flat shape
      await expect(section(page).locator('.box__done .boxpic__rim')).toHaveCount(box.slots.filter((pop) => pop?.shape === 'cakepop').length);
    });
  });

  test.describe(`${locale}: on a phone`, { tag: ['@chromium', '@desktop'] }, () => {
    for (const [width, height] of [
      [390, 844],
      [390, 664],
      [320, 640],
    ]) {
      for (const shapes of [false, true]) {
        test(`${width}×${height}, ${shapes ? 'a disc and a cakesicle' : 'cake pops'}: the send button shows after "See your box", the total once before it`, async ({ page }) => {
          await page.setViewportSize({ width, height });
          await openBox(page, locale);
          if (shapes) await toDoneWithShapes(page, locale);
          else await toDone(page, locale);
          await expect(heading(page)).toBeFocused();
          await sendAtRestOnScreen(page, height);
          const before = await section(page).evaluate((el) => {
            const send = el.querySelector('.box__lead .btn')!.getBoundingClientRect().top;
            return [...el.querySelectorAll('.box__bigprice, .box__ordertotal')].filter((total) => total.getBoundingClientRect().top < send).length;
          });
          expect(before).toBe(1);
        });
      }
    }

    test('390×664: landing on #box shows the open flavour’s steppers', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 664 });
      await page.goto(`/${locale}#box`);
      await expect(section(page).locator('.box__steps')).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await expect.poll(() => section(page).locator('.box__flavour.is-open .box__count').first().evaluate((el) => el.getBoundingClientRect().top)).toBeLessThanOrEqual(620);
    });

    test('320×640: the price line fits its column', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await openBox(page, locale);
      const [line, column] = await Promise.all([
        section(page).locator('.box__stage .box__tallyline').evaluate((el) => el.getBoundingClientRect().right),
        section(page).locator('.box__stage').evaluate((el) => el.getBoundingClientRect().right),
      ]);
      expect(line).toBeLessThanOrEqual(column + 0.5);
    });

    for (const width of [320, 390, 768]) {
      test(`${width}px: the price note leaves no word alone on its last line`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openBox(page, locale);
        const tops = await section(page)
          .locator('.box__fill .box__pricenote')
          .evaluate((el) => {
            const text = el.firstChild as Text;
            const words = [...text.data.matchAll(/\S+/g)];
            const top = (match: RegExpMatchArray) => {
              const range = document.createRange();
              range.setStart(text, match.index!);
              range.setEnd(text, match.index! + match[0].length);
              return Math.round(range.getBoundingClientRect().top);
            };
            return [top(words.at(-2)!), top(words.at(-1)!)];
          });
        expect(tops[0]).toBe(tops[1]);
      });
    }
  });

  // the tightest of them in every engine, which lay the page out a little differently (WebKit's „Твоята кутия“ is 10px wider)
  for (const [width, height] of [
    [390, 664],
    [320, 640],
  ]) {
    test(`${locale}: ${width}×${height}, a disc and a cakesicle: the send button on the first screen of "Your box"`, { tag: '@engines' }, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await openBox(page, locale);
      await toDoneWithShapes(page, locale);
      await sendAtRestOnScreen(page, height);
    });
  }

  test.describe(`${locale}: the step bar's hint`, { tag: ['@chromium', '@desktop'] }, () => {
    for (const width of [390, 1024, 1440]) {
      test(`${width}px: it lays over the page and moves nothing`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openBox(page, locale);
        // against the pills: hovering scrolls the pill into view
        const top = () => section(page).evaluate((el) => el.querySelector('#box-title')!.getBoundingClientRect().top - el.querySelector('.box__steps ol')!.getBoundingClientRect().top);
        const was = await top();
        await stepButton(page, 2).hover();
        await expect(section(page).locator('.box__hint')).toBeVisible();
        expect(Math.abs((await top()) - was)).toBeLessThan(0.5);
      });
    }
  });

  test(`${locale}: the price note never calls a sample price final`, { tag: '@chromium' }, async ({ page }) => {
    await openBox(page, locale);
    await expect(section(page).locator('.box__fill .box__pricenote')).toHaveText(priceNoteText(t));
    const samples = Object.values(rules.prices).some((shapes) => Object.values(shapes).some((price) => price.placeholder));
    if (samples) await expect(section(page).locator('.box__fill .box__pricenote')).not.toContainText(locale === 'bg' ? 'крайни' : /final/i);
  });
}
