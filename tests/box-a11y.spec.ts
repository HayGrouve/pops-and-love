import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { flavourIds } from '../dictionaries';
import { changeSize, emptyBox, mixRest, popCounts, sizeUpAndAdd } from '../lib/box';
import {
  addLabel,
  boxFullMessage,
  boxLabel,
  clearNote,
  didntOpenNote,
  fillLastLabel,
  fillRestMessage,
  flavourButtonName,
  mixRestMessage,
  popMessage,
  sizeDownMessage,
  sizeName,
  shapesGroupLabel,
  sizeUpMessage,
  stepBarName,
  stepHeading,
  takeOutLabel,
  undoMessage,
} from '../lib/box-text';
import type { Locale } from '../lib/i18n';
import { popShapes } from '../lib/pop-shape';
import {
  add,
  boxOf,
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
  plus,
  recordLive,
  section,
  seeYourBox,
  setSize,
  slider,
  stepButton,
  toDone,
  words,
} from './box-helpers';

/*
 * Create your box, accessibility (#27), on the sample build (issue #31, box-a11y.spec.ts). axe and the strings run in desktop
 * Chromium and on the phone; keyboard and focus (@focus) in desktop Chromium, Firefox and WebKit, where focus behaviour differs.
 * Under reduced motion, like a11y.spec.ts. Strings come from the dictionaries through lib/box-text.
 */
test.use({ reducedMotion: 'reduce' });

const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function axe(page: Page, include?: string) {
  // Stacked layouts pin "N more pops to go" to the bottom of the screen while the flavours scroll under it; axe's target-size
  // would count whatever row it covers at that moment as too small. With the end of the list on screen it stands in its own place.
  await page.evaluate(() => {
    const panel = document.querySelector('.box__panel');
    if (panel && matchMedia('(max-width: 899px)').matches) panel.scrollIntoView({ block: 'end', behavior: 'instant' });
  });
  // The price flash fades out over 1.8 s: caught part-way, its contrast is whatever the fade has reached. It is aria-hidden, says
  // what the tally and #box-live already say, and at rest it is the page's own accent and muted text.
  const builder = new AxeBuilder({ page }).withTags(tags).exclude('.box__flash');
  if (include) builder.include(include);
  const results = await builder.analyze();
  return results.violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target.join(' ')) }));
}

/* -- axe on #27's states, as they are now -- */
test.describe('axe', () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: opening; part filled in mixed pop shapes, with the box-full note, the chooser open, the size-down undo note; "Your box" with the "didn't open" note`, async ({
      page,
    }) => {
      const t = words(locale);
      await page.clock.install();
      await openBox(page, locale);
      await section(page).scrollIntoViewIfNeeded();
      expect(await axe(page, '#box'), 'opening').toEqual([]);

      await setSize(page, 12);
      await add(page, locale, 'raspberry', cakesicle('lemon'), disc('lemon'));
      expect(await axe(page, '#box'), 'part filled').toEqual([]);

      await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
      await expect(section(page).locator('#box-chooser')).toBeVisible();
      expect(await axe(page, '#box'), 'chooser open').toEqual([]);

      await section(page).locator('#box-chooser button').first().click();
      await plus(page, locale, 'lemon').click({ force: true });
      await expect(section(page).locator('.box__note--full')).toBeVisible();
      expect(await axe(page, '#box'), 'box-full note').toEqual([]);

      await setSize(page, 6);
      await expect(section(page).locator('.box__stage > .box__note')).toBeVisible();
      expect(await axe(page, '#box'), 'size-down undo note').toEqual([]);

      // the 6 kept the first six pops: full
      await seeYourBox(page, locale).click();
      await section(page).getByRole('button', { name: t.box.finish.send }).click();
      await page.clock.runFor(2500);
      await expect(section(page).locator('.box__said')).toHaveText(didntOpenNote(t, locale)!);
      expect(await axe(page, '#box'), '"Your box", didn’t open').toEqual([]);
    });
  }

  test('filling on a phone with the strip showing', { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openBox(page, 'bg');
    await setSize(page, 12);
    await add(page, 'bg', 'raspberry');
    await page.evaluate(() => scrollBy(0, document.querySelector('.box__stage .boxpic')!.getBoundingClientRect().bottom - 40));
    await expect(section(page).locator('.box__strip')).toHaveAttribute('data-shown', '');
    expect(await axe(page, '#box')).toEqual([]);
  });

  for (const path of ['/en', '/bg', '/en/privacy', '/bg/privacy']) {
    test(`the whole flag-on page ${path}`, async ({ page }) => {
      await page.goto(path);
      if (!path.includes('privacy')) await expect(page.locator('.pops.live')).toHaveCount(1);
      expect(await axe(page)).toEqual([]);
    });
  }
});

/* -- #box-live: in the DOM and empty from load, the exact strings, one message per burst, nothing else live -- */
test.describe('#box-live', { tag: '@desktop' }, () => {
  test('served empty, outside the steps; the only live thing in the section; nothing assertive', async ({ page, request }) => {
    const html = await (await request.get('/en')).text();
    expect(html).toContain('<p class="sr-only" id="box-live" aria-live="polite"></p>');
    await openBox(page, 'en');
    await expect(live(page)).toHaveText('');
    expect(await page.locator('#box-live').evaluate((el) => !!el.closest('.box__step'))).toBe(false);
    await expect(section(page).locator('[aria-live]')).toHaveCount(1);
    // no <output> either: it would be a live region of its own
    await expect(section(page).locator('[role="alert"], [role="status"], [aria-live="assertive"], output')).toHaveCount(0);
  });

  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: each action's exact words`, async ({ page }) => {
      const t = words(locale);
      await openBox(page, locale);
      await setSize(page, 12);
      await add(page, locale, 'raspberry');
      let box = boxOf(12, 'raspberry');
      await expect(live(page)).toHaveText(popMessage(box, { flavour: 'raspberry', shape: 'cakepop' }, t, locale));
      await minus(page, locale, 'raspberry').click();
      await expect(live(page)).toHaveText(popMessage(emptyBox(12), { flavour: 'raspberry', shape: 'cakepop' }, t, locale));

      await add(page, locale, cakesicle('lemon'), cakesicle('lemon'));
      box = boxOf(12, cakesicle('lemon'), cakesicle('lemon'));
      await fillWith(page, locale, 'raspberry');
      // the shortcuts fill in cake pops, whatever was added last
      const full = filledWith(box, 'raspberry', 'cakepop');
      await expect(live(page)).toHaveText(fillRestMessage(box, full, { flavour: 'raspberry', shape: 'cakepop' }, t, locale)!);

      await plus(page, locale, 'lemon', 'disc').click({ force: true });
      await expect(live(page)).toHaveText(boxFullMessage(full, t));
      await section(page).locator('.box__note--full button').click();
      const after = sizeUpAndAdd(full, 'lemon', 'disc')!;
      await expect(live(page)).toHaveText(sizeUpMessage(after, disc('lemon'), t, locale));

      const mixed = mixRest(after, 'cakepop');
      await section(page).getByRole('button', { name: t.box.shortcuts.mixRest }).click();
      await expect(live(page)).toHaveText(mixRestMessage(after, mixed, t, locale)!);

      await section(page).getByRole('button', { name: t.box.shortcuts.clear }).click();
      await expect(live(page)).toHaveText(clearNote(mixed, t)!);
      await section(page).getByRole('button', { name: t.box.undo }).click();
      await expect(live(page)).toHaveText(undoMessage('clear', mixed, t, locale));

      await setSize(page, 6);
      const down = changeSize(mixed, 6);
      await expect(live(page)).toHaveText(sizeDownMessage(6, down.removed, t)!);
      await section(page).getByRole('button', { name: t.box.undo }).click();
      await expect(live(page)).toHaveText(undoMessage('size', mixed, t, locale));
      // moving to "Your box" takes the last step's words out of the region: the heading says where we are
      await seeYourBox(page, locale).click();
      await expect(live(page)).toHaveText('');
    });
  }

  test('down then straight back up, inside the 400 ms: nothing about pops coming out is said, as nothing came out', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, 12);
    await fillWith(page, 'en', 'lemon');
    await expect(live(page)).not.toHaveText('');
    const said = await recordLive(page);
    await slider(page).focus();
    await page.evaluate(() => {
      const range = document.getElementById('box-size') as HTMLInputElement;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      for (const v of ['10', '12']) {
        set.call(range, v);
        range.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    await expect(slider(page)).toHaveValue('12');
    await page.waitForTimeout(700);
    expect(await said()).toEqual([]);
    await expect(live(page)).toHaveText('');
  });

  test('five quick + presses give one message, with the final state', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, 12);
    await openFlavour(page, 'caramel');
    const said = await recordLive(page);
    await page.evaluate((label) => {
      const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      for (let i = 0; i < 5; i++) button.click();
    }, addLabel('caramel', 'disc', t));
    const box = boxOf(12, ...Array(5).fill(disc('caramel')));
    await expect(live(page)).toHaveText(popMessage(box, disc('caramel'), t, 'en'));
    expect(await said()).toEqual([popMessage(box, disc('caramel'), t, 'en')]);
  });

  test('moving the slider without taking anything out says nothing more: the slider says its own value', async ({ page }) => {
    await openBox(page, 'en');
    await add(page, 'en', 'raspberry');
    await expect(live(page)).not.toHaveText('');
    const said = await recordLive(page);
    await setSize(page, 14);
    await page.waitForTimeout(600);
    expect(await said()).toEqual([]);
  });
});

/* -- Semantics -- */
test.describe('semantics', { tag: '@desktop' }, () => {
  test('the box size slider: a native range named by its label, 6 to 24 in steps of 2, its value in words', async ({ page }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      const range = section(page).getByRole('slider', { name: t.box.sizeLabel, exact: true });
      await expect(range).toHaveCount(1);
      await expect(range).toHaveAttribute('type', 'range');
      await expect(range).toHaveAttribute('min', '6');
      await expect(range).toHaveAttribute('max', '24');
      await expect(range).toHaveAttribute('step', '2');
      await expect(range).toHaveAttribute('aria-valuetext', sizeName(6, t));
      // the large value beside the label is the same words, hidden: the slider says them
      await expect(section(page).locator('.box__sizervalue')).toHaveAttribute('aria-hidden', 'true');
      await expect(section(page).locator('.box__ticks')).toHaveAttribute('aria-hidden', 'true');
      await setSize(page, 18);
      await expect(range).toHaveAttribute('aria-valuetext', sizeName(18, t));
    }
  });

  test('flavours: a disclosure each, one open at a time; the open one a named group of − then + per pop shape', async ({ page }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      await setSize(page, 12);
      await add(page, locale, 'raspberry', cakesicle('raspberry'), 'lemon');
      const box = boxOf(12, 'raspberry', cakesicle('raspberry'), 'lemon');
      for (const flavour of flavourIds) {
        const button = flavourButton(page, flavour);
        await expect(button).toHaveAccessibleName(flavourButtonName(flavour, popCounts(box)[flavour], t));
        await expect(button).toHaveAttribute('aria-controls', `box-shapes-${flavour}`);
      }
      await expect(section(page).locator('.box__flavourbtn[aria-expanded="true"]')).toHaveCount(1);
      const group = section(page).getByRole('group', { name: shapesGroupLabel('lemon', t), exact: true });
      await expect(group).toHaveAttribute('id', 'box-shapes-lemon');
      const buttons = group.getByRole('button');
      await expect(buttons).toHaveCount(6);
      for (const [i, shape] of popShapes.entries()) {
        await expect(buttons.nth(2 * i)).toHaveAccessibleName(takeOutLabel('lemon', shape, t));
        await expect(buttons.nth(2 * i + 1)).toHaveAccessibleName(addLabel('lemon', shape, t));
      }
      // closed flavours' pop shapes are hidden, out of the tab order and the tree
      await expect(section(page).getByRole('button', { name: addLabel('raspberry', 'cakepop', t), exact: true })).toHaveCount(0);
      const img = section(page).locator('.box__stage [role="img"]');
      await expect(img).toHaveCount(1);
      await expect(img).toHaveAttribute('aria-label', boxLabel(box, t));
      await expect(img.locator('button, [tabindex], a')).toHaveCount(0);
      await expect(img).not.toHaveAttribute('tabindex');
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('a click from assistive technology (detail 0) on the box takes out no pop', async ({ page }) => {
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await section(page).locator('.box__stage [role="img"]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 4 }));
    });
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(6);
  });

  test('the step bar: a nav named "Steps" with two steps, aria-current="step", #27’s names', async ({ page }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      const nav = section(page).getByRole('navigation', { name: t.box.steps.aria });
      await expect(nav.getByRole('button')).toHaveCount(2);
      await expect(nav.getByRole('button').nth(0)).toHaveAccessibleName(stepBarName('fill', emptyBox(6), t, locale));
      await expect(nav.getByRole('button').nth(0)).toHaveAttribute('aria-current', 'step');
      const box = await toDone(page, locale);
      await expect(nav.getByRole('button').nth(0)).toHaveAccessibleName(stepBarName('fill', box, t, locale));
      await expect(nav.getByRole('button').nth(1)).toHaveAccessibleName(stepBarName('done', box, t, locale));
      await expect(nav.getByRole('button').nth(1)).toHaveAttribute('aria-current', 'step');
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('the "Fill the rest with…" disclosure: aria-expanded, aria-controls, a group labelled with the count and the pop shape', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await add(page, 'en', 'raspberry');
    const toggle = section(page).getByRole('button', { name: t.box.shortcuts.fillRest });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAttribute('aria-controls', 'box-chooser');
    await expect(section(page).getByRole('group', { name: fillLastLabel(boxOf(6, 'raspberry'), 'cakepop', t) })).toBeVisible();
  });

  test('no disabled attribute anywhere in the builder; inactive controls are aria-disabled and stay focusable', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await expect(section(page).locator('[disabled]')).toHaveCount(0);
    const clear = section(page).getByRole('button', { name: t.box.shortcuts.clear });
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    await clear.focus();
    await expect(clear).toBeFocused();
    await minus(page, 'en', 'raspberry', 'disc').click({ force: true });
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
  });

  test('targets: −/+, the discs and the bin 44×44; the slider, the flavours, the pop shape choice, the notes’ buttons, the step bar and the finish buttons 44 tall', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await add(page, 'en', 'raspberry');
    await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
    const sizes = await section(page).evaluate((root) => {
      const box = (sel: string) => [...root.querySelectorAll(sel)].filter((el) => el.checkVisibility()).map((el) => el.getBoundingClientRect());
      // a step's hit area is its whole pill (the button's ::after covers it)
      return {
        square: [...box('.box__count button'), ...box('#box-chooser button'), ...box('.box__clear')],
        tall: [...box('.box__range'), ...box('.box__flavourbtn'), ...box('.box__seg'), ...box('.box__steps li')],
        counts: box('.box__count button').length,
      };
    });
    expect(sizes.counts).toBe(6);
    for (const r of sizes.square) {
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    for (const r of sizes.tall) expect(r.height).toBeGreaterThanOrEqual(44);
    await section(page).locator('#box-chooser button').first().click();
    // the box-full note's button, and the size-down note's Undo: 44 tall, clear of their words
    const clearOfWords = async (note: string) => {
      const [words, button] = await section(page)
        .locator(note)
        .evaluate((el) =>
          [el.querySelector('span')!, el.querySelector('button')!].map((child) => {
            const r = child.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, height: r.height, left: r.left, right: r.right };
          }),
        );
      expect(button.height, note).toBeGreaterThanOrEqual(44);
      // on its own line under the words, or beside them: never over them
      expect(button.top >= words.bottom - 0.5 || button.left >= words.right - 0.5, note).toBe(true);
    };
    await plus(page, 'en', 'raspberry').click({ force: true });
    await clearOfWords('.box__note--full');
    await section(page).locator('.box__note--full button').click(); // a box of 8 with 7 in it
    await setSize(page, 6); // one comes out
    await clearOfWords('.box__stage > .box__note');
    await seeYourBox(page, 'en').click();
    const finish = await section(page).locator('.box__alt .box__ghost').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(finish).toHaveLength(3);
    for (const h of finish) expect(h).toBeGreaterThanOrEqual(44);
  });
});

/* -- The phone's strip and pinned button -- */
test.describe('phone, 360×740', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  /* The lineup (#51 variant C) stands taller than the rows it replaced. With the step bar at the top of a 360×740 screen, the
     first screen holds, in en, the open flavour's three shapes and their names; in bg (its heading and price note take more lines)
     the open flavour's row and the top of its three pictures. The steppers are a short scroll below either way. */
  const firstScreen = (page: Page) =>
    page.evaluate(() => {
      scrollTo({ top: document.querySelector('#box .box__steps')!.getBoundingClientRect().top + scrollY, behavior: 'instant' });
      const rect = (el: Element) => el.getBoundingClientRect().toJSON() as DOMRect;
      const open = document.querySelector('#box .box__flavour.is-open')!;
      return {
        bar: rect(document.querySelector('#box .box__next')!),
        row: rect(open.querySelector('.box__flavourbtn')!),
        pictures: [...open.querySelectorAll('.box__stand img')].map(rect),
        names: [...open.querySelectorAll('.box__shapename > span')].map(rect),
      };
    });

  test('the first screen, en: with the step bar at the top, the open flavour’s shapes and their names are clear of the pinned button', async ({
    page,
  }) => {
    await openBox(page, 'en');
    const { bar, pictures, names } = await firstScreen(page);
    expect(pictures).toHaveLength(3);
    for (const r of [...pictures, ...names]) {
      expect(r.bottom).toBeLessThanOrEqual(bar.top);
      expect(r.top).toBeGreaterThanOrEqual(0);
    }
  });

  test('the first screen, bg: the open flavour’s row and the top of its pictures are clear of the pinned button', async ({ page }) => {
    await openBox(page, 'bg');
    const { bar, row, pictures } = await firstScreen(page);
    expect(row.top).toBeGreaterThanOrEqual(0);
    expect(row.bottom).toBeLessThanOrEqual(bar.top);
    expect(pictures).toHaveLength(3);
    // the tallest picture's top, at least a fifth of it in view
    const tallest = pictures.reduce((a, b) => (b.height > a.height ? b : a));
    expect(tallest.top + tallest.height / 5).toBeLessThanOrEqual(bar.top);
  });

  test('the step tabs share the row evenly', async ({ page }) => {
    await openBox(page, 'en');
    const [a, b] = await section(page).locator('.box__steps li').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
    expect(Math.abs(a - b)).toBeLessThanOrEqual(1);
    const row = (await section(page).locator('.box__steps ol').boundingBox())!.width;
    expect(a + b).toBeGreaterThan(row - 12);
  });

  test('the strip is aria-hidden with nothing focusable', async ({ page }) => {
    await openBox(page, 'en');
    const strip = section(page).locator('.box__strip');
    await expect(strip).toHaveAttribute('aria-hidden', 'true');
    await expect(strip.locator('button, a, input, [tabindex]')).toHaveCount(0);
  });

  test('a focused control, note or note button is never under the strip or the pinned button', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, 12);
    await fillWith(page, 'en', 'lemon');
    await plus(page, 'en', 'raspberry').click({ force: true });
    await heading(page).focus();
    for (let i = 0; i < 24; i++) {
      await page.keyboard.press('Tab');
      const covered = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        if (!el.closest('.box__panel') || el.closest('.box__next')) return null;
        const r = el.getBoundingClientRect();
        const strip = document.querySelector('.box__strip')!;
        const next = document.querySelector('.box__next')!.getBoundingClientRect();
        const top = strip.hasAttribute('data-shown') ? strip.getBoundingClientRect().bottom : 0;
        return r.top < top - 0.5 || r.bottom > next.top + 0.5 ? `${el.outerHTML.slice(0, 60)} ${r.top}-${r.bottom}` : null;
      });
      expect(covered).toBeNull();
    }
  });
});

/* -- Forced colours (Windows High Contrast), emulated in Chromium -- */
test.describe('forced colours', { tag: '@desktop' }, () => {
  test.use({ forcedColors: 'active' });

  test('the chosen pop shape is filled, not ringed, so the focus ring stays the only ring; the slider keeps an outline on focus', async ({
    page,
  }) => {
    await openBox(page, 'en');
    const cakePop = section(page).locator('.box__seg input[value="cakepop"]');
    await cakePop.focus();
    await page.keyboard.press('ArrowRight'); // moves the choice (and focus) to the disc
    const disc = section(page).locator('.box__seg input[value="disc"]');
    await expect(disc).toBeChecked();
    const style = await disc.evaluate((input) => {
      const span = getComputedStyle(input.nextElementSibling!);
      return { outline: span.outlineStyle, outlineWidth: span.outlineWidth, background: span.backgroundColor, adjust: span.forcedColorAdjust };
    });
    expect(style.adjust).toBe('none');
    expect(style.outline).toBe('solid'); // the focus ring
    expect(style.outlineWidth).toBe('3px');
    const unchecked = await cakePop.evaluate((input) => getComputedStyle(input.nextElementSibling!).backgroundColor);
    expect(style.background).not.toBe(unchecked);
    await slider(page).focus();
    await page.keyboard.press('ArrowRight');
    expect(await slider(page).evaluate((el) => getComputedStyle(el).outlineStyle)).toBe('solid');
  });

  test('what can’t be pressed now is grey, words and frame: an empty box’s Clear, "See your box", the locked tab; a full box’s Fill and Mix', async ({
    page,
  }) => {
    await openBox(page, 'en');
    const grey = (selectors: string[]) =>
      section(page).evaluate((root, selectors) => {
        const probe = document.createElement('span');
        probe.style.color = 'GrayText';
        root.append(probe);
        const greyText = getComputedStyle(probe).color;
        probe.remove();
        return selectors.map((sel) => {
          const el = root.querySelector(sel)!;
          const c = getComputedStyle(el);
          const frame = sel === '.box__steps li:last-child button' ? getComputedStyle(el, '::after').borderTopColor : c.borderTopColor;
          return `${el.getAttribute('aria-disabled')} ${c.color === greyText} ${frame === greyText}`;
        });
      }, selectors);
    expect(await grey(['.box__clear', '.box__go', '.box__steps li:last-child button'])).toEqual(Array(3).fill('true true true'));
    await fillWith(page, 'en', 'lemon');
    expect(await grey(['.box__fillbtn', '.box__shortcuts > button:nth-of-type(2)'])).toEqual(Array(2).fill('true true true'));
  });

  test('every frame the inset shadows drew is a real border, and the slider draws in system colours', async ({ page }) => {
    await openBox(page, 'en');
    await add(page, 'en', 'raspberry');
    const frames = await section(page).evaluate((root) => {
      const border = (el: Element, pseudo?: string) => {
        const c = getComputedStyle(el, pseudo);
        return `${c.borderTopStyle} ${parseFloat(c.borderTopWidth) >= 1}`;
      };
      const one = (sel: string) => root.querySelector(sel)!;
      return {
        stepper: border(one('.box__count')),
        shape: border(one('.box__segface')),
        tool: border(one('.box__shortcuts .box__ghost')),
        clear: border(one('.box__clear')),
        tab: border(one('.box__steps button'), '::after'),
        slider: getComputedStyle(one('.box__range')).forcedColorAdjust,
      };
    });
    expect(frames).toEqual({
      stepper: 'solid true',
      shape: 'solid true',
      tool: 'solid true',
      clear: 'solid true',
      tab: 'solid true',
      slider: 'none',
    });
  });
});

/* -- Keyboard and focus (@focus: also Firefox and WebKit, desktop) -- */
test.describe('focus', { tag: ['@focus', '@desktop'] }, () => {
  test('lands on the new <h2> right after every step change', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    const isHeading = () => page.evaluate(() => document.activeElement?.id);
    await fillWith(page, 'en', 'lemon');
    await seeYourBox(page, 'en').click();
    expect(await isHeading()).toBe('box-title');
    await stepButton(page, 1).click();
    expect(await isHeading()).toBe('box-title');
    await stepButton(page, 2).click();
    expect(await isHeading()).toBe('box-title');
    await expect(heading(page)).toHaveText(stepHeading('done', emptyBox(6), t));
  });

  test('wide: with a note under the price (left), Tab reads the left column before the right: Start over, then the slider, then the flavours', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const t = words('en');
    await openBox(page, 'en');
    await add(page, 'en', 'lemon');
    await page.reload();
    await expect(section(page).locator('.box__note--restored')).toBeVisible();
    await heading(page).focus();
    const names: string[] = [];
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      // a flavour's name is its hidden text; the slider by its id; a button by its words
      names.push(
        await page.evaluate(() => {
          const el = document.activeElement!;
          return el.querySelector('.sr-only')?.textContent || el.id || el.textContent?.trim() || '';
        }),
      );
    }
    expect(names).toEqual([t.box.startOver, 'box-size', 'Raspberry']);
  });

  test('the Tab order: the slider, then each flavour followed by its open pop shapes, then the tools', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await slider(page).focus();
    const names: string[] = [];
    for (let i = 0; i < 9; i++) {
      await page.keyboard.press('Tab');
      // a flavour's name is its hidden text; − and + are named by aria-label
      names.push(await page.evaluate(() => document.activeElement?.querySelector('.sr-only')?.textContent ?? document.activeElement?.getAttribute('aria-label') ?? ''));
    }
    expect(names).toEqual([
      'Raspberry',
      takeOutLabel('raspberry', 'cakepop', t),
      addLabel('raspberry', 'cakepop', t),
      takeOutLabel('raspberry', 'disc', t),
      addLabel('raspberry', 'disc', t),
      takeOutLabel('raspberry', 'cakesicle', t),
      addLabel('raspberry', 'cakesicle', t),
      'Blueberry',
      'Salted caramel',
    ]);
  });

  test('the layout switching (1280 → 800, a rotation or a zoom) moves the slider in the page and keeps its focus', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await openBox(page, 'en');
    await slider(page).focus();
    await page.setViewportSize({ width: 800, height: 900 });
    await expect(section(page).locator('.box__fill > .box__sizing:first-child')).toHaveCount(1); // now first, as stacked
    await expect(slider(page)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(slider(page)).toHaveValue('8');
    await page.setViewportSize({ width: 1280, height: 800 });
    await expect(slider(page)).toBeFocused();
    await page.keyboard.press('ArrowRight');
    await expect(slider(page)).toHaveValue('10');
  });

  test('a flavour opens with Enter and Space; focus stays on its button', async ({ page }) => {
    await openBox(page, 'en');
    const lemon = flavourButton(page, 'lemon');
    await lemon.focus();
    await page.keyboard.press('Enter');
    await expect(lemon).toHaveAttribute('aria-expanded', 'true');
    await expect(lemon).toBeFocused();
    await page.keyboard.press(' ');
    await expect(lemon).toHaveAttribute('aria-expanded', 'false');
    await expect(lemon).toBeFocused();
  });

  test('never on <body> after +, −, Fill, Mix, Clear, Undo, a disc pick or "Make it a box of 8"; Escape closes the chooser', async ({
    page,
  }) => {
    const t = words('en');
    const onBody = () => page.evaluate(() => document.activeElement === document.body || document.activeElement === null);
    await openBox(page, 'en');
    await plus(page, 'en', 'raspberry').focus();
    await page.keyboard.press('Enter');
    expect(await onBody()).toBe(false);
    await minus(page, 'en', 'raspberry').focus();
    await page.keyboard.press('Enter');
    expect(await onBody()).toBe(false);
    await expect(minus(page, 'en', 'raspberry')).toBeFocused();

    const fill = section(page).getByRole('button', { name: t.box.shortcuts.fillRest });
    await fill.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab'); // into the chooser, which follows its button
    await expect(section(page).locator('#box-chooser button').first()).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(fill).toBeFocused();
    await expect(section(page).locator('#box-chooser')).toBeHidden();
    // Escape on the toggle itself closes it too
    await page.keyboard.press('Enter');
    await expect(section(page).locator('#box-chooser')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(section(page).locator('#box-chooser')).toBeHidden();
    await expect(fill).toBeFocused();
    await page.keyboard.press('Enter');
    await section(page).locator('#box-chooser button').nth(1).focus();
    await page.keyboard.press('Enter');
    await expect(fill).toBeFocused();
    await expect(fill).toHaveAttribute('aria-disabled', 'true');

    // Clear becomes Undo in its place, the same button, so focus stays on it both ways
    const tool = section(page).locator('.box__clear');
    await expect(tool).toHaveAccessibleName(t.box.shortcuts.clear);
    await tool.focus();
    await page.keyboard.press('Enter');
    await expect(tool).toBeFocused();
    await expect(tool).toHaveAccessibleName(t.box.undo);
    await page.keyboard.press('Enter');
    await expect(tool).toBeFocused();
    await expect(tool).toHaveAccessibleName(t.box.shortcuts.clear);

    const mix = section(page).getByRole('button', { name: t.box.shortcuts.mixRest });
    await openFlavour(page, 'blueberry');
    await minus(page, 'en', 'blueberry').focus();
    await page.keyboard.press('Enter');
    await mix.focus();
    await page.keyboard.press('Enter');
    await expect(mix).toBeFocused();

    await openFlavour(page, 'lemon');
    await plus(page, 'en', 'lemon', 'cakesicle').focus();
    await page.keyboard.press('Enter');
    await expect(plus(page, 'en', 'lemon', 'cakesicle')).toBeFocused();
    // the box-full note follows the open flavour's pop shapes: the next Tab from the last + reaches its button
    await page.keyboard.press('Tab');
    await expect(section(page).locator('.box__note--full button')).toBeFocused();
    await page.keyboard.press('Enter'); // "Make it a box of 8"
    await expect(plus(page, 'en', 'lemon', 'cakesicle')).toBeFocused();
    await expect(slider(page)).toHaveValue('8');
  });

  test('Undo of a size change puts focus back on the slider', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, 12);
    await fillWith(page, 'en', 'lemon');
    await setSize(page, 6);
    await expect(slider(page)).toBeFocused();
    await section(page).getByRole('button', { name: t.box.undo }).focus();
    await page.keyboard.press('Enter');
    await expect(slider(page)).toBeFocused();
    await expect(slider(page)).toHaveValue('12');
  });

  test('"Start over": an empty box of 6 with its undo note under the slider; Undo brings the box back to its step', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, 8);
    await add(page, 'en', 'lemon', disc('raspberry'));
    await page.reload();
    await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
    await section(page).getByRole('button', { name: t.box.startOver }).click();
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText(stepHeading('fill', emptyBox(6), t));
    await expect(slider(page)).toHaveValue('6');
    await expect(section(page).locator('.box__stage > .box__note')).toContainText(t.box.live.startedOver);
    expect(await page.evaluate(() => localStorage.getItem('pops-box'))).toBeNull();
    await expect(live(page)).toHaveText(t.box.live.startedOver);
    await section(page).getByRole('button', { name: t.box.undo }).click();
    await expect(heading(page)).toBeFocused();
    await expect(slider(page)).toHaveValue('8');
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(2);
    await expect(live(page)).toHaveText(undoMessage('start-over', boxOf(8, 'lemon', disc('raspberry')), t, 'en'));
    await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
  });
});
