import { expect, test } from '@playwright/test';
import { factPageWords } from '../../dictionaries/fact-pages';
import { answer, inForce, known, unconfirmed, unknown } from '../../lib/fact';
import { allergensHead, livePages, termsDate, termsReady, upcoming, type Answers } from '../../lib/fact-pages';
import { CLAIMS, DELIVERY, PICKUP, siteWords, termsCheckProblems, termsLaunchProblems } from '../../lib/facts-check';
import { refuseSampleInProduction, termsDraft } from '../../lib/facts-load';
import { readBack, readBackText } from '../../lib/facts-readback';
import type { AllFacts } from '../../lib/facts-types';
import { allergensIn, answersInUse, ingredientsComplete } from '../../lib/facts-use';
import { factPagePaths } from '../../lib/i18n';
import { termsFingerprint } from '../../lib/terms-check';
import { sampleFacts, sampleSiteFacts, sampleTermsChecked } from '../fixtures/sample-facts';

/* The pages that show the owners' answers: which exist with which answers, and that their words claim nothing on their own. */

const sample: AllFacts & Answers = { ...sampleFacts, ...sampleSiteFacts, termsChecked: sampleTermsChecked };
/** Bakes the site doesn't offer: macarons, cakes as a product (the crumb of a pop is "soft cake"), „торти“ */
const OTHER_BAKES = /macaron|макарон|(celebration|wedding|birthday|layer) cakes?\b|\bcakes\b(?! ?pops?\b)|\b(a|the) cake\b(?! ?pops?\b)|торт/i;
const live = (change: Partial<AllFacts & Answers>) => livePages({ ...sample, ...change });

test.describe('which pages exist', () => {
  test('the ordering page with today’s answers; all four with every answer in', () => {
    expect(livePages(answersInUse({}))).toEqual(['/ordering']);
    expect(livePages(sample)).toEqual(factPagePaths);
    expect(livePages(answersInUse({ FACTS: 'sample' }))).toEqual(factPagePaths);
  });

  test('allergens: every flavour’s, in every shape; one missing is no page', () => {
    expect(live({ allergens: { ...sample.allergens, oreo: unknown } })).not.toContain('/allergens');
    // the ingredients can follow
    expect(live({ ingredients: { ...sample.ingredients, oreo: unknown } })).toContain('/allergens');
    // but until all are in, the page promises only allergens
    expect(ingredientsComplete(sample)).toBe(true);
    expect(ingredientsComplete({ ingredients: { ...sample.ingredients, oreo: unknown } })).toBe(false);
    for (const locale of ['bg', 'en'] as const) {
      const w = factPageWords[locale].allergens;
      expect(allergensHead(locale, sample)).toBe(w.full);
      expect(allergensHead(locale, { ...sample, ingredients: { ...sample.ingredients, oreo: unknown } })).toBe(w);
      expect(w.meta.title + w.meta.description + w.intro).not.toMatch(/ingredient|съставк/i);
    }
  });

  test('allergens: in the ingredients, the declared ones are found as whole words, and only those', () => {
    const bold = (text: string, declared: Parameters<typeof allergensIn>[1]) => allergensIn(text, declared).map(([start, end]) => text.slice(start, end));
    expect(bold('брашно (пшеница), яйца, захар, сметана', ['gluten:wheat', 'eggs', 'milk'])).toEqual(['брашно', 'пшеница', 'яйца', 'сметана']);
    // eggs undeclared: left as they are, the check for that is pnpm facts's
    expect(bold('брашно, яйца', ['gluten:wheat'])).toEqual(['брашно']);
    expect(bold('Wheat flour, almond flakes, sesame seeds', ['gluten:wheat', 'nuts:almonds', 'sesame'])).toEqual(['Wheat', 'flour', 'almond', 'sesame']);
    expect(bold('hazelnut praline', ['nuts:almonds'])).toEqual([]);
    // a match inside a longer word is no match: buckwheat isn't wheat; a longer ending is still the word
    expect(bold('buckwheat flour', ['gluten:wheat'])).toEqual(['flour']);
    expect(bold('Buckwheat, wheatgerm', ['gluten:wheat'])).toEqual(['wheatgerm']);
  });

  test('allergens: the producer too, its name and address', () => {
    expect(live({ company: unknown })).not.toContain('/allergens');
  });

  test('ordering: pickup or delivery, and payment', () => {
    expect(live({ payment: unknown })).not.toContain('/ordering');
    expect(live({ pickup: unknown, delivery: unknown })).not.toContain('/ordering');
    expect(live({ pickup: unknown })).toContain('/ordering');
    expect(live({ delivery: known('none') })).toContain('/ordering');
  });

  test('ordering and terms: "none" is no way to get the order', () => {
    for (const change of [{ pickup: known('none' as const), delivery: unknown }, { pickup: unknown, delivery: known('none' as const) }, { pickup: known('none' as const), delivery: known('none' as const) }]) {
      expect(live(change), JSON.stringify(change)).not.toContain('/ordering');
      expect(live(change), JSON.stringify(change)).not.toContain('/terms');
    }
  });

  test('terms: the company, VAT, payment, cancelling and complaints, and pickup or delivery', () => {
    for (const change of [{ company: unknown }, { vat: unconfirmed('included' as const) }, { payment: unknown }, { afterOrdering: unknown }, { pickup: unknown, delivery: unknown }])
      expect(live(change), JSON.stringify(change)).not.toContain('/terms');
    // the rest are shown when given, not needed (a change to them still needs a new check, below)
    expect(termsReady({ ...sample, replies: unknown, bfsaRegistration: unknown })).toBe(true);
  });

  test('terms: never without their check, unless a draft is asked for off production', () => {
    expect(live({ termsChecked: unknown })).not.toContain('/terms');
    expect(live({ termsChecked: undefined })).not.toContain('/terms');
    expect(live({ termsChecked: unknown, termsDraft: true })).toContain('/terms');
    // a draft still needs the answers
    expect(live({ termsChecked: unknown, termsDraft: true, company: unknown })).not.toContain('/terms');
    expect(termsDraft({ FACTS: 'terms-draft' })).toBe(true);
    expect(termsDraft({})).toBe(false);
    for (const env of [{ VERCEL_ENV: 'production' }, { VERCEL_TARGET_ENV: 'production' }])
      expect(() => termsDraft({ FACTS: 'terms-draft', ...env }), JSON.stringify(env)).toThrow(/outside a Vercel preview/);
    // the owners' own answers, not the sample's
    expect(answersInUse({ FACTS: 'terms-draft' }).company).toEqual(answersInUse({}).company);
  });

  test('FACTS only off Vercel or on a Vercel preview: anything else throws, `vercel build --prod` too', () => {
    const allowed = [{}, { VERCEL_ENV: 'preview' }, { VERCEL: '1', VERCEL_ENV: 'preview' }, { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'preview' }];
    const refused = [
      { VERCEL: '1' },
      { VERCEL: '1', VERCEL_ENV: 'production' },
      { VERCEL_ENV: 'production' },
      { VERCEL_TARGET_ENV: 'production' },
      { VERCEL: '1', VERCEL_ENV: 'preview', VERCEL_TARGET_ENV: 'production' },
      { VERCEL: '1', VERCEL_ENV: 'development' },
      { VERCEL: '1', VERCEL_TARGET_ENV: 'staging' },
    ];
    for (const FACTS of ['sample', 'terms-draft']) {
      for (const env of allowed) expect(() => refuseSampleInProduction({ FACTS, ...env }), JSON.stringify(env)).not.toThrow();
      for (const env of refused) expect(() => refuseSampleInProduction({ FACTS, ...env }), JSON.stringify(env)).toThrow(/outside a Vercel preview/);
    }
    // without FACTS, nothing to refuse
    for (const env of refused) expect(() => refuseSampleInProduction(env)).not.toThrow();
  });

  test('terms: their date is the check’s, or today on a draft', () => {
    expect(termsDate(sample, '2027-05-05')).toBe('2026-12-01');
    expect(termsDate({ ...sample, termsChecked: unknown }, '2027-05-05')).toBe('2027-05-05');
    expect(termsDate({ ...sample, payment: unknown }, '2027-05-05')).toBe('2027-05-05');
  });

  test('the terms’ check: who, and a day that has come', () => {
    expect(termsCheckProblems(unknown)).toEqual([]);
    const check = (change: object) => known({ by: 'A. Lawyer', date: '2026-12-01', answers: '0123abcd', ...change });
    expect(termsCheckProblems(check({}), '2026-12-04')).toEqual([]);
    expect(termsCheckProblems(check({ by: ' ' }), '2026-12-04')).toHaveLength(1);
    expect(termsCheckProblems(check({ date: '2026-12-05' }), '2026-12-04')).toHaveLength(1);
    expect(termsCheckProblems(check({ date: '1 Dec' }), '2026-12-04')).toHaveLength(1);
    expect(termsCheckProblems(check({ answers: '' }), '2026-12-04')).toHaveLength(1);
  });

  test('the check is of these answers: the sample’s code is its own, and a changed answer hides the terms and stops a launch', () => {
    expect(sampleTermsChecked.value.answers).toBe(termsFingerprint(sample));
    // the order fields are written in doesn't matter; a value does
    const company = answer(sample.company)!;
    const reordered = known({ vatNumber: company.vatNumber, address: company.address, eik: company.eik, name: company.name });
    expect(termsFingerprint({ ...sample, company: reordered })).toBe(termsFingerprint(sample));
    const changed = { company: known({ ...company, eik: '123456786' }) };
    expect(live(changed)).not.toContain('/terms');
    expect(termsLaunchProblems({ ...sample, ...changed }, sampleTermsChecked)).toEqual([expect.stringContaining('changed since the check')]);
    // the contacts and order channels the terms name count too, confirmed or only shown
    expect(termsFingerprint({ ...sample, channels: known(['viber', 'whatsapp'] as const) })).not.toBe(termsFingerprint(sample));
    expect(termsFingerprint({ ...sample, contacts: known({ ...inForce(sample.contacts), email: 'other@example.com' }) })).not.toBe(termsFingerprint(sample));
    // answers the terms don't use change nothing
    expect(live({ about: unknown })).toContain('/terms');
  });

  test('the launch stops while the terms’ answers are in without a check, and only then', () => {
    expect(termsLaunchProblems(sample, unknown)).toEqual([expect.stringContaining('nobody has checked')]);
    expect(termsLaunchProblems(sample, sampleTermsChecked)).toEqual([]);
    expect(termsLaunchProblems({ ...sample, company: unknown }, unknown)).toEqual([]);
    expect(termsLaunchProblems(answersInUse({}), answersInUse({}).termsChecked)).toEqual([]);
  });

  test('ordering: closed dates that have ended are left out', () => {
    const dates = [{ from: '2026-12-01', to: '2026-12-03' }, { from: '2026-12-04', to: '2026-12-04' }, { from: '2027-01-01', to: '2027-01-02' }];
    expect(upcoming(dates, '2026-12-04')).toEqual(dates.slice(1));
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
    for (const pattern of Object.values(CLAIMS)) expect(all.filter(({ text }) => pattern.test(text))).toEqual([]);
  });

  test('offer nothing but pops: no macarons, no cakes, here or on the home page (since 2026-12-13)', () => {
    expect([...all, ...siteWords()].filter(({ text }) => OTHER_BAKES.test(text))).toEqual([]);
    for (const text of ['Ask about macarons', 'празнични торти', 'An event, a cake, or a question?', 'celebration cakes'])
      expect(OTHER_BAKES.test(text), text).toBe(true);
    for (const text of ['Soft cake, crumbled and rolled', 'Cake pops, made to order', '2 cake pops', 'a red velvet cake pop'])
      expect(OTHER_BAKES.test(text), text).toBe(false);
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
  test('lists the pages the answers bring, on the preview when given, and asks for the terms to be checked', () => {
    const bg = readBackText(sample, 'bg');
    expect(bg).toContain('НОВИ СТРАНИЦИ НА САЙТА, с тези отговори:\nАлергени: /bg/allergens');
    expect(bg).toMatch(/Общи условия: \/bg\/terms\. ВАЖНО: .*юрист/);
    expect(readBackText(sample, 'en')).toMatch(/Terms of sale: \/en\/terms\. IMPORTANT: .*lawyer/);
    expect(readBackText(sample, 'en', undefined, { termsChecked: sampleTermsChecked, preview: 'https://x.vercel.app' })).toContain(
      'Terms of sale: https://x.vercel.app/en/terms. Checked: Sample Checker, 2026-12-01.',
    );
    expect(readBack({ ...sample, about: unknown }, 'en').pages.waiting).toEqual(['About us: the About us text']);
    expect(readBackText(sample, 'en')).toContain('docs/lawyer-checklist.md');
  });

  test('says when the terms changed since their check', () => {
    const changed = { ...sample, payment: known({ ...answer(sample.payment)!, deposit: 'none' as const }) };
    expect(readBackText(changed, 'en', undefined, { termsChecked: sampleTermsChecked })).toMatch(/Terms of sale: \/en\/terms\. The terms CHANGED since the check \(Sample Checker, 2026-12-01\).*lawyer-checklist/);
    expect(readBackText(changed, 'bg', undefined, { termsChecked: sampleTermsChecked })).toContain('ПРОМЕНЕНИ след проверката');
  });

  test('once there are terms, asks for the key terms in every confirmation', () => {
    expect(readBackText(sample, 'bg')).toMatch(/ПОТВЪРЖДАВАНЕ НА ПОРЪЧКИ:\n.*правото на отказ не важи.*траен носител/);
    expect(readBack({ ...sample, company: unknown }, 'en').pages.confirming).toEqual([]);
  });

  test('says nothing about pages while none would show', () => {
    const none = { ...answersInUse({}), reviews: unknown, payment: unknown } as AllFacts;
    expect(readBackText(none, 'bg')).not.toContain('СТРАНИЦИ');
    expect(readBack(none, 'bg').pages.live).toEqual([]);
  });
});
