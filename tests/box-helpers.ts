import { expect, type Locator, type Page } from '@playwright/test';
import { getDictionary, type FlavourId } from '../dictionaries';
import { addPop, emptyBox, fillRest, type Box, type BoxSize } from '../lib/box';
import { addLabel, sizeCard, takeOutLabel } from '../lib/box-text';
import type { Locale } from '../lib/i18n';

/*
 * Shared by the Create your box browser specs (box-flow, box-a11y, box-storage). Every visible or spoken string the specs check is
 * taken from the dictionaries through lib/box-text, never typed out again here; the expected boxes are built with lib/box, the same
 * way the visitor's taps build them.
 */

export const words = (locale: Locale) => getDictionary(locale);

export const section = (page: Page) => page.locator('#box');
export const heading = (page: Page) => page.locator('#box-title');
export const live = (page: Page) => page.locator('#box-live');
/** The step bar's button for a step: the one way back from "Your box" */
export const stepButton = (page: Page, step: 1 | 2 | 3) => page.locator('#box .box__steps button').nth(step - 1);

/** Opens the home page and waits for the builder to hydrate (the step bar appears with it) */
export async function openBox(page: Page, locale: Locale = 'en') {
  await page.goto(`/${locale}`);
  await expect(section(page).locator('.box__steps')).toBeVisible();
}

/** Step 1's size button (a button only once hydrated) */
export function sizeButton(page: Page, locale: Locale, size: BoxSize): Locator {
  const card = sizeCard(size, words(locale), locale);
  return section(page).getByRole('button', { name: new RegExp(`^${escape(card.name)},`) });
}

export async function choose(page: Page, locale: Locale, size: BoxSize) {
  await sizeButton(page, locale, size).click();
  await expect(section(page).locator('.box__fill')).toBeVisible();
}

export const plus = (page: Page, locale: Locale, flavour: FlavourId) =>
  section(page).getByRole('button', { name: addLabel(flavour, words(locale)), exact: true });
export const minus = (page: Page, locale: Locale, flavour: FlavourId) =>
  section(page).getByRole('button', { name: takeOutLabel(flavour, words(locale)), exact: true });

export async function add(page: Page, locale: Locale, ...flavours: FlavourId[]) {
  for (const flavour of flavours) await plus(page, locale, flavour).click();
}

/** "Fill the rest with…" and a disc */
export async function fillWith(page: Page, locale: Locale, flavour: FlavourId) {
  const t = words(locale);
  await section(page).getByRole('button', { name: t.box.shortcuts.fillRest }).click();
  await section(page).locator('#box-chooser').getByRole('button', { name: t.flavours.items[flavour].name, exact: true }).click();
}

export const seeYourBox = (page: Page, locale: Locale) =>
  section(page).getByRole('button', { name: words(locale).box.seeYourBox, exact: true });

/** The box these taps make, from lib/box */
export function boxOf(size: BoxSize, ...flavours: FlavourId[]): Box {
  return flavours.reduce((box, flavour) => addPop(box, flavour).box, emptyBox(size));
}
export const filledWith = (box: Box, flavour: FlavourId) => fillRest(box, flavour).box;

/** A full 12 at step 3: 2 Raspberry, then Lemon to the end (€2.90 × 2 + €2.50 × 10 = €30.80) */
export async function toStep3(page: Page, locale: Locale) {
  await choose(page, locale, 12);
  await add(page, locale, 'raspberry', 'raspberry');
  await fillWith(page, locale, 'lemon');
  await seeYourBox(page, locale).click();
  await expect(section(page).locator('.box__done')).toBeVisible();
  return filledWith(boxOf(12, 'raspberry', 'raspberry'), 'lemon');
}

export function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
