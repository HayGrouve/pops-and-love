import { expect, test, type Page } from '@playwright/test';
import sharp from 'sharp';
import type { FlavourId } from '../dictionaries';
import { flavourIds } from '../dictionaries';
import {
  boxPrice,
  boxSizes,
  changeSize,
  emptyBox,
  hasSamplePrice,
  LARGEST_BOX,
  mixRest,
  popCounts,
  SMALLEST_BOX,
  takeOutPop,
  type Box,
  type BoxSize,
} from '../lib/box';
import { boxArt, boxFiles, popSrc } from '../lib/box-art';
import { shapeArt, shapeMetrics } from '../lib/shape-art';
import {
  boxFullMessage,
  boxFullNote,
  boxLabel,
  boxOrder,
  boxSummary,
  clearNote,
  flavourButtonName,
  fillLastLabel,
  popMessage,
  popPriceText,
  popWeightText,
  priceFlash,
  priceNoteText,
  sampleMark,
  shapeCountParts,
  sizeDownNote,
  sizeName,
  sizeUpButton,
  stepHeading,
  stripTally,
  tally,
  toGoLabel,
} from '../lib/box-text';
import type { Locale } from '../lib/i18n';
import { flavoursSold, formatPrice, shapesOnSale, shapesSold } from '../lib/prices';
import { ORDER_CHANNELS, telUrl, viberChatUrl, whatsappUrl } from '../lib/site';
import {
  add,
  asPop,
  bigBox,
  boxOf,
  copiedLines,
  copyingButton,
  fillable,
  onViber,
  drawnPops,
  escape,
  filledWith,
  fillWith,
  flavourButton,
  heading,
  cakesicle,
  live,
  disc,
  minus,
  openBox,
  openFlavour,
  openTools,
  plus,
  popsOf,
  recordLive,
  savedBeforeLoad,
  section,
  seeYourBox,
  setSize,
  shapeOf,
  shapesTest,
  slider,
  stepButton,
  toDone,
  words,
  GROWING_BOX,
  GROWN_BOX,
  MIDDLE_BOX,
} from './box-helpers';

/*
 * Create your box, the flow: the section opens on the smallest box, a slider sets the size, a flavour opens onto its three pop shapes.
 * Desktop Chromium runs everything; the phone what its width changes (rules that don't depend on it are @desktop); Firefox and WebKit only the @engines happy paths.
 * Strings come from the dictionaries through lib/box-text; boxes are built with lib/box.
 */

const tallyText = (page: Page) => section(page).locator('.box__stage .box__tallytext');
const fillHeading = (locale: Locale) => stepHeading('fill', emptyBox(SMALLEST_BOX), words(locale));

test.describe('where the section opens', { tag: '@desktop' }, () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: straight on filling the smallest box, the first flavour's pop shapes showing, with their prices`, async ({ page }) => {
      const t = words(locale);
      await openBox(page, locale);
      await expect(heading(page)).toHaveText(fillHeading(locale));
      await expect(slider(page)).toHaveValue(String(SMALLEST_BOX));
      await expect(slider(page)).toHaveAttribute('aria-valuetext', sizeName(SMALLEST_BOX, t));
      await expect(section(page).locator('.box__sizervalue')).toHaveText(sizeName(SMALLEST_BOX, t));
      await expect(tallyText(page)).toHaveText(tally(emptyBox(SMALLEST_BOX), t, locale));
      // the empty box's cake pop range is the owner's: no sample marker
      await expect(section(page).locator('.box__stage .box__samplemark')).toHaveCount(0);
      await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
      await expect(section(page).locator('.box__pricenote')).toHaveText(priceNoteText(t));
      // no size cards any more
      await expect(section(page).locator('.box__card')).toHaveCount(0);

      // Cocoa is open, the rest closed
      for (const flavour of flavourIds)
        await expect(flavourButton(page, flavour)).toHaveAttribute('aria-expanded', String(flavour === 'cocoa'));
      // its three pop shapes stand side by side, the lineup (#51 variant C): each column its picture in Cocoa, its name, its
      // price (and "sample price" under a stand-in's) and its stepper
      const columns = section(page).locator('#box-shapes-cocoa .box__shape');
      const sold = shapesSold('cocoa');
      await expect(columns).toHaveCount(sold.length);
      for (const [i, shape] of sold.entries()) {
        const { price, sample } = popPriceText('cocoa', shape, locale);
        const column = columns.nth(i);
        await expect(column.locator('.box__stand img')).toHaveAttribute('src', shapeArt(shape, 'cocoa').src);
        await expect(column.locator('.box__shapename > span')).toHaveText(t.box.popShapes[shape].label);
        await expect(column.locator('.box__shapename > span + small')).toHaveText(price);
        await expect(column.locator('.box__shapename .box__samplemark')).toHaveText(sample ? [sampleMark('price', t)] : []);
        await expect(column.locator('.box__n')).toHaveText('0');
      }
      const tops = await columns.evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
      expect(new Set(tops).size, 'side by side').toBe(1);
    });
  }
});

/* The lineup (#51 variant C and its polish list): an open flavour's three pop shapes side by side, drawn to one scale on one
   baseline; the steppers in a row whatever wraps above them; the closed lines; the "Fill and mix with" pictures */
test.describe('the lineup', () => {
  test('one scale and one baseline: a cake pop’s head about 25px across, room over the tallest, every flavour', { tag: '@desktop' }, async ({
    page,
  }) => {
    await openBox(page, 'en');
    for (const flavour of flavourIds) {
      await openFlavour(page, flavour);
      const pics = await section(page)
        .locator(`#box-shapes-${flavour} .box__stand`)
        .evaluateAll((stands) =>
          stands.map((stand) => {
            const [s, i] = [stand.getBoundingClientRect(), stand.querySelector('img')!.getBoundingClientRect()];
            return { standTop: s.top, standBottom: s.bottom, top: i.top, bottom: i.bottom, height: i.height };
          }),
        );
      const scales = shapesSold(flavour).map((shape, i) => pics[i].height / shapeMetrics[shape].heightCm);
      for (const k of scales) expect(Math.abs(k - scales[0]) / scales[0], `${flavour}: one scale`).toBeLessThan(0.01);
      const { headLeft, headRight } = shapeMetrics.cakepop;
      const head = (headRight - headLeft) * scales[0];
      expect(head, flavour).toBeGreaterThanOrEqual(24);
      expect(head, flavour).toBeLessThanOrEqual(26.5);
      for (const pic of pics) {
        expect(Math.abs(pic.bottom - pics[0].bottom), `${flavour}: one baseline`).toBeLessThanOrEqual(0.5);
        expect(Math.abs(pic.bottom - pic.standBottom), `${flavour}: on the stand's line`).toBeLessThanOrEqual(0.5);
        expect(pic.top - pic.standTop, `${flavour}: room over the picture`).toBeGreaterThanOrEqual(6);
      }
    }
  });

  const narrow = [
    ['bg', 320],
    ['en', 320],
    ['bg', 360],
    ['en', 360],
    ['bg', 390],
  ] as const;
  for (const [locale, width] of narrow) {
    test(`${locale} at ${width}px: the three steppers line up, in every flavour; nothing overflows its column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openBox(page, locale);
      for (const flavour of flavourIds) {
        await openFlavour(page, flavour);
        const columns = await section(page)
          .locator(`#box-shapes-${flavour} .box__shape`)
          .evaluateAll((els) =>
            els.map((el) => {
              const c = el.getBoundingClientRect();
              const stepper = el.querySelector('.box__count')!.getBoundingClientRect();
              const cut = [...el.querySelectorAll('.box__shapename > *, .box__count')].map((child) => child.scrollWidth - child.clientWidth);
              const buttons = [...el.querySelectorAll('.box__count button')].map((b) => b.getBoundingClientRect().toJSON() as DOMRect);
              const { top, left, right, width } = stepper;
              return { top, left, right, width, colLeft: c.left, colRight: c.right, cut, buttons };
            }),
          );
        for (const [i, column] of columns.entries()) {
          expect(Math.abs(column.top - columns[0].top), `${flavour}: steppers in a row`).toBeLessThanOrEqual(1);
          expect(column.left, flavour).toBeGreaterThanOrEqual(column.colLeft - 0.5);
          expect(column.right, flavour).toBeLessThanOrEqual(column.colRight + 0.5);
          if (i > 0) expect(column.left, `${flavour}: clear of the stepper beside it`).toBeGreaterThan(columns[i - 1].right);
          expect(Math.max(...column.cut), `${flavour}: nothing cut off`).toBeLessThanOrEqual(1);
          // the − and + take the width: one width in all three columns, between 30 and 44px, always 44px tall, inside the column
          for (const b of column.buttons) {
            expect(Math.abs(b.width - columns[0].buttons[0].width), `${flavour}: one width`).toBeLessThanOrEqual(0.5);
            expect(b.width, flavour).toBeGreaterThanOrEqual(30);
            expect(b.width, flavour).toBeLessThanOrEqual(44);
            expect(b.height, flavour).toBeGreaterThanOrEqual(44);
            expect(b.left, flavour).toBeGreaterThanOrEqual(column.colLeft - 0.5);
            expect(b.right, flavour).toBeLessThanOrEqual(column.colRight + 0.5);
          }
        }
      }
    });
  }

  // the owners' round weights (lib/rules.ts), under each price: "about" for the eyes, the unit in full for a screen reader
  for (const [locale, width] of [['bg', 320], ['en', 320], ['bg', 390], ['en', 1280]] as const) {
    test(`${locale} at ${width}px: each shape’s weight is under its price, about, on one line inside its column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await openBox(page, locale);
      const t = words(locale);
      for (const flavour of flavourIds) {
        await openFlavour(page, flavour);
        const shapes = section(page).locator(`#box-shapes-${flavour} .box__shape`);
        for (const [i, shape] of shapesSold(flavour).entries()) {
          const { shown, spoken } = popWeightText(shape, t);
          const weight = shapes.nth(i).locator('.box__weight');
          await expect(weight.locator('[aria-hidden="true"]')).toHaveText(shown);
          await expect(weight.locator('.sr-only')).toHaveText(spoken);
          expect(shown).toMatch(locale === 'bg' ? /^около \d+\u00a0г$/ : /^about \d+\u00a0g$/);
          const box = await weight.evaluate((el) => {
            const price = el.previousElementSibling!.getBoundingClientRect();
            const own = el.getBoundingClientRect();
            const column = el.closest('.box__shape')!.getBoundingClientRect();
            return { lines: own.height / parseFloat(getComputedStyle(el).lineHeight), below: own.top >= price.bottom - 0.5, left: own.left - column.left, right: column.right - own.right, cut: el.scrollWidth - el.clientWidth };
          });
          expect(box.lines, `${flavour} ${shape}`).toBeLessThan(1.5);
          expect(box.below, `${flavour} ${shape}: under the price`).toBe(true);
          expect(Math.min(box.left, box.right), `${flavour} ${shape}: inside its column`).toBeGreaterThanOrEqual(-0.5);
          expect(box.cut, `${flavour} ${shape}`).toBeLessThanOrEqual(0);
        }
      }
    });
  }

  const tens = Array.from({ length: Math.floor((LARGEST_BOX - 4) / 2) }, () => ['cocoa', disc('cocoa')] as const).flat();
  /* the longest lines the biggest box can make: two-digit counts (of a 24) of cake pops and discs in Cocoa with one cakesicle and one of each
     in Vanilla; and Cocoa alone, 10 cake pops, 10 discs and 4 cakesicles */
  const longLines = [
    boxOf(LARGEST_BOX, ...tens, cakesicle('cocoa'), 'vanilla', disc('vanilla'), cakesicle('vanilla')),
    boxOf(LARGEST_BOX, ...tens, ...Array.from({ length: 4 }, () => cakesicle('cocoa'))),
  ];
  for (const [locale, width] of [['bg', 320], ['bg', 360], ['en', 360], ['bg', 1280]] as const) {
    test(
      `${locale} at ${width}px: a closed line keeps each “count shape” whole, never starts or ends with a dot, and takes two lines at most`,
      { tag: width > 900 ? '@desktop' : [] },
      async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        for (const box of longLines) await checkLines(page, locale, box);
      },
    );
  }

  /** Opens the page on `box` (saved before it loads) and checks every closed line in it */
  async function checkLines(page: Page, locale: Locale, box: Box) {
    await savedBeforeLoad(page, box);
    await openBox(page, locale);
    await expect(section(page).locator('.box__note--restored')).toBeVisible();
    await flavourButton(page, 'oreo').click();
    const counts = popCounts(box);
    for (const flavour of flavourIds.filter((id) => counts[id].cakepop + counts[id].disc + counts[id].cakesicle > 0)) {
      const parts = await flavourButton(page, flavour)
        .locator('.box__shapeline')
        .evaluate((small) => {
          const line = small.getBoundingClientRect();
          return [...small.querySelectorAll(':scope > span > span')].map((part) => {
            const r = part.getBoundingClientRect();
            const rects = part.getClientRects().length;
            const text = part.textContent;
            return { text, top: Math.round(r.top), left: r.left, right: r.right, rects, start: line.left, end: line.right };
          });
        });
      expect(parts.map((part) => part.text)).toEqual(shapeCountParts(counts[flavour], words(locale)));
      expect(new Set(parts.map((part) => part.top)).size, `${flavour}: lines`).toBeLessThanOrEqual(2);
      parts.forEach((part, i) => {
        expect(part.rects, `${part.text}: whole`).toBe(1);
        expect(part.right, `${part.text}: inside its line`).toBeLessThanOrEqual(part.end + 0.5);
        // each part's dot is drawn before it, in the --sep it starts with: a part that starts a line has its dot left of the
        // line, clipped away; any other part's dot is in view, after the part before it on the same line
        const first = i === 0 || parts[i - 1].top !== part.top;
        if (first) expect(part.left, `${part.text}: no dot at the line's start`).toBeLessThan(part.start - 4);
        else expect(part.left, `${part.text}: its dot in view`).toBeGreaterThanOrEqual(part.start);
      });
    }
  }

  for (const [locale, width] of [['bg', 320], ['bg', 360]] as const) {
    test(`${locale} at ${width}px: a flavour's name takes the total's room when it has none, and stays clear of the chevron`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openBox(page, locale);
      await flavourButton(page, 'oreo').click();
      const t = words(locale);
      for (const flavour of flavourIds) {
        const { name, chevron, fontSize } = await flavourButton(page, flavour).evaluate(async (button) => {
          // the chevron turns as a flavour opens or closes, and takes more room half-way
          await Promise.allSettled(button.getAnimations({ subtree: true }).map((turn) => turn.finished));
          const text = button.querySelector('.box__name > span')!;
          const rect = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
          return { name: rect(text), chevron: rect(button.querySelector('.box__chev')!), fontSize: parseFloat(getComputedStyle(text).fontSize) };
        });
        // „Червено кадифе“, the longest: one line at 360px, two at most at 320px
        const lines = Math.round(name.height / (fontSize * 1.05));
        expect(lines, `${t.flavours.items[flavour].name}`).toBeLessThanOrEqual(width >= 360 ? 1 : 2);
        expect(name.right, `${t.flavours.items[flavour].name}: clear of the chevron`).toBeLessThanOrEqual(chevron.left - 6);
      }
    });
  }

  for (const width of [320, 360, 1280]) {
    shapesTest(
      `bg at ${width}px: "Fill and mix with": each picture beside its name, the three on one baseline and one scale`,
      { tag: width > 900 ? '@desktop' : [] },
      async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openBox(page, 'bg');
        await openTools(page);
        const segs = await section(page)
          .locator('.box__segface')
          .evaluateAll((els) =>
            els.map((el) => {
              const img = el.querySelector('img')!;
              const [face, pic, name] = [el, img, el.querySelector(':scope > span:last-child')!].map((x) => x.getBoundingClientRect());
              return { face, pic, name, src: img.getAttribute('src') };
            }),
          );
        expect(segs.map((seg) => seg.src)).toEqual(shapesOnSale().map((shape) => shapeArt(shape, 'neutral').src));
        const scales = shapesOnSale().map((shape, i) => segs[i].pic.height / shapeMetrics[shape].heightCm);
        for (const [i, seg] of segs.entries()) {
          expect(Math.abs(scales[i] - scales[0]) / scales[0]).toBeLessThan(0.01);
          expect(Math.abs(seg.pic.bottom - segs[0].pic.bottom), 'one baseline').toBeLessThanOrEqual(0.5);
          // beside, not stacked: the name to the right of the picture, level with it
          // (#51 item 2: 6 to 8px at 380px and under; 4px at 340px and under, where the room is shortest)
          const gap = seg.name.left - seg.pic.right;
          if (width <= 340) expect(Math.abs(gap - 4)).toBeLessThanOrEqual(0.5);
          else if (width <= 380) {
            expect(gap).toBeGreaterThanOrEqual(6);
            expect(gap).toBeLessThanOrEqual(8);
          } else expect(gap).toBeGreaterThanOrEqual(4);
          expect(seg.name.top).toBeLessThan(seg.pic.bottom);
          expect(seg.name.bottom).toBeGreaterThan(seg.pic.top);
          // clear of the frame, with room over the picture
          expect(seg.pic.left - seg.face.left).toBeGreaterThanOrEqual(3);
          expect(seg.face.right - seg.name.right).toBeGreaterThanOrEqual(3);
          expect(seg.pic.top - seg.face.top).toBeGreaterThanOrEqual(6);
        }
      },
    );
  }
});

test.describe('the box size slider', () => {
  test('keyboard: arrows go in twos, Home and End to the smallest and the biggest; the value said in words; the tally follows @engines', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await slider(page).focus();
    await page.keyboard.press('ArrowRight');
    await expect(slider(page)).toHaveValue(String(boxSizes[1]));
    await expect(slider(page)).toHaveAttribute('aria-valuetext', sizeName(boxSizes[1], t));
    await expect(tallyText(page)).toHaveText(tally(emptyBox(boxSizes[1]), t, 'en'));
    await page.keyboard.press('ArrowUp');
    await expect(slider(page)).toHaveValue(String(boxSizes[2] ?? LARGEST_BOX));
    await page.keyboard.press('End');
    await expect(slider(page)).toHaveValue(String(LARGEST_BOX));
    await expect(section(page).locator('.box__sizervalue')).toHaveText(sizeName(LARGEST_BOX, t));
    await expect(section(page).locator('.box__ticks .is-current')).toHaveText(String(LARGEST_BOX));
    await page.keyboard.press('ArrowRight');
    await expect(slider(page)).toHaveValue(String(LARGEST_BOX));
    await page.keyboard.press('Home');
    await expect(slider(page)).toHaveValue(String(SMALLEST_BOX));
    await page.keyboard.press('ArrowLeft');
    await expect(slider(page)).toHaveValue(String(SMALLEST_BOX));
    await expect(slider(page)).toBeFocused();
    await expect(heading(page)).toHaveText(fillHeading('en'));
  });

  test('a tap on the track sets the size there (the tick labels line up with the thumb)', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    const range = slider(page);
    await range.scrollIntoViewIfNeeded();
    const size = boxSizes[boxSizes.length >> 1];
    // its tick's centre, straight above it on the track
    const tick = (await section(page).locator('.box__ticks li').nth(boxSizes.indexOf(size)).boundingBox())!;
    const track = (await range.boundingBox())!;
    await page.mouse.click(tick.x + tick.width / 2, track.y + track.height / 2);
    await expect(range).toHaveValue(String(size));
    await expect(range).toHaveAttribute('aria-valuetext', sizeName(size, t));
    await expect(bigBox(page)).toHaveAttribute('data-size', String(size));
  });
});

test.describe('filling', () => {
  test('a flavour opens onto its pop shapes, one at a time; +, a shape row tap, a slot tap and −; the tally and the price flash', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await expect(tallyText(page)).toHaveText(tally(emptyBox(MIDDLE_BOX), t, 'en'));

    await plus(page, 'en', 'cocoa').click();
    let box = boxOf(MIDDLE_BOX, 'cocoa');
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    const flash = section(page).locator('.box__stage .box__flash');
    await expect(flash).toHaveText(priceFlash(emptyBox(MIDDLE_BOX), box, words('en'), 'en')!.text);
    await expect(flash).toHaveAttribute('aria-hidden', 'true');

    // opening Oreo closes Cocoa, which now says what of it is in the box
    await flavourButton(page, 'oreo').click();
    await expect(flavourButton(page, 'oreo')).toHaveAttribute('aria-expanded', 'true');
    await expect(flavourButton(page, 'cocoa')).toHaveAttribute('aria-expanded', 'false');
    await expect(section(page).locator('#box-shapes-cocoa')).toBeHidden();
    await expect(flavourButton(page, 'cocoa')).toHaveAccessibleName(flavourButtonName('cocoa', popCounts(box).cocoa, t));
    await expect(flavourButton(page, 'cocoa').locator('.box__total')).toHaveText('1');
    await expect(flavourButton(page, 'cocoa').locator('.box__name small')).toHaveText(`1 ${t.box.popShapes[asPop('cocoa').shape].one}`);

    // a tap on a shape's picture, name or price does nothing: only − and + act
    const [middle, big] = [shapeOf('oreo', 'disc'), shapeOf('oreo', 'cakesicle')];
    const cakesicleColumn = section(page).locator('#box-shapes-oreo .box__shape').nth(shapesSold('oreo').indexOf(big));
    await cakesicleColumn.locator('.box__shapename').click();
    await cakesicleColumn.locator('.box__stand').click();
    await expect(tallyText(page)).toHaveText(tally(boxOf(MIDDLE_BOX, 'cocoa'), t, 'en'));
    await plus(page, 'en', 'oreo', 'cakesicle').click();
    box = boxOf(MIDDLE_BOX, 'cocoa', cakesicle('oreo'));
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    await expect(flash).toHaveText(priceFlash(boxOf(MIDDLE_BOX, 'cocoa'), box, words('en'), 'en')!.text);
    await add(page, 'en', disc('oreo'), disc('oreo'), 'funfetti');
    box = boxOf(MIDDLE_BOX, 'cocoa', cakesicle('oreo'), disc('oreo'), disc('oreo'), 'funfetti');
    expect(await drawnPops(page)).toEqual(popsOf(box));
    // the sum includes stand-in prices: marked
    await expect(section(page).locator('.box__stage .box__samplemark')).toHaveText(hasSamplePrice(box) ? [sampleMark('total', t)] : []);

    // − takes out that pop's newest (slot 3), leaving a gap
    await openFlavour(page, 'oreo');
    await expect(section(page).locator('#box-shapes-oreo .box__shape').nth(shapesSold('oreo').indexOf(middle)).locator('.box__n')).toHaveText(
      String(popCounts(box).oreo[middle]),
    );
    await minus(page, 'en', 'oreo', middle).click();
    const before = box;
    box = takeOutPop(box, 'oreo', middle);
    await expect(flash).toHaveText(priceFlash(before, box, words('en'), 'en')!.text);
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="3"]')).toHaveCount(0);
    await expect(tallyText(page)).toHaveText(tally(box, t, 'en'));
    await expect(section(page).locator('.box__stage [role="img"]')).toHaveAttribute('aria-label', boxLabel(box, t));

    // a tap on a pop takes out that slot's pop
    await tapSlot(page, MIDDLE_BOX, 0);
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="0"]')).toHaveCount(0);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(3);

    // the next pop fills the first gap: nothing reshuffles
    await add(page, 'en', cakesicle('brownie'));
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="0"]')).toHaveAttribute('data-flavour', 'brownie');
    await expect(section(page).locator('.box__stage .boxpic__pop[data-slot="0"]')).toHaveAttribute('data-pop-shape', shapeOf('brownie', 'cakesicle'));

    // a tap on the open flavour closes it: none open
    await flavourButton(page, 'brownie').click();
    await expect(section(page).locator('.box__flavourbtn[aria-expanded="true"]')).toHaveCount(0);
  });

  test('a shortcut gives one flash for the whole change', { tag: '@desktop' }, async ({ page }) => {
    await openBox(page, 'en');
    await add(page, 'en', 'cocoa');
    await fillWith(page, 'en', 'funfetti');
    const one = boxOf(SMALLEST_BOX, 'cocoa');
    await expect(section(page).locator('.box__stage .box__flash')).toHaveText(priceFlash(one, filledWith(one, 'funfetti'), words('en'), 'en')!.text);
  });
});

test.describe('a full box', () => {
  test('"See your box" comes once the box is full (no button before); + shows the box-full note under its flavour; "Make it a box of…" keeps every pop', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, GROWING_BOX);
    const go = section(page).locator('.box__go');
    await expect(section(page).locator('.box__next')).toHaveCount(0);
    await fillWith(page, 'en', 'cocoa');
    await expect(go).toBeVisible();
    await expect(go).not.toHaveAttribute('aria-disabled');
    await expect(go).toHaveText(t.box.seeYourBox);

    const full = filledWith(emptyBox(GROWING_BOX), 'cocoa');
    await openFlavour(page, 'oreo');
    // + on a full box looks inactive (aria-disabled) but still answers: force past Playwright's own "enabled" check
    await plus(page, 'en', 'oreo', 'cakesicle').click({ force: true });
    await expect(plus(page, 'en', 'oreo', 'cakesicle')).toBeFocused();
    const note = section(page).locator('.box__flavour').nth(flavourIds.indexOf('oreo')).locator('.box__note--full');
    await expect(note).toContainText(boxFullNote(full, t));
    await expect(live(page)).toHaveText(boxFullMessage(full, t));
    await expect(note.getByRole('button')).toHaveText(sizeUpButton(GROWN_BOX, t));
    await note.getByRole('button').click();
    await expect(slider(page)).toHaveValue(String(GROWN_BOX));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(GROWING_BOX + 1);
    await expect(section(page).locator(`.box__stage .boxpic__pop[data-slot="${GROWING_BOX}"]`)).toHaveAttribute('data-pop-shape', shapeOf('oreo', 'cakesicle'));
    await expect(plus(page, 'en', 'oreo', 'cakesicle')).toBeFocused();
    await expect(section(page).locator('.box__note--full')).toHaveCount(0);
  });

  test('a full biggest box offers no bigger box; the note goes with the next change', { tag: '@desktop' }, async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, LARGEST_BOX);
    await fillWith(page, 'en', 'oreo');
    await plus(page, 'en', 'cocoa').click({ force: true });
    const note = section(page).locator('.box__note--full');
    await expect(note).toHaveText(boxFullNote(filledWith(emptyBox(LARGEST_BOX), 'oreo'), t));
    await expect(note.getByRole('button')).toHaveCount(0);
    const filler = fillable('oreo');
    await openFlavour(page, filler);
    await expect(note).toHaveCount(0); // opening another flavour lets the note go
    await plus(page, 'en', filler).click({ force: true });
    await minus(page, 'en', filler).click();
    await expect(section(page).locator('.box__note--full')).toHaveCount(0);
  });
});

test.describe('shortcuts', { tag: '@desktop' }, () => {
  shapesTest('Fill and Mix use the cake pop until another pop shape is picked, shown on the tools; Fill opens six discs; Mix fills evenly; Clear empties and becomes Undo in its place', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    // the second shape on sale (the disc), and a flavour made in it
    const second = shapesOnSale()[1];
    const filler = flavoursSold(second)[1] ?? flavoursSold(second)[0];
    const other = flavourIds.find((id) => id !== filler)!;
    const pop = { flavour: other, shape: shapeOf(other, second) };
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', pop);
    await openTools(page);
    // a disc added doesn't change what the shortcuts use: the cake pop, shown checked
    const shapes = section(page).getByRole('group', { name: t.box.shortcuts.shape });
    await expect(shapes.getByRole('radio', { name: t.box.popShapes.cakepop.label })).toBeChecked();
    await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
    const chooser = section(page).locator('#box-chooser');
    await expect(chooser.getByRole('button')).toHaveCount(flavoursSold('cakepop').length);
    await expect(section(page).getByRole('group', { name: fillLastLabel(boxOf(MIDDLE_BOX, pop), 'cakepop', t) })).toBeVisible();
    // pick the disc: the chooser's line says so
    await shapes.getByRole('radio', { name: t.box.popShapes[second].label }).check();
    await expect(section(page).getByRole('group', { name: fillLastLabel(boxOf(MIDDLE_BOX, pop), second, t) })).toBeVisible();
    await chooser.getByRole('button', { name: t.flavours.items[filler].name }).click();
    await expect(section(page).locator(`.box__stage .boxpic__pop[data-flavour="${filler}"][data-pop-shape="${second}"]`)).toHaveCount(MIDDLE_BOX - 1);

    await section(page).getByRole('button', { name: t.box.shortcuts.clear }).click();
    await expect(live(page)).toHaveText(t.box.live.cleared.replace('{n}', String(MIDDLE_BOX)));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
    // no flash as the box empties: the tally shows the cake pop range then
    await expect(section(page).locator('.box__stage .box__flash')).toHaveCount(0);
    // no note with its own button: the bin's place is Undo now, until the box changes again, and a quiet line says what happened
    await expect(section(page).locator('.box__note')).toHaveCount(0);
    await expect(section(page).locator('.box__toolshead + .box__toolnote')).toHaveText(t.box.live.cleared.replace('{n}', String(MIDDLE_BOX)));
    await expect(section(page).getByRole('button', { name: t.box.shortcuts.clear })).toHaveCount(0);
    await section(page).locator('.box__toolshead').getByRole('button', { name: t.box.undo }).click();
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(MIDDLE_BOX);
    await expect(section(page).locator('.box__clear')).toHaveAccessibleName(t.box.shortcuts.clear);
    await expect(section(page).locator('.box__toolnote')).toHaveCount(0);

    // Mix the rest evenly from a part-filled box, in the shape still picked (the disc), then back to the cake pop
    await section(page).locator('.box__clear').click();
    await add(page, 'en', ...Array<FlavourId>(6).fill(fillable('vanilla')));
    await section(page).getByRole('button', { name: t.box.shortcuts.mixRest }).click();
    expect(await drawnPops(page)).toEqual(popsOf(mixRest(boxOf(MIDDLE_BOX, ...Array<FlavourId>(6).fill(fillable('vanilla'))), second)));
    await section(page).locator('.box__clear').click();
    await section(page).locator('.box__toolshead').getByRole('button', { name: t.box.undo }).click();
    for (let i = 6; i < MIDDLE_BOX; i++) await section(page).locator(`.box__stage .boxpic__pop[data-pop-shape="${second}"]`).first().click();
    await shapes.getByRole('radio', { name: t.box.popShapes.cakepop.label }).check();
    await section(page).getByRole('button', { name: t.box.shortcuts.mixRest }).click();
    const mixed = mixRest(boxOf(MIDDLE_BOX, ...Array<FlavourId>(6).fill(fillable('vanilla'))), 'cakepop');
    expect(await drawnPops(page)).toEqual(popsOf(mixed));

    // a change after a Clear ends its Undo: the bin is back, and its line gone
    await section(page).locator('.box__clear').click();
    await add(page, 'en', 'oreo');
    await expect(section(page).locator('.box__clear')).toHaveAccessibleName(t.box.shortcuts.clear);
    await expect(section(page).locator('.box__toolnote')).toHaveCount(0);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(1);
  });
});

test.describe('size change mid-way', { tag: '@desktop' }, () => {
  test('down: the undo note under the slider names what came out; back up on the same note puts it back; Undo restores', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    const [smallest, next, , start = LARGEST_BOX] = boxSizes;
    const some = ['cocoa', 'cocoa', 'oreo', disc('oreo'), 'oreo', 'funfetti', cakesicle('vanilla'), 'brownie'] as const;
    // two more than the smallest box holds
    const pops = Array.from({ length: next }, (_, i) => some[i % some.length]);
    await setSize(page, start);
    await add(page, 'en', ...pops);
    const before = boxOf(start, ...pops);
    await setSize(page, smallest);
    const note = section(page).locator('.box__stage > .box__note');
    await expect(note).toContainText(sizeDownNote(changeSize(before, smallest).removed, t)!);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(smallest);
    // the note sits under the box's price: the slider and the box above it never moved
    expect((await note.boundingBox())!.y).toBeGreaterThan((await section(page).locator('.box__stage .box__tallyline').boundingBox())!.y);

    // back up one size while the note shows: worked out from the box before, so the last two pops come back
    await setSize(page, next);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(next);
    await expect(note).toHaveCount(0);
    await setSize(page, smallest);
    await note.getByRole('button', { name: t.box.undo }).click();
    await expect(slider(page)).toHaveValue(String(start));
    await expect(slider(page)).toBeFocused();
    expect(await drawnPops(page)).toEqual(popsOf(before));

    await setSize(page, LARGEST_BOX);
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(next);
    await expect(section(page).locator('.box__note')).toHaveCount(0);
  });
});

/* "Your box" before the box is full: aria-disabled but focusable, and a hover, focus, click or tap shows how many pops are to go
   (the words the pinned "N more pops to go" button carried before it went) */
test.describe('the step bar’s hint', () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: hover, focus and a click on "Your box" show how many are to go; Escape, blur and a tap elsewhere hide it @desktop`, async ({
      page,
    }) => {
      const t = words(locale);
      await openBox(page, locale);
      await add(page, locale, 'cocoa');
      const step = stepButton(page, 2);
      const hint = section(page).locator('#box-step-hint');
      const text = toGoLabel(boxOf(SMALLEST_BOX, 'cocoa'), t);
      await expect(step).toHaveAttribute('aria-disabled', 'true');
      await expect(step).not.toHaveAttribute('disabled');
      await expect(step).toHaveAccessibleDescription(text);
      await expect(hint).toBeHidden();
      // a hover shows it (where, the next test); the pointer can move onto it (WCAG 1.4.13), and leaving both hides it
      await step.hover();
      await expect(hint).toBeVisible();
      await expect(hint).toHaveText(text);
      await hint.hover();
      await page.waitForTimeout(400);
      await expect(hint).toBeVisible();
      await page.mouse.move(0, 0);
      await expect(hint).toBeHidden();
      // Escape closes a hover-opened hint too, with focus anywhere
      await step.hover();
      await expect(hint).toBeVisible();
      await expect(step).not.toBeFocused();
      await page.keyboard.press('Escape');
      await expect(hint).toBeHidden();
      await page.mouse.move(0, 0);
      // focus shows it, Escape hides it, blur too
      await step.focus();
      await expect(hint).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(hint).toBeHidden();
      await stepButton(page, 1).focus();
      await step.focus();
      await expect(hint).toBeVisible();
      await stepButton(page, 1).focus();
      await expect(hint).toBeHidden();
      // a click shows it and says it, and stays on filling; a click elsewhere hides it
      const said = await recordLive(page);
      // (aria-disabled reads as not enabled to Playwright: forced past its check, as a visitor's click is not)
      await step.click({ force: true });
      await expect(hint).toBeVisible();
      await expect(heading(page)).toHaveText(fillHeading(locale));
      await expect.poll(said).toContain(text);
      await page.mouse.click(5, 5);
      await expect(hint).toBeHidden();
      // not reached, its words are dimmed in their colour, not with opacity, so its focus ring keeps its full strength
      expect(await step.evaluate((el) => [el, el.parentElement!].map((x) => getComputedStyle(x).opacity))).toEqual(['1', '1']);
      // a full box: no hint, the tab goes to "Your box"
      await fillWith(page, locale, 'oreo');
      await expect(hint).toHaveCount(0);
      await expect(step).not.toHaveAttribute('aria-describedby');
    });
  }

  /* Where it opens, the pills at the very top of the screen (the hardest case): beside them, to their left and centred on their row,
     where the heading leaves room for it (en from 900px; bg's longer heading, from about 1400px), covering nothing; otherwise under
     them, laid over what is there (a tooltip, gone with Escape, a tap elsewhere or the pointer leaving). Either way nothing moves
     and the page doesn't scroll. */
  const places = [
    ['en', 1280, 'beside'],
    ['en', 900, 'beside'],
    ['bg', 1440, 'beside'],
    ['bg', 1280, 'under'],
    ['bg', 1024, 'under'],
    ['en', 768, 'under'],
  ] as const;
  for (const [locale, width, place] of places) {
    test(`${locale} at ${width}px, the pills at the top of the screen: the hint opens ${place} them, moving nothing`, { tag: '@desktop' }, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await openBox(page, locale);
      const before = await pillsAtTop(page);
      const title = () => heading(page).evaluate((el) => el.getBoundingClientRect().top);
      const titleWas = await title();
      await stepButton(page, 2).focus();
      const hint = section(page).locator('#box-step-hint');
      await expect(hint).toBeVisible();
      await expect(hint).toHaveAttribute('data-place', place);
      const got = await page.evaluate(() => {
        const rect = (sel: string) => document.querySelector(sel)!.getBoundingClientRect().toJSON() as DOMRect;
        const words = document.createRange();
        words.selectNodeContents(document.getElementById('box-title')!);
        return {
          hint: rect('#box-step-hint'),
          pills: rect('#box .box__steps ol'),
          size: rect('#box .box__sizervalue'),
          words: [...words.getClientRects()].map((r) => r.toJSON() as DOMRect),
          scrollY,
        };
      });
      const apart = (a: DOMRect, b: DOMRect) => a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right;
      expect(got.hint.top).toBeGreaterThanOrEqual(0);
      expect(Math.abs((await title()) - titleWas), 'the heading stays where it was').toBeLessThan(0.5);
      if (place === 'beside') {
        for (const r of [got.size, ...got.words]) expect(apart(got.hint, r), 'covers nothing').toBe(true);
        expect(Math.abs(got.pills.left - 8 - got.hint.right), '8px left of the pills').toBeLessThanOrEqual(1);
        const middle = (r: DOMRect) => r.top + r.height / 2;
        expect(Math.abs(middle(got.hint) - middle(got.pills)), 'centred on their row').toBeLessThanOrEqual(1);
      } else {
        expect(got.hint.top).toBeGreaterThanOrEqual(got.pills.bottom);
        expect(Math.abs(got.hint.right - got.pills.right), 'right-aligned under "Your box"').toBeLessThanOrEqual(1);
      }
      expect(Math.abs(got.scrollY - before), 'no scroll').toBeLessThanOrEqual(1);
      expect(Math.abs(got.pills.top), 'the pills stay at the top').toBeLessThanOrEqual(1);
    });
  }

  /** Scrolls the step bar to the very top of the screen once the page has settled (its own scroll work after loading done), and
      returns the scroll position */
  async function pillsAtTop(page: Page) {
    const still = async () => {
      const a = await page.evaluate(() => scrollY);
      await page.waitForTimeout(250);
      return a === (await page.evaluate(() => scrollY));
    };
    // every picture and font in (the craft section above measures itself again as its pictures arrive, and moves the page)
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await expect.poll(still, { intervals: [0] }).toBe(true);
    await page.evaluate(() => scrollTo({ top: document.querySelector('#box .box__steps')!.getBoundingClientRect().top + scrollY, behavior: 'instant' }));
    await expect.poll(still, { intervals: [0] }).toBe(true);
    return page.evaluate(() => scrollY);
  }

  test('a tap on a phone shows the hint, and a tap elsewhere hides it; the page keeps its scroll both ways @phone', async ({ page }) => {
    await openBox(page, 'bg');
    const hint = section(page).locator('#box-step-hint');
    // the pills at the very top of the screen: the hint lies over the heading under them, which neither moves nor has the browser
    // scroll the page
    const before = await pillsAtTop(page);
    const titleWas = await heading(page).evaluate((el) => el.getBoundingClientRect().top);
    await stepButton(page, 2).tap({ force: true });
    await expect(hint).toBeVisible();
    await expect(hint).toHaveText(toGoLabel(emptyBox(SMALLEST_BOX), words('bg')));
    const r = (await hint.boundingBox())!;
    expect(r.x).toBeGreaterThanOrEqual(0);
    expect(r.x + r.width).toBeLessThanOrEqual(page.viewportSize()!.width);
    const [pills, title] = await page.evaluate(() =>
      ['#box .box__steps ol', '#box-title'].map((sel) => document.querySelector(sel)!.getBoundingClientRect().toJSON() as DOMRect),
    );
    expect(r.y).toBeGreaterThanOrEqual(pills.bottom);
    expect(Math.abs(title.top - titleWas), 'the heading stays where it was').toBeLessThan(0.5);
    await page.waitForTimeout(300);
    expect(Math.abs((await page.evaluate(() => scrollY)) - before), 'no scroll as it opens').toBeLessThanOrEqual(1);
    expect(Math.abs(pills.top)).toBeLessThanOrEqual(1);
    // the heading's start, clear of the hint at the right
    await heading(page).tap({ position: { x: 4, y: 4 } });
    await expect(hint).toBeHidden();
    await page.waitForTimeout(300);
    expect(Math.abs((await page.evaluate(() => scrollY)) - before), 'no scroll as it closes').toBeLessThanOrEqual(3);
  });
});

/* "Fill and mix with": a section closed on every load, its title and chevron one disclosure, and the bin always at its right */
test.describe('"Fill and mix with"', () => {
  test('closed on every load; the bin is there while it is closed; opening and closing it leaves focus on its button @engines', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    const toggle = section(page).getByRole('button', { name: t.box.shortcuts.shape, exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveAttribute('aria-controls', 'box-tools');
    await expect(section(page).locator('#box-tools')).toBeHidden();
    await expect(section(page).getByRole('button', { name: t.box.shortcuts.fillRest })).toBeHidden();
    const bin = section(page).getByRole('button', { name: t.box.shortcuts.clear, exact: true });
    await expect(bin).toBeVisible();
    await expect(bin).toHaveAttribute('aria-disabled', 'true');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toBeFocused();
    if (shapesOnSale().length > 1) await expect(section(page).getByRole('group', { name: t.box.shortcuts.shape })).toBeVisible();
    await expect(section(page).getByRole('button', { name: t.box.shortcuts.fillRest })).toBeVisible();
    await expect(section(page).getByRole('button', { name: t.box.shortcuts.mixRest })).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    // a reload: closed again
    await toggle.click();
    await add(page, 'en', 'cocoa');
    await page.reload();
    await expect(section(page).locator('.box__steps')).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('Clear and Undo from the header, the section closed: the bin empties the box, Undo in its place puts it back', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await add(page, 'en', 'cocoa', 'oreo');
    await expect(section(page).locator('.box__toolsbtn')).toHaveAttribute('aria-expanded', 'false');
    const head = section(page).locator('.box__toolshead');
    const bin = head.getByRole('button', { name: t.box.shortcuts.clear, exact: true });
    await expect(bin).not.toHaveAttribute('aria-disabled');
    // an icon alone: named "Empty the box", and titled so for a mouse
    await expect(bin).toHaveAttribute('title', t.box.shortcuts.clear);
    await bin.click();
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
    const undo = head.getByRole('button', { name: t.box.undo, exact: true });
    await expect(undo).toBeVisible();
    await expect(undo).toHaveText(t.box.undo);
    await expect(head.locator('+ .box__toolnote')).toHaveText(clearNote(boxOf(SMALLEST_BOX, 'cocoa', 'oreo'), t)!);
    await undo.click();
    expect(await drawnPops(page)).toEqual(popsOf(boxOf(SMALLEST_BOX, 'cocoa', 'oreo')));
    await expect(bin).toBeVisible();
  });
});

test.describe('step bar', { tag: '@desktop' }, () => {
  test('two steps: "Your box" is aria-disabled until the box is full, then it jumps both ways', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await expect(section(page).locator('.box__steps button')).toHaveCount(2);
    await expect(stepButton(page, 1)).toHaveAttribute('aria-current', 'step');
    await expect(stepButton(page, 2)).toHaveAttribute('aria-disabled', 'true');
    await stepButton(page, 2).click({ force: true });
    await expect(heading(page)).toHaveText(fillHeading('en'));
    // the tabs keep their places as the count and then the box price arrive, to the pixel a "12/12" is wider than the room kept for it
    const places = () => section(page).locator('.box__steps li').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().left)));
    const before = await places();
    await fillWith(page, 'en', 'oreo');
    for (const [i, left] of (await places()).entries()) expect(Math.abs(left - before[i])).toBeLessThanOrEqual(1);
    // a full box: the tab goes there as "See your box" does
    await expect(stepButton(page, 2)).not.toHaveAttribute('aria-disabled');
    await stepButton(page, 2).click();
    await expect(heading(page)).toHaveText(stepHeading('done', emptyBox(SMALLEST_BOX), t));
    await stepButton(page, 1).click();
    await seeYourBox(page, 'en').click();
    await expect(heading(page)).toHaveText(stepHeading('done', emptyBox(SMALLEST_BOX), t));
    await stepButton(page, 1).click();
    await expect(heading(page)).toHaveText(fillHeading('en'));
    await stepButton(page, 2).click();
    await expect(heading(page)).toHaveText(stepHeading('done', emptyBox(SMALLEST_BOX), t));
  });
});

test.describe('"Your box"', () => {
  // Firefox and WebKit take the English path only (#31's second cut for the CI budget); Chromium and the phone take both
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: the big price, the summary, the finish buttons and the way back${locale === 'en' ? ' @engines' : ''}`, async ({ page, browserName }) => {
      const t = words(locale);
      await page.clock.install();
      await openBox(page, locale);
      const box = await toDone(page, locale);
      const summary = boxSummary(box, t, locale)!;
      await expect(heading(page)).toHaveText(stepHeading('done', box, t));
      await expect(section(page).locator('.box__bigprice')).toHaveText(formatPrice(boxPrice(box)!, locale));
      await expect(section(page).locator('.box__done .box__samplemark')).toHaveCount(hasSamplePrice(box) ? 1 : 0);
      expect(await section(page).locator('.box__summary').textContent()).toBe(summary);
      // the order as a receipt: a row per flavour with its sum, then the total; the message itself folded under it
      const order = boxOrder(box, t, locale)!;
      const rows = section(page).locator('.box__orderline');
      await expect(rows).toHaveCount(order.lines.length);
      for (const [i, line] of order.lines.entries()) {
        await expect(rows.nth(i).locator('.box__ordername')).toHaveText(line.name);
        await expect(rows.nth(i).locator('.box__orderprice')).toHaveText(line.price);
      }
      await expect(section(page).locator('.box__ordertotal b')).toHaveText(order.total);
      await expect(section(page).locator('.box__summary')).toBeHidden();
      await section(page).getByText(t.box.order.message).click();
      await expect(section(page).locator('.box__summary')).toBeVisible();
      if (ORDER_CHANNELS.some(({ id }) => id === 'whatsapp'))
        await expect(section(page).getByRole('link', { name: t.box.finish.whatsapp })).toHaveAttribute('href', whatsappUrl(summary));
      await expect(section(page).getByRole('link', { name: new RegExp(`^${t.box.finish.call}`) })).toHaveAttribute('href', telUrl());
      await expect(section(page).getByRole('button', { name: t.box.finish.copy, exact: true })).toBeVisible();

      // Send: the note that it still has to be sent there, with the "didn't open" help under it, and both in #box-live (without Viber, "Copied")
      await expect(section(page).getByRole('button', { name: t.box.finish.send })).toHaveCount(onViber ? 1 : 0);
      await copyingButton(page, locale).click();
      const said = section(page).locator('.box__said p');
      // Firefox and WebKit may refuse the copy (#31 decision 4)
      if (browserName === 'chromium') await expect(said).toHaveText(copiedLines(locale));
      else await expect(said.first()).toHaveText(new RegExp(`^(${[copiedLines(locale)[0], copiedLines(locale, false)[0]].map(escape).join('|')})$`));
      await page.clock.runFor(500);
      await expect(live(page)).toHaveText((await said.allTextContents()).join(' '));

      await stepButton(page, 1).click();
      await expect(heading(page)).toHaveText(fillHeading(locale));
      await expect(slider(page)).toHaveValue(String(MIDDLE_BOX));
    });
  }

  test('a box with discs and cakesicles: the summary lists each pop shape, and the price is marked a sample while it is one', { tag: '@desktop' }, async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    const some = [cakesicle('cocoa'), disc('oreo'), disc('oreo'), 'cocoa', 'cocoa', cakesicle('oreo')] as const;
    const pops = Array.from({ length: SMALLEST_BOX }, (_, i) => some[i % some.length]);
    await add(page, 'en', ...pops);
    await seeYourBox(page, 'en').click();
    const box = boxOf(SMALLEST_BOX, ...pops);
    expect(await section(page).locator('.box__summary').textContent()).toBe(boxSummary(box, t, 'en'));
    await expect(section(page).locator('.box__done .box__samplemark')).toHaveText(hasSamplePrice(box) ? [sampleMark('total', t)] : []);
  });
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
      const box = await toDone(page, locale);
      const record = await page.evaluate(() => localStorage.getItem('pops-box'));
      const viber = onViber && page.waitForEvent('requestfailed', (request) => request.url().startsWith('viber:'));
      await copyingButton(page, locale).click();
      if (viber) expect((await viber).url()).toBe(viberChatUrl(boxSummary(box, t, locale)!));
      await expect(section(page).locator('.box__said p')).toHaveText(copiedLines(locale));
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(boxSummary(box, t, locale));
      expect(await page.evaluate(() => localStorage.getItem('pops-box'))).toBe(record);
      await expect(section(page).locator('.box__done .boxpic__pop')).toHaveCount(MIDDLE_BOX);

      await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
      await expect(section(page).locator('.box__said')).toHaveText(t.box.finish.copied);
    }
  });

  // the browser's "open this app?" question takes the focus for as long as it stays open; nothing tells the page what was answered
  for (const locale of onViber ? (['en', 'bg'] as const) : [])
    test(`${locale}: after Send the note and the "didn’t open" help stay, however long the browser’s question is open`, async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['clipboard-read', 'clipboard-write']);
      await page.clock.install();
      await openBox(page, locale);
      await toDone(page, locale);
      await copyingButton(page, locale).click();
      const said = section(page).locator('.box__said p');
      await expect(said).toHaveText(copiedLines(locale));
      for (const event of ['blur', 'focus']) {
        await page.evaluate((name) => dispatchEvent(new Event(name)), event);
        await page.clock.runFor(10_000);
        await expect(said).toHaveText(copiedLines(locale));
      }
    });

  test('without permission the textarea fallback copies', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await toDone(page, 'en');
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
    const box = await toDone(page, 'en');
    await copyingButton(page, 'en').click();
    await expect(section(page).locator('.box__summary')).toBeFocused();
    expect(await page.evaluate(() => getSelection()?.toString())).toBe(boxSummary(box, t, 'en'));
    await expect(live(page)).toHaveText(copiedLines('en', false).join(' '));
    // Copy alone says only that
    await section(page).getByRole('button', { name: t.box.finish.copy, exact: true }).click();
    await expect(section(page).locator('.box__summary')).toBeFocused();
    await expect(section(page).locator('.box__said p')).toHaveText([t.box.finish.copyFailed]);
  });
});

test.describe('the picture', { tag: '@desktop' }, () => {
  // every size has its own picture (lib/box-art.ts): grids, and honeycombs at 14, 16 and 22
  for (const size of boxSizes) {
    test(`box of ${size}: one pop and one shadow per filled slot, on its slot centre; the ratio; a tap takes out that slot`, async ({
      page,
    }) => {
      const art = boxArt[size];
      const [x0, y0, x1, y1] = art.box;
      await openBox(page, 'en');
      await setSize(page, size);
      await fillWith(page, 'en', 'cocoa');
      // empty two slots
      await tapSlot(page, size, 1);
      await tapSlot(page, size, size - 1);
      // the picture at rest: the pointer off the pops (a hovered pop lifts a little) and every drop, lift and hover run to its end
      await page.mouse.move(0, 0);
      await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
      const pic = bigBox(page);
      const rect = (await pic.boundingBox())!;
      expect(rect.width / rect.height).toBeCloseTo((x1 - x0) / (y1 - y0), 2);
      // #25 measured "about"; the insert's margin grew to give a Large pop room by the wall, so each box is a touch squarer; every
      // size is landscape
      const ratio = ({ 6: 1.4, 12: 1.28, 24: 1.46 } as Partial<Record<BoxSize, number>>)[size];
      if (ratio) expect(Math.abs(rect.width / rect.height - ratio)).toBeLessThan(0.04);
      expect(rect.width / rect.height).toBeGreaterThan(1);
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

/* A hole's lip hides the edge of its pop. Where the box lands between two pixels of the screen, a browser can draw a pop up to half a
   pixel off its hole, so nothing but a clip on the pop itself can keep its colour inside the lip: look for cocoa red in a ring just
   outside each hole, on a phone-sized screen at 3x, in the two boxes with the smallest holes, wherever the box lands. */
test.describe('the picture on a phone', { tag: '@desktop' }, () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
  for (const size of boxSizes.filter((each) => each === 22 || each === 24)) {
    test(`box of ${size}: no pop shows outside its hole's lip`, async ({ page }) => {
      const art = boxArt[size];
      const [x0, y0, x1] = art.box;
      await openBox(page, 'en');
      await setSize(page, size);
      await fillWith(page, 'en', 'cocoa');
      await page.mouse.move(0, 0);
      const pic = bigBox(page);
      for (let eighths = 0; eighths < 8; eighths++) {
        await section(page).locator('.box__stage').evaluate((el, top) => ((el as HTMLElement).style.marginTop = top), `${eighths / 8}px`);
        // the box whole on the screen, so the phone's pinned strip (its own little cocoa pops) has slid away and covers none of it
        await pic.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await expect(section(page).locator('.box__strip')).not.toHaveAttribute('data-shown', '');
        await page.evaluate(() => document.getAnimations().forEach((a) => a.finish()));
        const rect = await pic.evaluate((el) => (({ x, y, width }) => ({ x, y, width }))(el.getBoundingClientRect()));
        const { data, info } = await sharp(await pic.screenshot()).removeAlpha().raw().toBuffer({ resolveWithObject: true });
        const scale = (rect.width * 3) / (x1 - x0); // device px of the screenshot per px of the picture
        // the screenshot begins at a whole pixel, the box a little after it
        const [left, top] = [(rect.x % 1) * 3, (rect.y % 1) * 3];
        const red: string[] = [];
        art.balls.forEach(([bx, by], slot) => {
          const cx = (bx - x0) * scale + left, cy = (by - y0) * scale + top;
          // from just outside the lip to past where any pop could reach
          const r0 = art.ballR * 1.0 * scale, r1 = art.ballR * 1.12 * scale;
          for (let y = Math.floor(cy - r1); y <= cy + r1; y++) for (let x = Math.floor(cx - r1); x <= cx + r1; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
            if (d < r0 || d > r1 || x < 0 || y < 0 || x >= info.width || y >= info.height) continue;
            const i = (y * info.width + x) * 3, [r, g, b] = [data[i], data[i + 1], data[i + 2]];
            if (r - Math.max(g, b) > 28) red.push(`slot ${slot} (${x}, ${y}): ${r},${g},${b}`);
          }
        });
        expect(red.slice(0, 8), `${red.length} pop-coloured pixels outside the lips, ${eighths}/8 px down`).toEqual([]);
      }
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
      await setSize(page, LARGEST_BOX);
      await add(page, 'bg', cakesicle('brownie'));
      await fillWith(page, 'bg', 'brownie');
      await expectNoOverflow(page, width);
      await seeYourBox(page, 'bg').click();
      await expectNoOverflow(page, width);
    });
  }
});

test.describe('layout', { tag: '@desktop' }, () => {
  test('the price line stays in one place across the column as the slider runs from end to end; the box is centred over it', async ({
    page,
  }) => {
    await openBox(page, 'en');
    const centre = (sel: string) => section(page).locator(sel).first().evaluate((el) => Math.round(el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2));
    const line = await centre('.box__stage .box__tallyline');
    for (const size of [SMALLEST_BOX, MIDDLE_BOX, LARGEST_BOX]) {
      await setSize(page, size);
      expect(await centre('.box__stage .box__tallyline'), String(size)).toBe(line);
      expect(Math.abs((await centre('.box__stage > .boxpic:not(.boxpic--leaving)')) - line), String(size)).toBeLessThanOrEqual(1);
    }
  });

  for (const [width, height] of [
    [1440, 900],
    [360, 740],
  ] as const) {
    test(`at ${width}px, the price line holds still while the slider runs from end to end, the box centred in the frame it changes in`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await openBox(page, 'en');
      // where it is on the page, not on the screen (a key press on the slider may scroll)
      const top = () => section(page).locator('.box__stage .box__tallyline').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
      const at = await top();
      for (const size of boxSizes.slice(1)) {
        await setSize(page, size);
        expect(Math.abs((await top()) - at), String(size)).toBeLessThanOrEqual(2);
      }
    });
  }

  test('a size-down note comes under the price, left of the flavours: the flavour list doesn’t move', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await fillWith(page, 'en', 'oreo');
    // where the list starts on the page (not on the screen: a key press on the slider may scroll it)
    const listTop = () => section(page).locator('.box__flavours').evaluate((el) => Math.round(el.getBoundingClientRect().top + scrollY));
    const before = await listTop();
    await setSize(page, SMALLEST_BOX);
    await expect(section(page).locator('.box__stage > .box__note')).toBeVisible();
    expect(await listTop()).toBe(before);
  });

  for (const width of [320, 360, 1024, 1440]) {
    for (const locale of ['en', 'bg'] as const) {
      test(`${locale} at ${width}px: every tool and pop shape label on one line`, async ({ page }) => {
        await page.setViewportSize({ width, height: 800 });
        await openBox(page, locale);
        await openTools(page);
        const wrapped = await section(page)
          .locator('.box__shortcuts > button')
          .evaluateAll((els) =>
            els.filter((el) => el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().height > 46).map((el) => el.textContent),
          );
        expect(wrapped).toEqual([]);
        const labels = await section(page)
          .locator('.box__segface > span:last-child')
          .evaluateAll((els) =>
            els
              .filter((el) => {
                const oneLine = 1.5 * parseFloat(getComputedStyle(el).fontSize);
                return el.scrollWidth > el.clientWidth + 1 || el.getBoundingClientRect().height > oneLine;
              })
              .map((el) => el.textContent),
          );
        expect(labels).toEqual([]);
      });
    }
  }

  shapesTest('the pop shape choice and the two tools under it share one width, edge for edge', async ({ page }) => {
    await openBox(page, 'en');
    await openTools(page);
    const edges = (sel: string) =>
      section(page)
        .locator(sel)
        .evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => [Math.round(r.left), Math.round(r.right)]));
    const segs = await edges('.box__seg');
    const tools = await edges('.box__shortcuts > button');
    expect(tools).toHaveLength(2);
    expect([tools[0][0], tools[1][1]]).toEqual([segs[0][0], segs.at(-1)![1]]);
    expect(Math.abs(tools[0][1] - tools[0][0] - (tools[1][1] - tools[1][0]))).toBeLessThanOrEqual(1);
  });
});

test.describe('images', { tag: '@desktop' }, () => {
  test('pops are fetched while the section is near the screen; the box picture on show, then every size’s once the slider is about to be used', async ({
    page,
  }) => {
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
    // the section opens on the smallest box
    await expect(bigBox(page).locator('.boxpic__plate')).toHaveJSProperty('complete', true);
    expect(asked.has(boxArt[SMALLEST_BOX].picture)).toBe(true);
    expect(asked.has(boxArt[MIDDLE_BOX].picture)).toBe(false);
    expect(asked.has(boxArt[LARGEST_BOX].picture)).toBe(false);
    // focus on the slider (or a pointer down on it): every size's picture and layers, so a fast first drag never waits on a tray
    await slider(page).focus();
    await expect.poll(() => boxSizes.flatMap((size) => boxFiles(size)).filter((src) => !asked.has(src)).length).toBe(0);
  });
});

/* The lineups' pictures are lazy (most sit in closed flavours), and fetched as the section nears with the box pops; the shape
   choice's are not. (How far ahead a browser starts a lazy picture depends on its connection, so the attribute is what is checked.) */
test.describe('shape pictures', { tag: '@desktop' }, () => {
  test('a flavour’s lineup is lazy and the shape choice’s pictures are not; all of them are fetched once the section is near', async ({ page }) => {
    const asked = new Set<string>();
    page.on('request', (request) => asked.add(new URL(request.url()).pathname));
    const lineups = flavourIds.flatMap((id) => shapesSold(id).map((shape) => shapeArt(shape, id).src));
    await openBox(page, 'en');
    await expect(section(page).locator('.box__shapes .box__shapepic')).toHaveCount(lineups.length);
    expect(await section(page).locator('.box__shapes .box__shapepic:not([loading="lazy"])').count()).toBe(0);
    expect(await section(page).locator('.box__fillshape .box__shapepic[loading]').count()).toBe(0);
    await section(page).scrollIntoViewIfNeeded();
    await expect.poll(() => lineups.filter((src) => !asked.has(src)).length).toBe(0);
  });
});

test.describe('phone strip', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('the strip’s short tally: the count and the price, without the words', async ({ page }) => {
    await openBox(page, 'en');
    await add(page, 'en', 'cocoa', 'oreo');
    const strip = section(page).locator('.box__strip');
    await page.evaluate(() => scrollBy(0, (({ bottom, height }) => bottom - height / 4)(document.querySelector('.box__stage .boxpic')!.getBoundingClientRect())));
    await expect(strip).toHaveAttribute('data-shown', '');
    const short = stripTally(boxOf(SMALLEST_BOX, 'cocoa', 'oreo'), 'en');
    await expect(strip.locator('.box__tallytext')).toHaveText(`${short.count} · ${short.price}`);
  });

  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: the strip’s count and price stay on one line and on the screen, for a full 10, 16 and biggest box`, async ({ page }) => {
      await openBox(page, locale);
      const strip = section(page).locator('.box__strip');
      for (const size of boxSizes.filter((each) => [10, 16, LARGEST_BOX].includes(each))) {
        await setSize(page, size);
        await fillWith(page, locale, 'cocoa');
        await page.evaluate(() => scrollBy(0, (({ bottom, height }) => bottom - height / 4)(document.querySelector('.box__stage .boxpic')!.getBoundingClientRect())));
        await expect(strip).toHaveAttribute('data-shown', '');
        const text = strip.locator('.box__tallytext');
        const fontSize = await text.evaluate((el) => parseFloat(getComputedStyle(el.querySelector('b')!).fontSize));
        const box = (await text.boundingBox())!;
        expect(box.height, String(size)).toBeLessThan(fontSize * 1.6);
        expect(box.x + box.width, String(size)).toBeLessThanOrEqual(360);
        // the tools into the middle of the screen first: the pinned strip never covers Clear when it's pressed
        await section(page).locator('.box__clear').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        await section(page).locator('.box__clear').click();
        await page.evaluate(() => scrollTo({ top: document.getElementById('box-title')!.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
      }
    });
  }

  test('the price flash sits by the price line, clear of the box', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, boxSizes[1]);
    await fillWith(page, 'en', 'cocoa');
    await setSize(page, SMALLEST_BOX);
    const flash = section(page).locator('.box__stage .box__flash');
    await expect(flash).toBeVisible();
    const [f, pic] = [(await flash.boundingBox())!, (await bigBox(page).boundingBox())!];
    // under the box, or (a phone's smaller box) beside its corner
    expect(f.y >= pic.y + pic.height || f.x >= pic.x + pic.width, JSON.stringify({ f, pic })).toBe(true);
  });

  test('the box-full note shows in the strip only while the note itself is out of sight; scroll padding follows the strip', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await add(page, 'en', 'cocoa', 'oreo');
    await fillWith(page, 'en', 'funfetti');
    const strip = section(page).locator('.box__strip');
    await page.evaluate(() => scrollBy(0, (({ bottom, height }) => bottom - height / 4)(document.querySelector('.box__stage .boxpic')!.getBoundingClientRect())));
    await expect(strip).toHaveAttribute('data-shown', '');
    await plus(page, 'en', 'oreo').click({ force: true });
    const inFlow = section(page).locator('.box__panel .box__note--full');
    // in sight, clear of the strip and the pinned button (it follows the open flavour's three pop shapes, so it may start under the button)
    await inFlow.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await expect(strip).toHaveAttribute('data-shown', '');
    await expect(inFlow).toBeInViewport();
    await expect(strip.locator('.box__stripnote')).toHaveCount(0);
    // the note scrolled up under the strip: its copy shows there instead
    await page.evaluate(() => scrollBy(0, document.querySelector('.box__panel .box__note--full')!.getBoundingClientRect().top - 20));
    const full = filledWith(boxOf(SMALLEST_BOX, 'cocoa', 'oreo'), 'funfetti');
    await expect(strip.locator('.box__stripnote')).toHaveText(boxFullNote(full, t));
    // a tap on the strip then brings the note itself back into view
    await strip.click();
    await expect(inFlow).toBeInViewport();
    await scrollBackDown(page);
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
    test(`${locale}: the heading, what a box holds, and the line`, async ({ page, request }) => {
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
      await expect(heading(page)).toHaveText(fillHeading(locale));
      await expect(section(page).getByRole('button')).toHaveCount(0);
      await expect(section(page).getByRole('slider')).toHaveCount(0);
      await expect(section(page).locator('.box__sizesline')).toHaveText(t.box.sizesLine);
      await expect(section(page)).toBeInViewport();
    });
  }
});

test('an add says what changed in #box-live', { tag: '@desktop' }, async ({ page }) => {
  const t = words('bg');
  await openBox(page, 'bg');
  await setSize(page, MIDDLE_BOX);
  await add(page, 'bg', disc('cocoa'));
  await expect(live(page)).toHaveText(popMessage(boxOf(MIDDLE_BOX, disc('cocoa')), disc('cocoa'), t, 'bg'));
});

/* -- helpers -- */

/** Puts the box-full note back under the strip, for the checks that follow a tap on the strip */
async function scrollBackDown(page: Page) {
  await page.evaluate(() => scrollBy(0, document.querySelector('.box__panel .box__note--full')!.getBoundingClientRect().top - 20));
}

/** A pointer tap on a slot's centre (in the picture the box is drawn in) */
async function tapSlot(page: Page, size: BoxSize, slot: number) {
  const art = boxArt[size];
  const [x0, y0, x1, y1] = art.box;
  const pic = bigBox(page);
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
