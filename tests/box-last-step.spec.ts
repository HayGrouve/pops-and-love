import { expect, test, type Page } from '@playwright/test';
import { dayText, priceNoteText } from '../lib/box-text';
import { factsInUse } from '../lib/facts-use';
import { addDays, earliestDay, handoverRules, todayIn, ways } from '../lib/handover';
import { rules } from '../lib/rules';
import { shapeSrc } from '../lib/shape-art';
import { whatsappUrl } from '../lib/site';
import { add, boxOf, cakesicle, disc, heading, openBox, section, seeYourBox, stepButton, toDone, words } from './box-helpers';

/*
 * "Your box", the last step: the day and the way to get it (lib/handover.ts), the send button within reach on a phone, each pop
 * drawn as its shape (docs/adr/0002), and the layout fixes round it. What the owners allow comes from their facts, as the page reads
 * them, so an answer changes what is expected here rather than breaking it.
 */

const locales = ['en', 'bg'] as const;
const allowed = handoverRules(factsInUse());
const summary = (page: Page) => section(page).locator('.box__summary');
const message = async (page: Page) => (await summary(page).textContent()) ?? '';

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
  });

  test.describe(`${locale}: each pop drawn as its shape`, { tag: '@chromium' }, () => {
    test('a disc and a cakesicle lie over their holes on "Your box"; while filling every pop is the round one', async ({ page }) => {
      await openBox(page, locale);
      const pops = [disc('raspberry'), cakesicle('lemon'), 'vanilla', 'vanilla', 'vanilla', 'vanilla'] as const;
      await add(page, locale, ...pops);
      await expect(section(page).locator('.box__stage .boxpic__pop--flat')).toHaveCount(0);
      await seeYourBox(page, locale).click();
      const box = boxOf(6, ...pops);
      for (const [slot, pop] of box.slots.entries()) {
        const drawn = section(page).locator(`.box__done .boxpic__pop[data-slot="${slot}"]`);
        await expect(drawn).toHaveAttribute('data-pop-shape', pop!.shape);
        if (pop!.shape === 'cakepop') await expect(drawn).not.toHaveClass(/boxpic__pop--flat/);
        else await expect(drawn.locator('img')).toHaveAttribute('src', shapeSrc[pop!.shape][pop!.flavour]);
      }
      // no hole's lip over a flat shape
      await expect(section(page).locator('.box__done .boxpic__rim')).toHaveCount(box.slots.filter((pop) => pop?.shape === 'cakepop').length);
    });
  });

  test.describe(`${locale}: on a phone`, { tag: ['@chromium', '@desktop'] }, () => {
    for (const [width, height] of [
      [390, 844],
      [390, 664],
    ]) {
      test(`${width}×${height}: the send button shows after "See your box", the total once before it`, async ({ page }) => {
        await page.setViewportSize({ width, height });
        await openBox(page, locale);
        await toDone(page, locale);
        await expect(heading(page)).toBeFocused();
        await expect(section(page).locator('.box__lead .btn')).toBeInViewport({ ratio: 1 });
        const before = await section(page).evaluate((el) => {
          const send = el.querySelector('.box__lead .btn')!.getBoundingClientRect().top;
          return [...el.querySelectorAll('.box__bigprice, .box__ordertotal')].filter((total) => total.getBoundingClientRect().top < send).length;
        });
        expect(before).toBe(1);
      });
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
