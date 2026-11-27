import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { FlavourId } from '../dictionaries';
import { flavourIds } from '../dictionaries';
import { boxSizes, mixRest, takeOutFlavour, changeSize, type BoxSize } from '../lib/box';
import { boxArt, popSrc } from '../lib/box-art';
import {
  boxFullNote,
  boxLabel,
  boxSummary,
  didntOpenNote,
  popMessage,
  priceFlash,
  priceNoteText,
  sizeCard,
  sizeDownNote,
  sizeUpButton,
  tally,
  toGoLabel,
} from '../lib/box-text';
import type { Locale } from '../lib/i18n';
import { prices } from '../lib/prices';
import { telUrl, viberChatUrl, whatsappUrl } from '../lib/site';
import {
  add,
  boxOf,
  choose,
  escape,
  filledWith,
  fillWith,
  heading,
  live,
  minus,
  openBox,
  plus,
  section,
  seeYourBox,
  sizeButton,
  stepButton,
  toStep3,
  words,
} from './box-helpers';

/*
 * Create your box, the flow (#25 flow C with #27's rules and the build spec's rulings), on the sample build (issue #31,
 * box-flow.spec.ts). Desktop Chromium runs everything; the phone what its width changes (rules that don't depend on it are @desktop,
 * #31's first cut for the CI budget); Firefox and WebKit only the @engines happy paths.
 * Strings come from the dictionaries through lib/box-text; boxes are built with lib/box.
 */

const tallyText = (page: Page) => section(page).locator('.box__stage .box__tallytext');

test.describe('step 1', { tag: '@desktop' }, () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: three cards with their from-prices, nothing preselected, a card goes to step 2`, async ({ page }) => {
      const t = words(locale);
      await openBox(page, locale);
      const group = section(page).getByRole('group', { name: t.box.sizeGroup });
      await expect(group.getByRole('button')).toHaveCount(3);
      for (const size of boxSizes) {
        const card = sizeCard(size, t, locale);
        await expect(sizeButton(page, locale, size)).toContainText(card.price);
        await expect(sizeButton(page, locale, size)).not.toHaveAttribute('aria-current');
      }
      // from €15.00 / €30.00 / €60.00 (bg: от 15,00 € …)
      expect(sizeCard(6, t, locale).price).toBe(locale === 'en' ? 'from €15.00' : 'от 15,00 €');
      await expect(section(page).locator('.box__pricenote')).toHaveText(priceNoteText(prices.confirmed ? 'live' : 'sample', t)!);
      await sizeButton(page, locale, 12).click();
      await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
    });
  }
});

test.describe('filling', () => {
  test('+, a row tap, a slot tap and − ; the tally and the price flash', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    // empty: the size card's text (spec ruling 7)
    await expect(tallyText(page)).toHaveText(tally(boxOf(12), t, 'en'));

    await add(page, 'en', 'raspberry');
    let box = boxOf(12, 'raspberry');
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    const flash = section(page).locator('.box__stage .box__flash');
    await expect(flash).toHaveText(priceFlash(290, 'en')!);
    await expect(flash).toHaveAttribute('aria-hidden', 'true');

    // a tap on the row (not on its buttons) adds one
    await section(page).locator('.box__flavour').nth(flavourIds.indexOf('lemon')).locator('.box__name').click();
    box = boxOf(12, 'raspberry', 'lemon');
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    await add(page, 'en', 'lemon', 'vanilla');
    box = boxOf(12, 'raspberry', 'lemon', 'lemon', 'vanilla');
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(4);

    // − takes out that flavour's newest pop (slot 2), leaving a gap
    await minus(page, 'en', 'lemon').click();
    box = takeOutFlavour(box, 'lemon');
    await expect(flash).toHaveText(priceFlash(-250, 'en')!);
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="2"]')).toHaveCount(0);
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(box, t));

    // a tap on a pop takes out that slot's pop
    await tapSlot(page, 12, 0);
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="0"]')).toHaveCount(0);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(2);

    // the next pop fills the first gap: nothing reshuffles
    await add(page, 'en', 'caramel');
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="0"]')).toHaveAttribute('data-flavour', 'caramel');
  });

  test('a shortcut gives one flash for the whole change', { tag: '@desktop' }, async ({ page }) => {
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'raspberry');
    await fillWith(page, 'en', 'vanilla');
    await expect(section(page).locator('.box__stage .box__flash')).toHaveText(priceFlash(5 * 250, 'en')!);
  });
});

test.describe('a full box', () => {
  test('"See your box" becomes active; + shows the box-full note after its row; "Make it a box of 24" keeps every pop', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    const go = section(page).locator('.box__go');
    await expect(go).toHaveAttribute('aria-disabled', 'true');
    await expect(go).toHaveText(toGoLabel(boxOf(12), t));
    await fillWith(page, 'en', 'raspberry');
    await expect(go).not.toHaveAttribute('aria-disabled');
    await expect(go).toHaveText(t.box.seeYourBox);

    const full = filledWith(boxOf(12), 'raspberry');
    // + on a full box looks inactive (aria-disabled) but still answers: force past Playwright's own "enabled" check
    await plus(page, 'en', 'lemon').click({ force: true });
    await expect(plus(page, 'en', 'lemon')).toBeFocused();
    const lemonRow = section(page).locator('.box__flavour').nth(flavourIds.indexOf('lemon'));
    const note = lemonRow.locator('.box__note--full');
    await expect(note).toContainText(boxFullNote(full, 'lemon', t));
    // directly after the row's controls, so the next Tab reaches its button
    await page.keyboard.press('Tab');
    await expect(note.getByRole('button')).toBeFocused();
    await expect(note.getByRole('button')).toHaveText(sizeUpButton(24, t));
    await note.getByRole('button').click();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '24'));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(13);
    await expect(plus(page, 'en', 'lemon')).toBeFocused();
    await expect(section(page).locator('.box__note--full')).toHaveCount(0);
  });

  test('a full 24 offers no bigger box; the note goes with the next change', { tag: '@desktop' }, async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 24);
    await fillWith(page, 'en', 'lemon');
    await plus(page, 'en', 'raspberry').click({ force: true });
    const note = section(page).locator('.box__note--full');
    await expect(note).toHaveText(boxFullNote(filledWith(boxOf(24), 'lemon'), 'raspberry', t));
    await expect(note.getByRole('button')).toHaveCount(0);
    await minus(page, 'en', 'lemon').click();
    await expect(note).toHaveCount(0);
  });
});

test.describe('shortcuts', { tag: '@desktop' }, () => {
  test('Fill opens six discs and fills; Mix fills evenly; Clear empties and becomes Undo in its place', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
    await expect(section(page).locator('#box-chooser').getByRole('button')).toHaveCount(6);
    await section(page).locator('#box-chooser').getByRole('button', { name: t.flavours.items.blueberry.name }).click();
    await expect(section(page).locator('.box__stage .boxpic__pop[data-flavour="blueberry"]')).toHaveCount(12);

    await section(page).getByRole('button', { name: t.box.shortcuts.clear }).click();
    await expect(live(page)).toHaveText(t.box.live.cleared.replace('{n}', '12'));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
    // no flash as the box empties: the tally shows the from-price then
    await expect(section(page).locator('.box__stage .box__flash')).toHaveCount(0);
    // no note with its own button: the bin's place is Undo now, until the box changes again, and a quiet line says what happened
    await expect(section(page).locator('.box__note')).toHaveCount(0);
    await expect(section(page).locator('.box__shortcuts + .box__toolnote')).toHaveText(t.box.live.cleared.replace('{n}', '12'));
    await expect(section(page).getByRole('button', { name: t.box.shortcuts.clear })).toHaveCount(0);
    await section(page).locator('.box__shortcuts').getByRole('button', { name: t.box.undo }).click();
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(12);
    await expect(section(page).locator('.box__clear')).toHaveAccessibleName(t.box.shortcuts.clear);
    await expect(section(page).locator('.box__toolnote')).toHaveCount(0);

    // Mix the rest evenly from a part-filled box
    for (let i = 0; i < 6; i++) await minus(page, 'en', 'blueberry').click();
    await section(page).getByRole('button', { name: t.box.shortcuts.mixRest }).click();
    const mixed = mixRest(boxOf(12, ...Array<FlavourId>(6).fill('blueberry'))).box;
    for (const [slot, flavour] of mixed.slots.entries())
      await expect(section(page).locator(`.box__stage .boxpic__pop[data-slot="${slot}"]`)).toHaveAttribute('data-flavour', flavour!);

    // a change after a Clear ends its Undo: the bin is back, and its line gone
    await section(page).locator('.box__clear').click();
    await plus(page, 'en', 'lemon').click();
    await expect(section(page).locator('.box__clear')).toHaveAccessibleName(t.box.shortcuts.clear);
    await expect(section(page).locator('.box__toolnote')).toHaveCount(0);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(1);
  });
});

test.describe('size change mid-way', { tag: '@desktop' }, () => {
  test('down: the undo note atop the flavours names what came out; Undo restores. Up keeps every pop.', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    await add(page, 'en', 'raspberry', 'raspberry', 'lemon', 'lemon', 'lemon', 'vanilla', 'blueberry', 'caramel');
    const before = boxOf(12, 'raspberry', 'raspberry', 'lemon', 'lemon', 'lemon', 'vanilla', 'blueberry', 'caramel');
    await section(page).locator('.box__steps button').first().click();
    await choose(page, 'en', 6);
    const change = changeSize(before, 6);
    const note = section(page).locator('.box__panel > .box__note');
    await expect(note).toContainText(sizeDownNote(6, change.removed, t)!);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(6);
    await note.getByRole('button', { name: t.box.undo }).click();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(8);

    await section(page).locator('.box__steps button').first().click();
    await choose(page, 'en', 24);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(8);
    await expect(section(page).locator('.box__note')).toHaveCount(0);
  });
});

test.describe('step bar', { tag: '@desktop' }, () => {
  test('jumps to reached steps; unreached ones are aria-disabled and do nothing', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    const steps = section(page).locator('.box__steps button');
    await expect(steps.nth(1)).toHaveAttribute('aria-disabled', 'true');
    await steps.nth(1).click({ force: true });
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await choose(page, 'en', 6);
    await expect(steps.nth(2)).toHaveAttribute('aria-disabled', 'true');
    await steps.nth(0).click();
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await expect(sizeButton(page, 'en', 6)).toHaveAttribute('aria-current', 'true');
    await steps.nth(1).click();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '6'));
  });
});

test.describe('step 3', () => {
  // Firefox and WebKit take the English path only (#31's second cut for the CI budget); Chromium and the phone take both
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: the big price, the summary, the finish buttons and the way back${locale === 'en' ? ' @engines' : ''}`, async ({ page, browserName }) => {
      const t = words(locale);
      await page.clock.install();
      await openBox(page, locale);
      const box = await toStep3(page, locale);
      const summary = boxSummary(box, t, locale)!;
      await expect(heading(page)).toHaveText(t.box.steps.headings[2].replace('{size}', '12'));
      await expect(section(page).locator('.box__bigprice')).toHaveText(locale === 'en' ? '€30.80' : '30,80 €');
      expect(await section(page).locator('.box__summary').textContent()).toBe(summary);
      await expect(section(page).getByRole('link', { name: t.box.finish.whatsapp })).toHaveAttribute('href', whatsappUrl(summary));
      await expect(section(page).getByRole('link', { name: new RegExp(`^${t.box.finish.call}`) })).toHaveAttribute('href', telUrl());
      await expect(section(page).getByRole('button', { name: t.box.finish.copy, exact: true })).toBeVisible();

      // Send: a note and #box-live; 2 s later, still here, the "didn't open" note
      await section(page).getByRole('button', { name: t.box.finish.send }).click();
      const said = section(page).locator('.box__said');
      const didntOpen = didntOpenNote(t, locale)!;
      if (browserName === 'chromium') await expect(said).toHaveText(t.box.finish.copiedSend);
      // Firefox and WebKit: the notes only (#31 decision 4). A slow engine may already be past the 2 s, which only follows a copy.
      else await expect(said).toHaveText(new RegExp(`^(${[t.box.finish.copiedSend, t.box.finish.copyFailed, didntOpen].map(escape).join('|')})$`));
      const copied = (await said.textContent()) !== t.box.finish.copyFailed;
      if (copied) {
        await page.clock.runFor(2500);
        await expect(said).toHaveText(didntOpen);
      }
      await page.clock.runFor(500);
      await expect(live(page)).toHaveText((await said.textContent())!);

      await stepButton(page, 2).click();
      await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
      await seeYourBox(page, locale).click();
      await stepButton(page, 1).click();
      await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
      await expect(sizeButton(page, locale, 12)).toHaveAttribute('aria-current', 'true');
    });
  }
});

// Chromium only (the project matrix in playwright.config.ts): clipboard permissions and the failed viber: request are Chromium's
test.describe('sending', { tag: '@desktop' }, () => {
  test('clipboard granted: it holds the summary exactly, en and bg; the Viber URL; nothing in the box or the record changes', async ({
    page,
    context,
  }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      await page.evaluate(() => localStorage.clear());
      await page.reload();
      await expect(section(page).locator('.box__steps')).toBeVisible();
      const box = await toStep3(page, locale);
      const record = await page.evaluate(() => localStorage.getItem('pops-box'));
      const viber = page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
      await section(page).getByRole('button', { name: t.box.finish.send }).click();
      expect((await viber).url()).toBe(viberChatUrl());
      await expect(section(page).locator('.box__said')).toHaveText(t.box.finish.copiedSend);
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(boxSummary(box, t, locale));
      expect(await page.evaluate(() => localStorage.getItem('pops-box'))).toBe(record);
      await expect(section(page).locator('.box__done .boxpic__pop')).toHaveCount(12);

      await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
      await expect(section(page).locator('.box__said')).toHaveText(t.box.finish.copied);
    }
  });

  test('without permission the textarea fallback copies', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await toStep3(page, 'en');
    await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
    await expect(section(page).locator('.box__said')).toHaveText(t.box.finish.copied);
  });

  test('both copy methods failing: focus on the summary with all its text selected, the line in #box-live', async ({ page }) => {
    const t = words('en');
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('no')) } });
      document.execCommand = () => false;
    });
    await openBox(page, 'en');
    const box = await toStep3(page, 'en');
    await section(page).getByRole('button', { name: t.box.finish.send }).click();
    await expect(section(page).locator('.box__summary')).toBeFocused();
    expect(await page.evaluate(() => getSelection()?.toString())).toBe(boxSummary(box, t, 'en'));
    await expect(live(page)).toHaveText(t.box.finish.copyFailed);
  });
});

test.describe('the picture', { tag: '@desktop' }, () => {
  for (const size of boxSizes) {
    test(`box of ${size}: one pop and one shadow per filled slot, on its slot centre; the ratio; a tap takes out that slot`, async ({
      page,
    }) => {
      const art = boxArt[size];
      const [x0, y0, x1, y1] = art.box;
      await openBox(page, 'en');
      await choose(page, 'en', size);
      await fillWith(page, 'en', 'raspberry');
      // empty two slots
      await tapSlot(page, size, 1);
      await tapSlot(page, size, size - 1);
      // the picture at rest: the pointer off the pops (a hovered pop lifts a little) and every drop, lift and hover run to its end
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      const pic = section(page).locator('.box__stage .boxpic');
      const rect = (await pic.boundingBox())!;
      expect(rect.width / rect.height).toBeCloseTo((x1 - x0) / (y1 - y0), 2);
      // #25 measured "about"; the insert's margin grew to give a Large pop room by the wall, so each box is a touch squarer
      const ratio = ({ 6: 1.4, 12: 1.28, 24: 1.46 } as Partial<Record<BoxSize, number>>)[size];
      if (ratio) expect(Math.abs(rect.width / rect.height - ratio)).toBeLessThan(0.04);
      for (const layer of ['pop', 'shadow', 'rim']) {
        const items = pic.locator(`.boxpic__${layer}`);
        await expect(items).toHaveCount(size - 2);
        const centres = await items.evaluateAll((els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            return { slot: Number((el as HTMLElement).dataset.slot), x: r.left + r.width / 2, y: r.top + r.height / 2 };
          }),
        );
        expect(centres.map((c) => c.slot).sort((a, b) => a - b)).toEqual(
          Array.from({ length: size }, (_, i) => i).filter((i) => i !== 1 && i !== size - 1),
        );
        for (const c of centres) {
          const [bx, by] = art.balls[c.slot];
          expect(Math.abs(c.x - (rect.x + ((bx - x0) / (x1 - x0)) * rect.width)), `${layer} ${c.slot} x`).toBeLessThanOrEqual(1);
          expect(Math.abs(c.y - (rect.y + ((by - y0) / (y1 - y0)) * rect.height)), `${layer} ${c.slot} y`).toBeLessThanOrEqual(1);
        }
      }
    });
  }
});

/* A Classic's lip hides the edge of its pop. At phone size the picture's percentages land on fractions of a device pixel and a
   resampled pop's edge spreads, so nothing but a clip on the pop itself can keep its colour inside the lip: look for raspberry red
   in a ring just outside each hole, on a phone-sized screen at 3x, in the two boxes with the smallest holes. */
test.describe('the picture on a phone', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  for (const size of [22, 24] as const) {
    test(`box of ${size}: no pop shows outside its hole's lip`, async ({ page }) => {
      const art = boxArt[size];
      const [x0, y0, x1] = art.box;
      await openBox(page, 'en');
      await choose(page, 'en', size);
      await fillWith(page, 'en', 'raspberry');
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      const pic = section(page).locator('.box__stage .boxpic');
      await pic.scrollIntoViewIfNeeded();
      const { data, info } = await sharp(await pic.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
      const scale = info.width / (x1 - x0); // device px of the screenshot per px of the picture
      const red: string[] = [];
      art.balls.forEach(([bx, by], slot) => {
        const cx = (bx - x0) * scale, cy = (by - y0) * scale;
        // from just outside the lip to past where any pop could reach
        const r0 = art.ballR * 1.0 * scale, r1 = art.ballR * 1.12 * scale;
        for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
          if (d < r0 || d > r1 || x < 0 || y < 0 || x >= info.width || y >= info.height) continue;
          const i = (y * info.width + x) * 3, [r, g, b] = [data[i], data[i + 1], data[i + 2]];
          if (r - Math.max(g, b) > 28) red.push(`slot ${slot} (${x}, ${y}): ${r},${g},${b}`);
        }
      });
      expect(red.slice(0, 8), `${red.length} pop-coloured pixels outside the lips`).toEqual([]);
    });
  }
});

test.describe('no sideways scroll', { tag: '@phone' }, () => {
  for (const width of [360, 390]) {
    test(`${width}px wide, every step`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await openBox(page, 'bg');
      await section(page).scrollIntoViewIfNeeded();
      await expectNoOverflow(page, width);
      await choose(page, 'bg', 24);
      await fillWith(page, 'bg', 'caramel');
      await expectNoOverflow(page, width);
      await seeYourBox(page, 'bg').click();
      await expectNoOverflow(page, width);
    });
  }
});

test.describe('images', { tag: '@desktop' }, () => {
  test('pops are fetched while step 1 is on screen; only the chosen size’s box picture is fetched', async ({ page }) => {
    const asked = new Set<string>();
    page.on('request', (request) => asked.add(new URL(request.url()).pathname));
    await openBox(page, 'en');
    await section(page).scrollIntoViewIfNeeded();
    const pops = flavourIds.flatMap((id) => popSrc[id]);
    await expect.poll(() => pops.filter((src) => !asked.has(src)).length).toBe(0);
    // loaded, not only asked for: a resource timing entry exists once its response has arrived
    await expect
      .poll(() =>
        page.evaluate(
          (srcs) => srcs.filter((src) => !performance.getEntriesByType('resource').some((entry) => entry.name.endsWith(src))).length,
          pops,
        ),
      )
      .toBe(0);
    for (const size of boxSizes) expect(asked.has(boxArt[size].picture), `box ${size} before choosing`).toBe(false);
    await choose(page, 'en', 12);
    await expect(section(page).locator('.box__stage .boxpic__plate')).toHaveJSProperty('complete', true);
    expect(asked.has(boxArt[12].picture)).toBe(true);
    expect(asked.has(boxArt[6].picture)).toBe(false);
    expect(asked.has(boxArt[24].picture)).toBe(false);
  });
});

test.describe('phone strip', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('count, price and "so far"', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'raspberry', 'lemon');
    const strip = section(page).locator('.box__strip');
    await page.evaluate(() => scrollBy(0, document.querySelector('.box__stage .boxpic')!.getBoundingClientRect().bottom - 40));
    await expect(strip).toHaveAttribute('data-shown', '');
    await expect(strip.locator('.box__tallytext')).toHaveText(tally(boxOf(6, 'raspberry', 'lemon'), t, 'en'));
  });

  test('the box-full note shows in the strip only while the note itself is out of sight; scroll padding follows the strip', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'raspberry', 'lemon');
    await fillWith(page, 'en', 'vanilla');
    const strip = section(page).locator('.box__strip');
    await page.evaluate(() => scrollBy(0, document.querySelector('.box__stage .boxpic')!.getBoundingClientRect().bottom - 40));
    await expect(strip).toHaveAttribute('data-shown', '');
    await plus(page, 'en', 'lemon').click({ force: true });
    const inFlow = section(page).locator('.box__panel .box__note--full');
    await expect(inFlow).toBeInViewport();
    await expect(strip.locator('.box__stripnote')).toHaveCount(0);
    // the note scrolled up under the strip: its copy shows there instead
    await page.evaluate(() => scrollBy(0, document.querySelector('.box__panel .box__note--full')!.getBoundingClientRect().top - 20));
    const full = filledWith(boxOf(6, 'raspberry', 'lemon'), 'vanilla');
    await expect(strip.locator('.box__stripnote')).toHaveText(boxFullNote(full, 'lemon', t));
    await expect
      .poll(() =>
        page.evaluate(
          () => getComputedStyle(document.documentElement).scrollPaddingTop === `${document.querySelector<HTMLElement>('.box__strip')!.offsetHeight}px`,
        ),
      )
      .toBe(true);
  });
});

test.describe('without scripts', { tag: '@desktop' }, () => {
  test.use({ javaScriptEnabled: false });

  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: the heading, the three sizes as plain text, and the line`, async ({ page, request }) => {
      const t = words(locale);
      // The line is in <noscript>. Playwright turns scripts off without telling the HTML parser, which then keeps <noscript> as raw
      // text; a browser with scripting off parses it as markup, as DOMParser does here.
      const html = await (await request.get(`/${locale}`)).text();
      const line = await page.evaluate((html) => {
        const served = new DOMParser().parseFromString(html, 'text/html');
        return served.querySelector('#box noscript .box__noscript')?.textContent;
      }, html);
      expect(line).toBe(t.box.noScript);
      await page.goto(`/${locale}#box`);
      await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
      await expect(section(page).getByRole('button')).toHaveCount(0);
      for (const size of boxSizes) {
        const card = sizeCard(size, t, locale);
        await expect(section(page).getByRole('listitem').nth(boxSizes.indexOf(size))).toHaveText(`${card.name}, ${card.price}`);
      }
      await expect(section(page)).toBeInViewport();
    });
  }
});

test('an add says what changed in #box-live', { tag: '@desktop' }, async ({ page }) => {
  const t = words('bg');
  await openBox(page, 'bg');
  await choose(page, 'bg', 12);
  await add(page, 'bg', 'raspberry');
  await expect(live(page)).toHaveText(popMessage(boxOf(12, 'raspberry'), 'raspberry', t, 'bg'));
});

/* -- helpers -- */

/** A pointer tap on a slot's centre */
async function tapSlot(page: Page, size: BoxSize, slot: number) {
  const art = boxArt[size];
  const [x0, y0, x1, y1] = art.box;
  const pic = section(page).locator('.box__stage .boxpic');
  await pic.scrollIntoViewIfNeeded();
  const rect = (await pic.boundingBox())!;
  const [bx, by] = art.balls[slot];
  await page.mouse.click(rect.x + ((bx - x0) / (x1 - x0)) * rect.width, rect.y + ((by - y0) / (y1 - y0)) * rect.height);
}

/** No sideways scroll, and nothing in the section reaches past the screen's right edge but the box picture's table shadow, which
    the section clips */
async function expectNoOverflow(page: Page, width: number) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const past = await page.evaluate(
    (w) =>
      [...document.querySelectorAll('#box *')]
        .filter((el) => !el.closest('.boxpic__pic') && !el.closest('.box__strip') && el.getBoundingClientRect().right > w + 0.5)
        .map((el) => el.className),
    width,
  );
  expect(past).toEqual([]);
}
