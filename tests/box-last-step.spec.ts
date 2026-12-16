import { expect, test, type Page } from '@playwright/test';
import { SMALLEST_BOX } from '../lib/box';
import { boxSummary, dateNote, dayText, priceNoteText } from '../lib/box-text';
import { factsInUse } from '../lib/facts-use';
import { addDays, earliestDay, handoverRules, isClosed, todayIn, type Handover } from '../lib/handover';
import { formatPrice } from '../lib/prices';
import { rules } from '../lib/rules';
import { shapeSrc } from '../lib/shape-art';
import { viberChatUrl, whatsappUrl } from '../lib/site';
import {
  add,
  atRest,
  boxOf,
  cakesicle,
  copiedLines,
  copyingButton,
  disc,
  filledWith,
  fillWith,
  heading,
  MIDDLE_BOX,
  live,
  onViber,
  openBox,
  savedBeforeLoad,
  section,
  seeYourBox,
  setSize,
  stepButton,
  toDone,
  words,
} from './box-helpers';
import { hydrated, stillFor } from './page-helpers';

/*
 * "Your box", the last step: the day the visitor wants it (lib/handover.ts), the send button within reach on a phone, each pop
 * drawn as its shape (docs/adr/0002), and the layout fixes round it. What the owners allow comes from their facts, as the page reads
 * them, so an answer changes what is expected here rather than breaking it.
 */

const locales = ['en', 'bg'] as const;
const allowed = handoverRules(factsInUse());
const summary = (page: Page) => section(page).locator('.box__summary');
const message = async (page: Page) => (await summary(page).textContent()) ?? '';

/** A MIDDLE_BOX with a disc and a cakesicle on "Your box" (sample-priced shapes, while they are: the mark beside the price) */
async function toDoneWithShapes(page: Page, locale: 'en' | 'bg') {
  await setSize(page, MIDDLE_BOX);
  await add(page, locale, disc('cocoa'), cakesicle('oreo'));
  await fillWith(page, locale, 'funfetti');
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

  test.describe(`${locale}: the day`, { tag: '@engines' }, () => {
    test('picked, it is the message’s last line and in the WhatsApp link; nothing asks, or sends, collect or delivery', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const today = todayIn();
      const date = section(page).locator('#box-date');
      await expect(date).toHaveAttribute('min', earliestDay(today, allowed));
      await expect(date).toHaveAttribute('max', addDays(today, 365));
      await expect(section(page).locator('#box-date-hint')).toHaveText(t.box.finish.orderAhead);
      expect((await message(page)).split('\n').at(-1)).toBe(t.box.summary.date);

      const day = earliestDay(today, allowed);
      await date.fill(day);
      await expect(summary(page)).toContainText(`${t.box.summary.dateIs.replace('{date}', dayText(day, locale))}`);
      expect((await message(page)).split('\n').at(-1)).toBe(t.box.summary.dateIs.replace('{date}', dayText(day, locale)));
      const whatsapp = section(page).locator('.box__done a[href^="https://wa.me"]');
      if (await whatsapp.count()) await expect(whatsapp.first()).toHaveAttribute('href', whatsappUrl(await message(page)));
      // the owners settle how the box is got in the chat: one field, no toggles, no line for it
      await expect(section(page).locator('.box__send .box__field')).toHaveCount(1);
      await expect(section(page).locator('.box__send .box__field button')).toHaveCount(0);
      expect(await message(page)).not.toMatch(/collect|deliver|получаване|вземане|доставк/i);
    });

    test('the empty field says "Choose a day" and shows none of its own text, but its calendar icon; a picked day shows instead', async ({ page, browserName }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const date = section(page).locator('#box-date');
      const empty = section(page).locator('.box__dateempty');
      await expect(empty).toBeVisible();
      await expect(empty).toHaveText(t.box.handover.choose);
      await expect(date).toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)');
      // Firefox draws the calendar icon in the field's colour
      if (browserName === 'firefox') await expect(date).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
      // being typed in, the field's own parts show and the words go
      await date.focus();
      await expect(empty).toBeHidden();
      await date.fill(earliestDay(todayIn(), allowed));
      await date.blur();
      await expect(empty).toBeHidden();
      await expect(date).not.toHaveCSS('-webkit-text-fill-color', 'rgba(0, 0, 0, 0)');
    });

    test('a day too soon says the earliest, and the message leaves the date blank', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const today = todayIn();
      await section(page).locator('#box-date').fill(addDays(today, rules.leadDays - 1));
      const hint = section(page).locator('#box-date-hint');
      await expect(hint).toHaveText(`${t.box.handover.early.replace('{date}', dayText(earliestDay(today, allowed), locale, false))} ${t.box.handover.leftOut}`);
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
    await expect(section(page).locator('#box-date-hint')).toHaveText(`${t.box.handover.format.replace('{example}', earliestDay(today, allowed))} ${t.box.handover.leftOutTyped}`);
    await expect(section(page).locator('#box-date')).toHaveAttribute('aria-invalid', 'true');
    expect((await message(page)).split('\n')).toContain(t.box.summary.date);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('pops-box')!).date)).toBeUndefined();
  });

  test.describe(`${locale}: Copy and Send`, { tag: '@desktop' }, () => {
    test('send the day picked, the same text as on the screen', async ({ page, context }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await openBox(page, locale);
      const box = await toDone(page, locale);
      const handover: Handover = { date: earliestDay(todayIn(), allowed) };
      await section(page).locator('#box-date').fill(handover.date!);
      const text = boxSummary(box, t, locale, undefined, { handover: { handover, rules: allowed } })!;
      expect(text).toContain(t.box.summary.dateIs.replace('{date}', dayText(handover.date!, locale)));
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
    test('a reload opens "Your box" with the day still picked', async ({ page }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      const day = earliestDay(todayIn(), allowed);
      await section(page).locator('#box-date').fill(day);
      await page.reload();
      await expect(section(page).locator('#box-date')).toHaveValue(day);
    });

    test('a box saved while "Your box" still asked collect or delivery opens on "Your box" with its day, and sends no way', async ({ page }) => {
      await openBox(page, locale);
      const box = await toDone(page, locale);
      const day = earliestDay(todayIn(), allowed);
      await section(page).locator('#box-date').fill(day);
      // as the site before 2026-12-13 left it: the same record, with the way picked
      await page.evaluate(() => {
        const record = JSON.parse(localStorage.getItem('pops-box')!);
        localStorage.setItem('pops-box', JSON.stringify({ ...record, way: 'delivery' }));
      });
      await page.reload();
      await expect(section(page).locator('.box__done')).toBeVisible();
      await expect(section(page).locator('#box-date')).toHaveValue(day);
      await expect(summary(page)).toHaveText(boxSummary(box, t, locale, undefined, { handover: { handover: { date: day }, rules: allowed } })!);
      expect(await message(page)).not.toMatch(/collect|deliver|получаване|вземане|доставк/i);
    });

    test('"Start over" in another tab takes the day with the box', async ({ page, context }) => {
      await openBox(page, locale);
      await toDone(page, locale);
      await section(page).locator('#box-date').fill(earliestDay(todayIn(), allowed));
      const other = await context.newPage();
      await openBox(other, locale);
      await expect(section(other).locator('#box-date')).toHaveValue(earliestDay(todayIn(), allowed));
      await section(other).getByRole('button', { name: t.box.startOver, exact: true }).click();
      // this tab follows: an empty box to fill, and nothing picked when it is full again
      await expect(section(page).locator('.box__fill')).toBeVisible();
      await fillWith(page, locale, 'oreo');
      await seeYourBox(page, locale).click();
      await expect(section(page).locator('#box-date')).toHaveValue('');
      expect((await message(page)).split('\n')).toContain(t.box.summary.date);
    });
  });

  test.describe(`${locale}: a day picked in time, then the page left open until it is too soon`, { tag: '@chromium' }, () => {
    /** "Your box" with the earliest day picked, two days ago; what the date's note says now, and every Viber chat opened */
    async function leftOpen(page: Page) {
      const opened: string[] = [];
      page.on('request', (request) => request.url().startsWith('viber:') && opened.push(request.url()));
      const start = Date.now();
      await page.clock.install({ time: start });
      await openBox(page, locale);
      await toDone(page, locale);
      const picked = earliestDay(todayIn(start), allowed);
      await section(page).locator('#box-date').fill(picked);
      await expect(section(page).locator('#box-date-hint')).toHaveText(t.box.finish.orderAhead);
      const later = start + 2 * 24 * 3600_000;
      await page.clock.setSystemTime(later);
      const note = dateNote({ handover: { date: picked }, rules: allowed, today: todayIn(later) }, t, locale)!;
      return { note, opened, picked };
    }
    const hint = (page: Page) => section(page).locator('#box-date-hint');
    const said = (page: Page) => section(page).locator('.box__said p');

    test('back in front, it says so before anything is pressed, on screen and aloud', async ({ page }) => {
      const { note } = await leftOpen(page);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(hint(page)).toHaveText(note);
      await page.clock.runFor(500);
      await expect(live(page)).toHaveText(note);
      expect((await message(page)).split('\n').at(-1)).toBe(t.box.summary.date);
    });

    test('never out of sight: the first press says so and sends nothing, the next one sends without a date', async ({ page }) => {
      const { note, opened } = await leftOpen(page);
      await copyingButton(page, locale).click();
      await expect(said(page)).toHaveText([t.box.finish.dayGone]);
      await expect(hint(page)).toHaveText(note);
      await page.clock.runFor(1500);
      await expect(live(page)).toHaveText(t.box.finish.dayGone);
      expect(opened).toEqual([]);
      await copyingButton(page, locale).click();
      await expect(said(page)).toHaveText(copiedLines(locale));
      if (onViber) await expect.poll(() => opened).toEqual([viberChatUrl(await message(page))]);
    });

    test('WhatsApp and Copy wait the same way, and another day picked clears it', async ({ page, context }) => {
      const { note, picked } = await leftOpen(page);
      const whatsapp = section(page).locator('.box__alt a[href^="https://wa.me/"]');
      await whatsapp.click();
      await expect(said(page)).toHaveText([t.box.finish.dayGone]);
      await expect(hint(page)).toHaveText(note);
      expect(context.pages()).toHaveLength(1);
      expect(decodeURIComponent((await whatsapp.getAttribute('href'))!)).not.toContain(dayText(picked, locale));
      await section(page).locator('#box-date').fill(earliestDay(addDays(todayIn(Date.now() + 2 * 24 * 3600_000), 7), allowed));
      await expect(said(page)).toHaveCount(0);
      await expect(hint(page)).toHaveText(t.box.finish.orderAhead);
      await page.clock.setSystemTime(Date.now() + 14 * 24 * 3600_000);
      await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
      await expect(said(page)).toHaveText([t.box.finish.dayGone]);
      // the next press opens the chat, and the note goes: it would ask for yet another press, and so for a second order
      await context.route('https://wa.me/**', (route) => route.fulfill({ body: '' }));
      const chat = context.waitForEvent('page');
      await whatsapp.click();
      await (await chat).close();
      await expect(said(page)).toHaveCount(0);
    });
  });

  // with every answer in (@sample, a build with the made-up answers): a lead day that falls on a closed day moves the earliest on
  test(`${locale}: the earliest day skips the days the bakery is closed`, { tag: ['@sample', '@chromium'] }, async ({ page }) => {
    let today = todayIn();
    for (let i = 0; i < 7 && allowed.closedWeekdays.length > 0 && !isClosed(addDays(today, rules.leadDays), allowed); i++) today = addDays(today, 1);
    await page.clock.install({ time: new Date(`${today}T09:00:00Z`) });
    await openBox(page, locale);
    await toDone(page, locale);
    const earliest = earliestDay(today, allowed);
    await expect(section(page).locator('#box-date')).toHaveAttribute('min', earliest);
    const lead = addDays(today, rules.leadDays);
    if (isClosed(lead, allowed)) {
      expect(earliest > lead).toBe(true);
      await section(page).locator('#box-date').fill(lead);
      await expect(section(page).locator('#box-date-hint')).toHaveText(`${t.box.handover.closed} ${t.box.handover.leftOut}`);
    } else expect(earliest).toBe(lead);
  });

  test.describe(`${locale}: each pop drawn as its shape`, { tag: '@chromium' }, () => {
    test('a disc and a cakesicle lie over their holes on "Your box"; while filling every pop is the round one', async ({ page }) => {
      await openBox(page, locale);
      await add(page, locale, disc('cocoa'), cakesicle('oreo'));
      await fillWith(page, locale, 'funfetti');
      await expect(section(page).locator('.box__stage .boxpic__pop--flat')).toHaveCount(0);
      await seeYourBox(page, locale).click();
      const box = filledWith(boxOf(SMALLEST_BOX, disc('cocoa'), cakesicle('oreo')), 'funfetti');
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

    test('390px: the day’s label keeps to one line', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await openBox(page, locale);
      await toDone(page, locale);
      const labels = await section(page)
        .locator('.box__field > label')
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)));
      expect(labels).toHaveLength(1);
      for (const lines of labels) expect(lines).toBeLessThan(1.5);
    });

    for (const height of [664, 844]) {
      test(`390×${height}: what Send did comes into view under the buttons`, async ({ page }) => {
        await page.clock.install();
        await page.setViewportSize({ width: 390, height });
        await openBox(page, locale);
        await toDone(page, locale);
        await copyingButton(page, locale).click();
        const said = section(page).locator('.box__said');
        await expect(said.locator('p')).toHaveText(copiedLines(locale));
        await page.clock.runFor(500);
        await page.clock.resume();
        const { top, bottom } = await atRest(said);
        expect(top).toBeGreaterThanOrEqual(0);
        expect(bottom).toBeLessThanOrEqual(height);
      });
    }

    // some browsers leave the copy waiting (lib/copy-text.ts CLIPBOARD_MS): by then the visitor may have scrolled on, and stays there
    test('390×664: a visitor who scrolls away while the text is being copied is left there when the note comes', async ({ page }) => {
      await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => new Promise(() => {}) } }));
      await page.setViewportSize({ width: 390, height: 664 });
      await openBox(page, locale);
      await toDone(page, locale);
      await page.mouse.move(195, 300);
      await copyingButton(page, locale).click();
      await page.mouse.wheel(0, -400);
      const said = section(page).locator('.box__said');
      await expect(said.locator('p')).toHaveText(copiedLines(locale));
      await stillFor(page, 30);
      expect(await said.evaluate((el) => el.getBoundingClientRect().bottom)).toBeGreaterThan(664);
    });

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

    test(`${locale}: ${width}×${height}, coming back to such a box on "Your box": the send button on the first screen, with the restored line`, { tag: '@engines' }, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await savedBeforeLoad(page, filledWith(boxOf(MIDDLE_BOX, disc('cocoa'), cakesicle('oreo')), 'funfetti'), 'done');
      await page.goto(`/${locale}#box`);
      await expect(section(page).locator('.box__done [data-note="restored"]')).toBeVisible();
      await sendAtRestOnScreen(page, height);
    });
  }

  /* The builder's prices are lib/rules.ts's whatever FACTS says, so the price is written into the tab: one over €100, and a stand-in
     wider than half the row, which only a tab that takes what it needs keeps on one line */
  test(`${locale}: 381 to 400px, with a price over €100 each step tab keeps its one line, on one row`, { tag: ['@engines', '@desktop'] }, async ({ page }) => {
    await page.setViewportSize({ width: 381, height: 800 });
    await openBox(page, locale);
    for (const [width, price] of [381, 390, 400].flatMap((w) => [10560, 111110560].map((p) => [w, formatPrice(p, locale)] as const))) {
      await page.setViewportSize({ width, height: 800 });
      const tabs = await section(page)
        .locator('.box__steps')
        .evaluate((nav, price) => {
          const [first, last] = nav.querySelectorAll('li');
          first.querySelector('small')!.textContent = '24/24';
          last.querySelector('small')!.textContent = price;
          const row = nav.querySelector('ol')!.getBoundingClientRect();
          return [first, last].map((li) => {
            const style = getComputedStyle(li);
            // each part's own box, or its words where a squeezed part lets them run out of it
            const parts = [...li.children].map((child) => {
              const words = document.createRange();
              words.selectNodeContents(child);
              return Math.max(child.getBoundingClientRect().width, words.getBoundingClientRect().width);
            });
            const need = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parts.reduce((a, b) => a + b) + parseFloat(style.columnGap) * (parts.length - 1);
            const { top, right, width, height } = li.getBoundingClientRect();
            return { need, width, top, height, out: right - row.right };
          });
        }, price);
      for (const tab of tabs) {
        expect(tab.need, `${width}px, ${price}`).toBeLessThanOrEqual(tab.width + 0.05);
        expect(tab.height, `${width}px`).toBeLessThanOrEqual(44.5);
        expect(tab.out, `${width}px`).toBeLessThanOrEqual(0.5);
      }
      expect(tabs[0].top).toBe(tabs[1].top);
    }
  });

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

  // the glide carries the pill under a mouse resting on the nav link: no hint, so nothing moves when the visitor scrolls on
  test(`${locale}: 480px, the step bar landed under a mouse that clicked the nav: no hint, and a scroll moves nothing but the page`, { tag: ['@engines', '@desktop'] }, async ({ page }) => {
    await page.setViewportSize({ width: 480, height: 800 });
    await page.goto(`/${locale}`);
    await hydrated(page);
    // every picture in: the craft section above measures itself again as they arrive
    await page.waitForLoadState('networkidle');
    const link = (await page.locator('.nav__actions a[href$="#box"]').boundingBox())!;
    await page.mouse.click(link.x + link.width / 2, link.y + link.height / 2);
    await expect(heading(page)).toBeFocused();
    await stillFor(page, 30);
    const under = await stepButton(page, 2).evaluate((button, [x, y]) => button.closest('li')!.contains(document.elementFromPoint(x, y)), [link.x + link.width / 2, link.y + link.height / 2]);
    expect(under, 'the pill under the mouse').toBe(true);
    await expect(section(page).locator('.box__hint')).toBeHidden();
    const where = () => section(page).evaluate((el) => ['.box__steps', '#box-title', '.box__fill'].map((sel) => el.querySelector(sel)!.getBoundingClientRect().top + scrollY));
    const was = await where();
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 40);
      await page.mouse.move(link.x + link.width / 2 + (i % 2), link.y + link.height / 2);
    }
    await stillFor(page, 30);
    await page.waitForTimeout(400);
    expect(await where()).toEqual(was);
  });

  test(`${locale}: the price note never calls a sample price final`, { tag: '@chromium' }, async ({ page }) => {
    await openBox(page, locale);
    await expect(section(page).locator('.box__fill .box__pricenote')).toHaveText(priceNoteText(t));
    const samples = Object.values(rules.prices).some((shapes) => Object.values(shapes).some((price) => price.placeholder));
    if (samples) await expect(section(page).locator('.box__fill .box__pricenote')).not.toContainText(locale === 'bg' ? 'крайни' : /final/i);
  });
}
