import { expect, test, type Locator, type Page } from '@playwright/test';
import { flavourIds, getDictionary, type FlavourId } from '../dictionaries';
import { addPop, boxSizes, emptyBox, fillRest, LARGEST_BOX, SMALLEST_BOX, type Box, type BoxSize, type Pop } from '../lib/box';
import { addLabel, didntOpenNote, takeOutLabel } from '../lib/box-text';
import { SAVED_BOX_KEY, saveBox } from '../lib/box-storage';
import type { Locale } from '../lib/i18n';
import type { PopShape } from '../lib/pop-shape';
import { flavoursSold, isSold, shapesOnSale, shapesSold } from '../lib/prices';
import { ORDER_CHANNELS } from '../lib/site';

/*
 * Shared by the Create your box browser specs (box-flow, box-a11y, box-motion, box-storage, box-page). Every visible or spoken string
 * the specs check is taken from the dictionaries through lib/box-text, never typed out again here; the expected boxes are built with
 * lib/box, the same way the visitor's taps build them. A flavour on its own means a cake pop, as far as it is made as one.
 */

export const words = (locale: Locale) => getDictionary(locale);

export const section = (page: Page) => page.locator('#box');
export const heading = (page: Page) => page.locator('#box-title');
export const live = (page: Page) => page.locator('#box-live');
/** The step bar's button for a step (1 filling, 2 "Your box"): the one way back from "Your box" */
export const stepButton = (page: Page, step: 1 | 2) => page.locator('#box .box__steps button').nth(step - 1);
/** The box size slider */
export const slider = (page: Page) => page.locator('#box-size');
/** The big box on screen (not the fading copy a size change leaves over it for a moment) */
export const bigBox = (page: Page) => page.locator('#box .box__stage > .boxpic:not(.boxpic--leaving)');

/** Saves `box` as the builder saves one (lib/box-storage), into the page's storage before it loads: the page opens on it, with
    the restored line */
export async function savedBeforeLoad(page: Page, box: Box, furthest: 'fill' | 'done' = 'fill') {
  const saved = new Map<string, string>();
  const storage = {
    getItem: (k: string) => saved.get(k) ?? null,
    setItem: (k: string, v: string) => void saved.set(k, v),
    removeItem: (k: string) => void saved.delete(k),
  };
  saveBox(storage, { box, furthest }, { now: Date.now(), changed: true });
  await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [SAVED_BOX_KEY, saved.get(SAVED_BOX_KEY)!] as const);
}

/** Opens the home page and waits for the builder (the step bar appears with it). The page fetches it at the visitor's first sign
    (components/BoxLoader.tsx); one here, repeated until the page has hydrated, so no test waits for the idle moment instead */
export async function openBox(page: Page, locale: Locale = 'en') {
  await page.goto(`/${locale}`);
  await expect(async () => {
    await page.evaluate(() => dispatchEvent(new Event('focusin')));
    await expect(section(page).locator('.box__steps')).toBeVisible({ timeout: 250 });
  }).toPass();
}

/** Moves the slider to `size` with the keyboard, as a visitor would (each arrow press is one step of 2) */
export async function setSize(page: Page, size: BoxSize) {
  const range = slider(page);
  const now = Number(await range.inputValue());
  await range.focus();
  const key = size > now ? 'ArrowRight' : 'ArrowLeft';
  for (let i = 0; i < Math.abs(size - now) / 2; i++) await page.keyboard.press(key);
  await expect(range).toHaveValue(String(size));
}

/* The owners choose the smallest and the biggest box (lib/rules.ts), so the tests choose theirs from what there is */

/** A size with a smaller one below it */
export const MIDDLE_BOX: BoxSize = boxSizes.find((size) => size === 12 && size > SMALLEST_BOX && size < LARGEST_BOX) ?? boxSizes[boxSizes.length >> 1];
/** A size with a bigger one above it, and that bigger one */
export const GROWING_BOX: BoxSize = MIDDLE_BOX < LARGEST_BOX ? MIDDLE_BOX : SMALLEST_BOX;
export const GROWN_BOX: BoxSize = boxSizes[boxSizes.indexOf(GROWING_BOX) + 1];

/** A flavour's button (it shows and hides its pop shapes) */
export const flavourButton = (page: Page, flavour: FlavourId) =>
  section(page).locator('.box__flavour').nth(flavourIds.indexOf(flavour)).locator('.box__flavourbtn');

/** Opens a flavour's pop shapes, unless they show already */
export async function openFlavour(page: Page, flavour: FlavourId) {
  const button = flavourButton(page, flavour);
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

/** The shape a test wants, or the biggest one the flavour is made in: the owners may stop making some (lib/rules.ts) */
export const shapeOf = (flavour: FlavourId, wanted: PopShape): PopShape =>
  isSold(flavour, wanted) ? wanted : shapesSold(flavour).at(-1)!;

/** The flavour a test wants to fill with, or the first one Fill offers: it fills with cake pops until another shape is picked */
export const fillable = (flavour: FlavourId): FlavourId => (isSold(flavour, 'cakepop') ? flavour : flavoursSold('cakepop')[0]);

/** For what there is only with more than one shape, such as the shape choice on the tools */
export const shapesTest = shapesOnSale().length > 1 ? test : test.skip;

export const plus = (page: Page, locale: Locale, flavour: FlavourId, shape: PopShape = 'cakepop') =>
  section(page).getByRole('button', { name: addLabel(flavour, shapeOf(flavour, shape), words(locale)), exact: true });
export const minus = (page: Page, locale: Locale, flavour: FlavourId, shape: PopShape = 'cakepop') =>
  section(page).getByRole('button', { name: takeOutLabel(flavour, shapeOf(flavour, shape), words(locale)), exact: true });

type PopLike = FlavourId | Pop;
export const asPop = (pop: PopLike): Pop => (typeof pop === 'string' ? { flavour: pop, shape: shapeOf(pop, 'cakepop') } : pop);
export const disc = (flavour: FlavourId): Pop => ({ flavour, shape: shapeOf(flavour, 'disc') });
export const cakesicle = (flavour: FlavourId): Pop => ({ flavour, shape: shapeOf(flavour, 'cakesicle') });

/** + for each pop, opening its flavour first */
export async function add(page: Page, locale: Locale, ...pops: PopLike[]) {
  for (const pop of pops.map(asPop)) {
    await openFlavour(page, pop.flavour);
    await plus(page, locale, pop.flavour, pop.shape).click();
  }
}

/** "Fill and mix with" opened (it is closed on every load), unless it is open already */
export async function openTools(page: Page) {
  const button = section(page).locator('.box__toolsbtn');
  if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
  await expect(button).toHaveAttribute('aria-expanded', 'true');
}

/** "Fill the rest with…" and a flavour (see fillable), opening "Fill and mix with" first */
export async function fillWith(page: Page, locale: Locale, flavour: FlavourId) {
  const t = words(locale);
  await openTools(page);
  await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
  await section(page).locator('#box-chooser').getByRole('button', { name: t.flavours.items[fillable(flavour)].name, exact: true }).click();
}

export const seeYourBox = (page: Page, locale: Locale) =>
  section(page).getByRole('button', { name: words(locale).box.seeYourBox, exact: true });

/** The box these taps make, from lib/box */
export function boxOf(size: BoxSize, ...pops: PopLike[]): Box {
  return pops.map(asPop).reduce((box, pop) => addPop(box, pop.flavour, pop.shape).box, emptyBox(size));
}
/** The box after fillWith */
export const filledWith = (box: Box, flavour: FlavourId) => fillRest(box, fillable(flavour), 'cakepop');

/** Whether the owners take orders on Viber: "Your box" then has its Send button, which copies the message and opens viber:, a failed
    request in Chromium. With WhatsApp alone there is only a link to another site, which tests don't follow. */
export const onViber = ORDER_CHANNELS.some(({ id }) => id === 'viber');
/** The button on "Your box" that copies the message: Send, or Copy without Viber */
export const copyingButton = (page: Page, locale: Locale) => {
  const { send, copy } = words(locale).box.finish;
  return section(page).getByRole('button', { name: onViber ? send : copy, exact: true });
};

/** What that button says it did, a line each: the order still has to be sent in Viber, then the help for an app that didn't open;
    `copied` false when the text couldn't be copied */
export const copiedLines = (locale: Locale, copied = true): string[] => {
  const t = words(locale);
  const { copiedSend, notCopiedSend, copied: done, copyFailed } = t.box.finish;
  return onViber ? [copied ? copiedSend : notCopiedSend, didntOpenNote(t, locale)!] : [copied ? done : copyFailed];
};

/** A full MIDDLE_BOX on "Your box": 2 Cocoa, then Oreo to the end, all cake pops */
export async function toDone(page: Page, locale: Locale) {
  await setSize(page, MIDDLE_BOX);
  const first = fillable('cocoa');
  await add(page, locale, first, first);
  await fillWith(page, locale, 'oreo');
  await seeYourBox(page, locale).click();
  await expect(section(page).locator('.box__done')).toBeVisible();
  return filledWith(boxOf(MIDDLE_BOX, first, first), 'oreo');
}

export function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The pops drawn in the big box, in slot order, as "flavour:pop shape" (data-flavour and data-pop-shape on each pop) */
export async function drawnPops(page: Page): Promise<string[]> {
  return bigBox(page)
    .locator('.boxpic__pop')
    .evaluateAll((els) =>
      els
        .map((el) => {
          const { slot, flavour, popShape } = (el as HTMLElement).dataset;
          return { slot: Number(slot), pop: `${flavour}:${popShape}` };
        })
        .sort((a, b) => a.slot - b.slot)
        .map((entry) => entry.pop),
    );
}

/** A box's pops in slot order, as drawnPops writes them */
export const popsOf = (box: Box) => box.slots.flatMap((pop) => (pop ? [`${pop.flavour}:${pop.shape}`] : []));

/** Records every non-empty text #box-live is given, from now on */
export async function recordLive(page: Page) {
  await page.evaluate(() => {
    const region = document.getElementById('box-live')!;
    const said: string[] = [];
    (window as unknown as { boxSaid: string[] }).boxSaid = said;
    new MutationObserver(() => {
      if (region.textContent) said.push(region.textContent);
    }).observe(region, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { boxSaid: string[] }).boxSaid.slice());
}

/** Where an element sits once it has not moved for 20 frames running (a smooth scroll, a step's swap over), or after five seconds
    if it never stops. A toBeInViewport() check can pass while the element is only scrolling past. */
export function atRest(locator: Locator) {
  return locator.evaluate(
    (el) =>
      new Promise<{ top: number; bottom: number }>((resolve) => {
        let last = NaN;
        let same = 0;
        const began = performance.now();
        const tick = () => {
          const { top, bottom } = el.getBoundingClientRect();
          same = top === last ? same + 1 : 0;
          last = top;
          if (same >= 20 || performance.now() - began > 5000) resolve({ top, bottom });
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}
