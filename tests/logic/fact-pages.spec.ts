import { expect, test } from '@playwright/test';
import { factPageWords } from '../../dictionaries/fact-pages';
import { known, unconfirmed, unknown } from '../../lib/fact';
import { livePages } from '../../lib/fact-pages';
import { CAKES, CLAIMS, DELIVERY, MACARONS, PICKUP } from '../../lib/facts-check';
import { readBack, readBackText } from '../../lib/facts-readback';
import type { AllFacts } from '../../lib/facts-types';
import { answersInUse } from '../../lib/facts-use';
import { factPagePaths } from '../../lib/i18n';
import { sampleFacts, sampleSiteFacts } from '../fixtures/sample-facts';

/* The pages that show the owners' answers: which exist with which answers, and that their words claim nothing on their own. */

const sample: AllFacts = { ...sampleFacts, ...sampleSiteFacts };
const live = (change: Partial<AllFacts>) => livePages({ ...sample, ...change });

test.describe('which pages exist', () => {
  test('none with today’s answers; all four with every answer in', () => {
    expect(livePages(answersInUse({}))).toEqual([]);
    expect(livePages(sample)).toEqual(factPagePaths);
    expect(livePages(answersInUse({ FACTS: 'sample' }))).toEqual(factPagePaths);
  });

  test('allergens: every flavour’s, in every shape; one missing is no page', () => {
    expect(live({ allergens: { ...sample.allergens, lemon: unknown } })).not.toContain('/allergens');
    // the ingredients can follow
    expect(live({ ingredients: { ...sample.ingredients, lemon: unknown } })).toContain('/allergens');
  });

  test('ordering: pickup or delivery, and payment', () => {
    expect(live({ payment: unknown })).not.toContain('/ordering');
    expect(live({ pickup: unknown, delivery: unknown })).not.toContain('/ordering');
    expect(live({ pickup: unknown })).toContain('/ordering');
    expect(live({ delivery: known('none') })).toContain('/ordering');
  });

  test('terms: the company, VAT, payment, cancelling and complaints, and pickup or delivery', () => {
    for (const change of [{ company: unknown }, { vat: unconfirmed('included' as const) }, { payment: unknown }, { afterOrdering: unknown }, { pickup: unknown, delivery: unknown }])
      expect(live(change), JSON.stringify(change)).not.toContain('/terms');
    expect(live({ replies: unknown, bfsaRegistration: unknown })).toContain('/terms');
  });

  test('about: the story; reviews alone are no page', () => {
    expect(live({ about: unknown })).not.toContain('/about');
    expect(live({ about: known([]) })).not.toContain('/about');
    expect(live({ reviews: known([]), googleProfile: unknown })).toContain('/about');
  });
});

test.describe('their words', () => {
  const strings = (value: unknown, at: string): { at: string; text: string }[] =>
    typeof value === 'string' ? [{ at, text: value }] : typeof value === 'object' && value ? Object.entries(value).flatMap(([key, inner]) => strings(inner, `${at}.${key}`)) : [];
  const all = (['bg', 'en'] as const).flatMap((locale) => strings(factPageWords[locale], locale));

  test('make none of the claims the owners are asked about, on their own', () => {
    for (const pattern of [...Object.values(CLAIMS), MACARONS, CAKES]) expect(all.filter(({ text }) => pattern.test(text))).toEqual([]);
  });

  test('name pickup and delivery only where they show with that answer', () => {
    const shownWith = /\.ordering\.(pickup|delivery)\.|\.terms\.prices\.delivery$|\.links\./;
    expect(all.filter(({ at, text }) => (PICKUP.test(text) || DELIVERY.test(text)) && !shownWith.test(at))).toEqual([]);
  });

  test('descriptions fit a search result', () => {
    for (const { at, text } of all.filter(({ at }) => at.endsWith('.meta.description'))) expect(text.length, at).toBeLessThanOrEqual(155);
  });
});

test.describe('the read-back', () => {
  test('lists the pages the answers bring, and asks for the terms to be checked', () => {
    const bg = readBackText(sample, 'bg');
    expect(bg).toContain('НОВИ СТРАНИЦИ НА САЙТА, с тези отговори:\nАлергени и съставки (/bg/allergens).');
    expect(bg).toMatch(/Общи условия \(\/bg\/terms\)\. ВАЖНО: .*юрист/);
    expect(readBackText(sample, 'en')).toMatch(/Terms of sale \(\/en\/terms\)\. IMPORTANT: .*lawyer/);
    expect(readBack({ ...sample, about: unknown }, 'en').pages.waiting).toEqual(['About us: the About us text']);
  });

  test('says nothing about pages while none would show', () => {
    const today = { ...answersInUse({}), reviews: unknown } as AllFacts;
    expect(readBackText(today, 'bg')).not.toContain('СТРАНИЦИ');
    expect(readBack(today, 'bg').pages.live).toEqual([]);
  });
});
