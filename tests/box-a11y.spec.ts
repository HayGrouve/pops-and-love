import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { flavourIds } from '../dictionaries';
import { changeSize, mixRest, sizeUpAndAdd } from '../lib/box';
import {
  addLabel,
  boxFullNote,
  boxLabel,
  clearNote,
  didntOpenNote,
  fillLastLabel,
  fillRestMessage,
  mixRestMessage,
  popMessage,
  sizeDownNote,
  sizeUpMessage,
  stepBarName,
  takeOutLabel,
  undoMessage,
} from '../lib/box-text';
import type { Locale } from '../lib/i18n';
import {
  add,
  boxOf,
  choose,
  filledWith,
  fillWith,
  heading,
  live,
  minus,
  openBox,
  plus,
  recordLive,
  section,
  seeYourBox,
  sizeButton,
  stepButton,
  toStep3,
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

/* -- axe on #27's seven states -- */
test.describe('axe', () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: step 1; step 2 part filled, with the box-full note, the chooser open, the size-down undo note; step 3 with the "didn't open" note`, async ({
      page,
    }) => {
      const t = words(locale);
      await page.clock.install();
      await openBox(page, locale);
      await section(page).scrollIntoViewIfNeeded();
      expect(await axe(page, '#box'), 'step 1').toEqual([]);

      await choose(page, locale, 12);
      await add(page, locale, 'raspberry', 'lemon', 'lemon');
      expect(await axe(page, '#box'), 'step 2 part filled').toEqual([]);

      await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
      await expect(section(page).locator('#box-chooser')).toBeVisible();
      expect(await axe(page, '#box'), 'chooser open').toEqual([]);

      await section(page).locator('#box-chooser button').first().click();
      await plus(page, locale, 'lemon').click({ force: true });
      await expect(section(page).locator('.box__note--full')).toBeVisible();
      expect(await axe(page, '#box'), 'box-full note').toEqual([]);

      await section(page).locator('.box__steps button').first().click();
      await choose(page, locale, 6);
      await expect(section(page).locator('.box__panel > .box__note')).toBeVisible();
      expect(await axe(page, '#box'), 'size-down undo note').toEqual([]);

      // the 6 kept the first six pops: full
      await seeYourBox(page, locale).click();
      await section(page).getByRole('button', { name: t.box.finish.send }).click();
      await page.clock.runFor(2500);
      await expect(section(page).locator('.box__said')).toHaveText(didntOpenNote(t, locale)!);
      expect(await axe(page, '#box'), 'step 3, didn’t open').toEqual([]);
    });
  }

  test('step 2 on a phone with the strip showing', { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openBox(page, 'bg');
    await choose(page, 'bg', 12);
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
    await choose(page, 'en', 12);
    await expect(section(page).locator('[aria-live]')).toHaveCount(1);
    await expect(section(page).locator('[role="alert"], [role="status"], [aria-live="assertive"]')).toHaveCount(0);
  });

  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: each action's exact words`, async ({ page }) => {
      const t = words(locale);
      await openBox(page, locale);
      await choose(page, locale, 12);
      await add(page, locale, 'raspberry');
      let box = boxOf(12, 'raspberry');
      await expect(live(page)).toHaveText(popMessage(box, 'raspberry', t, locale));
      await minus(page, locale, 'raspberry').click();
      await expect(live(page)).toHaveText(popMessage(boxOf(12), 'raspberry', t, locale));

      await add(page, locale, 'lemon', 'lemon');
      box = boxOf(12, 'lemon', 'lemon');
      await fillWith(page, locale, 'raspberry');
      const full = filledWith(box, 'raspberry');
      await expect(live(page)).toHaveText(fillRestMessage(box, full, 'raspberry', t, locale)!);

      await plus(page, locale, 'lemon').click({ force: true });
      await expect(live(page)).toHaveText(boxFullNote(full, 'lemon', t));
      await section(page).locator('.box__note--full button').click();
      const after24 = sizeUpAndAdd(full, 'lemon')!;
      await expect(live(page)).toHaveText(sizeUpMessage(after24, 'lemon', t, locale));

      const mixed = mixRest(after24).box;
      await section(page).getByRole('button', { name: t.box.shortcuts.mixRest }).click();
      await expect(live(page)).toHaveText(mixRestMessage(after24, mixed, t, locale)!);

      await section(page).getByRole('button', { name: t.box.shortcuts.clear }).click();
      await expect(live(page)).toHaveText(clearNote(mixed, t)!);
      await section(page).getByRole('button', { name: t.box.undo }).click();
      await expect(live(page)).toHaveText(undoMessage('clear', mixed, t, locale));

      await section(page).locator('.box__steps button').first().click();
      await choose(page, locale, 6);
      const down = changeSize(mixed, 6);
      await expect(live(page)).toHaveText(sizeDownNote(6, down.removed, t)!);
      await section(page).getByRole('button', { name: t.box.undo }).click();
      await expect(live(page)).toHaveText(undoMessage('size', mixed, t, locale));
    });
  }

  test('five quick + presses give one message, with the final state', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    const said = await recordLive(page);
    await page.evaluate((label) => {
      const button = document.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
      for (let i = 0; i < 5; i++) button.click();
    }, addLabel('caramel', t));
    const box = boxOf(12, 'caramel', 'caramel', 'caramel', 'caramel', 'caramel');
    await expect(live(page)).toHaveText(popMessage(box, 'caramel', t, 'en'));
    expect(await said()).toEqual([popMessage(box, 'caramel', t, 'en')]);
  });
});

/* -- Semantics -- */
test.describe('semantics', { tag: '@desktop' }, () => {
  test('size buttons named by their card text in a "Box size" group; coming back: aria-current and the tag', async ({ page }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      const group = section(page).getByRole('group', { name: t.box.sizeGroup, exact: true });
      await expect(group.getByRole('button', { name: `${t.box.sizeName.replace('{size}', '12')}, ${locale === 'en' ? 'from €30.00' : 'от 30,00 €'}`, exact: true })).toHaveCount(1);
      await choose(page, locale, 12);
      await section(page).locator('.box__steps button').first().click();
      await expect(sizeButton(page, locale, 12)).toHaveAttribute('aria-current', 'true');
      await expect(sizeButton(page, locale, 12)).toContainText(t.box.yourBoxTag);
      await expect(sizeButton(page, locale, 6)).not.toHaveAttribute('aria-pressed');
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('each row: − then +, named; one add per flavour; the box one role="img" with its label; no slot in the tab order', async ({
    page,
  }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      await choose(page, locale, 12);
      await add(page, locale, 'raspberry', 'raspberry', 'lemon');
      for (const flavour of flavourIds) {
        const buttons = section(page).locator('.box__flavour').nth(flavourIds.indexOf(flavour)).getByRole('button');
        await expect(buttons).toHaveCount(2);
        await expect(buttons.nth(0)).toHaveAccessibleName(takeOutLabel(flavour, t));
        await expect(buttons.nth(1)).toHaveAccessibleName(addLabel(flavour, t));
      }
      const img = section(page).locator('.box__stage [role="img"]');
      await expect(img).toHaveCount(1);
      await expect(img).toHaveAttribute('aria-label', boxLabel(boxOf(12, 'raspberry', 'raspberry', 'lemon'), t));
      await expect(img.locator('button, [tabindex], a')).toHaveCount(0);
      await expect(img).not.toHaveAttribute('tabindex');
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('a click from assistive technology (detail 0) on the box takes out no pop', async ({ page }) => {
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await fillWith(page, 'en', 'lemon');
    await section(page).locator('.box__stage [role="img"]').evaluate((el) => {
      const r = el.getBoundingClientRect();
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0, clientX: r.left + r.width / 2, clientY: r.top + r.height / 4 }));
    });
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(6);
  });

  test('the step bar: a nav named "Steps", aria-current="step", #27’s names', async ({ page }) => {
    for (const locale of ['en', 'bg'] as Locale[]) {
      const t = words(locale);
      await openBox(page, locale);
      const nav = section(page).getByRole('navigation', { name: t.box.steps.aria });
      await expect(nav.getByRole('button').nth(0)).toHaveAccessibleName(stepBarName(1, null, t, locale));
      await expect(nav.getByRole('button').nth(0)).toHaveAttribute('aria-current', 'step');
      const box = await toStep3(page, locale);
      for (const step of [1, 2, 3] as const) await expect(nav.getByRole('button').nth(step - 1)).toHaveAccessibleName(stepBarName(step, box, t, locale));
      await expect(nav.getByRole('button').nth(2)).toHaveAttribute('aria-current', 'step');
      await page.evaluate(() => localStorage.clear());
    }
  });

  test('the "Fill the rest with…" disclosure: aria-expanded, aria-controls, a group labelled "Fill the last 5 with"', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'raspberry');
    const toggle = section(page).getByRole('button', { name: t.box.shortcuts.fillRest });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAttribute('aria-controls', 'box-chooser');
    await expect(section(page).getByRole('group', { name: fillLastLabel(boxOf(6, 'raspberry'), t) })).toBeVisible();
  });

  test('no disabled attribute anywhere in the builder; inactive controls are aria-disabled and stay focusable', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await expect(section(page).locator('[disabled]')).toHaveCount(0);
    const clear = section(page).getByRole('button', { name: t.box.shortcuts.clear });
    await expect(clear).toHaveAttribute('aria-disabled', 'true');
    await clear.focus();
    await expect(clear).toBeFocused();
    await minus(page, 'en', 'lemon').click({ force: true });
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(0);
  });

  test('targets: −/+, the discs and the bin 44×44, the step bar and the finish buttons 44 tall', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'raspberry');
    await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
    const sizes = await section(page).evaluate((root) => {
      const box = (sel: string) => [...root.querySelectorAll(sel)].map((el) => el.getBoundingClientRect());
      // a step's hit area is its whole pill (the button's ::after covers it)
      return { counts: box('.box__count button'), discs: box('#box-chooser button'), steps: box('.box__steps li'), tool: box('.box__clear') };
    });
    for (const r of [...sizes.counts, ...sizes.discs, ...sizes.tool]) {
      expect(r.width).toBeGreaterThanOrEqual(44);
      expect(r.height).toBeGreaterThanOrEqual(44);
    }
    for (const r of sizes.steps) expect(r.height).toBeGreaterThanOrEqual(44);
    await section(page).locator('#box-chooser button').first().click();
    await seeYourBox(page, 'en').click();
    const finish = await section(page).locator('.box__alt .box__ghost').evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    expect(finish).toHaveLength(3);
    for (const h of finish) expect(h).toBeGreaterThanOrEqual(44);
  });
});

/* -- The phone's strip and pinned button -- */
test.describe('phone, 360×740', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('the strip is aria-hidden with nothing focusable', async ({ page }) => {
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    const strip = section(page).locator('.box__strip');
    await expect(strip).toHaveAttribute('aria-hidden', 'true');
    await expect(strip.locator('button, a, input, [tabindex]')).toHaveCount(0);
  });

  test('a focused row control, note or note button is never under the strip or the pinned button', async ({ page }) => {
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    await fillWith(page, 'en', 'lemon');
    await plus(page, 'en', 'raspberry').click({ force: true });
    await heading(page).focus();
    for (let i = 0; i < 20; i++) {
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

/* -- Keyboard and focus (@focus: also Firefox and WebKit, desktop) -- */
test.describe('focus', { tag: ['@focus', '@desktop'] }, () => {
  test('lands on the new <h2> right after every step change', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    const isHeading = () => page.evaluate(() => document.activeElement?.id);
    await sizeButton(page, 'en', 6).click();
    expect(await isHeading()).toBe('box-title');
    await fillWith(page, 'en', 'lemon');
    await seeYourBox(page, 'en').click();
    expect(await isHeading()).toBe('box-title');
    await stepButton(page, 2).click();
    expect(await isHeading()).toBe('box-title');
    await seeYourBox(page, 'en').click();
    await stepButton(page, 1).click();
    expect(await isHeading()).toBe('box-title');
    await section(page).locator('.box__steps button').nth(2).click();
    expect(await isHeading()).toBe('box-title');
    await expect(heading(page)).toHaveText(t.box.steps.headings[2].replace('{size}', '6'));
  });

  test('never on <body> after +, −, Fill, Mix, Clear, Undo, a disc pick or "Make it a box of 24"; Escape closes the chooser', async ({
    page,
  }) => {
    const t = words('en');
    const onBody = () => page.evaluate(() => document.activeElement === document.body || document.activeElement === null);
    await openBox(page, 'en');
    await choose(page, 'en', 6);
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
    await minus(page, 'en', 'blueberry').focus();
    await page.keyboard.press('Enter');
    await mix.focus();
    await page.keyboard.press('Enter');
    await expect(mix).toBeFocused();

    await plus(page, 'en', 'lemon').focus();
    await page.keyboard.press('Enter');
    await expect(plus(page, 'en', 'lemon')).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter'); // "Make it a box of 12"
    await expect(plus(page, 'en', 'lemon')).toBeFocused();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
  });

  test('Undo of a size change goes back to the step-2 heading', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 12);
    await fillWith(page, 'en', 'lemon');
    await section(page).locator('.box__steps button').first().click();
    await sizeButton(page, 'en', 6).click();
    await expect(heading(page)).toBeFocused();
    await section(page).getByRole('button', { name: t.box.undo }).focus();
    await page.keyboard.press('Enter');
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '12'));
  });

  test('"Start over": step 1 with its undo note under the heading; Undo brings the box back to its step', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await choose(page, 'en', 6);
    await add(page, 'en', 'lemon', 'raspberry');
    await page.reload();
    await expect(section(page).locator('.box__note--restored')).toContainText(t.box.restored);
    await section(page).getByRole('button', { name: t.box.startOver }).click();
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await expect(section(page).locator('.box__head + .box__note')).toContainText(t.box.live.startedOver);
    expect(await page.evaluate(() => localStorage.getItem('pops-box'))).toBeNull();
    await expect(live(page)).toHaveText(t.box.live.startedOver);
    await section(page).getByRole('button', { name: t.box.undo }).click();
    await expect(heading(page)).toBeFocused();
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', '6'));
    await expect(section(page).locator('.box__stage .boxpic__pop')).toHaveCount(2);
    await expect(live(page)).toHaveText(undoMessage('start-over', boxOf(6, 'lemon', 'raspberry'), t, 'en'));
    await expect(section(page).locator('.box__note--restored')).toHaveCount(0);
  });
});
