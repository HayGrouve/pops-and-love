import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { getDictionary } from '../../dictionaries';
import { answer, known, unconfirmed, unknown, type Fact } from '../../lib/fact';
import { facts } from '../../lib/facts';
import { checkFacts, factProblems, isEik, LAST_BLOCKER, questions } from '../../lib/facts-check';
import { allergens, type Company, type Facts } from '../../lib/facts-types';
import { allergensComplete, allergensOf, factsInUse } from '../../lib/facts-use';
import { popShapes } from '../../lib/pop-shape';
import { prices } from '../../lib/prices';
import { LEAD_DAYS, leadDaysText } from '../../lib/site';
import { sampleFacts } from '../fixtures/sample-facts';

const root = join(__dirname, '../..');
const sample = factsInUse({ FACTS: 'sample' });
/** What is wrong with the sample facts after a change, at one question */
const wrong = (question: number, change: Partial<Facts>) =>
  factProblems({ ...sample, ...change })
    .filter((problem) => problem.question === question)
    .map((problem) => problem.text);
const valueOf = <T>(fact: Fact<T>): T => answer(fact)!;
const t = { bg: 'Текст', en: 'Text' };

test.describe('a fact', () => {
  test('gives its value only once the owners have said it', () => {
    expect(answer(known(3))).toBe(3);
    expect(answer(unknown)).toBeUndefined();
    expect(answer(unconfirmed(3))).toBeUndefined();
    // a known "no" is an answer
    expect(answer(known(false))).toBe(false);
  });
});

test.describe('the questions', () => {
  test('28, the first 22 stop a launch, and every field belongs to exactly one', () => {
    expect(questions).toHaveLength(28);
    expect(LAST_BLOCKER).toBe(22);
    const fields = questions.flatMap((question) => question.fields);
    expect(new Set(fields).size).toBe(fields.length);
    expect([...fields].sort()).toEqual(Object.keys(facts).sort());
  });

  test('a question is done when all its fields are known and none is wrong', () => {
    const state = (all: Facts, number: number) => checkFacts(all)[number - 1];
    expect(state(sample, 12)).toMatchObject({ done: true, blocker: true, missing: [], problems: [] });
    expect(state(sample, 23).blocker).toBe(false);
    expect(state({ ...sample, closedDates: unknown }, 12)).toMatchObject({ done: false, missing: ['closedDates'] });
    expect(state({ ...sample, leadDays: unconfirmed(5) }, 12).missing).toEqual(['leadDays (confirm)']);
    expect(state({ ...sample, allergens: { ...sample.allergens, lemon: unknown } }, 9).missing).toEqual(['allergens.lemon']);
    expect(state({ ...sample, googleProfile: known('nothing') }, 28)).toMatchObject({ done: false, missing: [] });
  });

  test('lib/facts.ts has nothing that can’t be right', () => {
    expect(factProblems(facts)).toEqual([]);
  });

  test('the guide has every question, in both languages', () => {
    const guide = readFileSync(join(root, 'docs/client-answers.md'), 'utf8');
    const sections = guide.split(/^## (?=\d+\. )/m).slice(1);
    expect(sections.map((section) => parseInt(section))).toEqual(questions.map((_, i) => i + 1));
    sections.forEach((section, i) => {
      for (const part of ['**BG**', '**EN**', '**If unclear**', '**Edit**', '**On the site**', '**Check**']) expect(section, `${i + 1}`).toContain(part);
      for (const field of questions[i].fields) expect(section, `${i + 1}`).toContain(`\`${field}\``);
    });
  });
});

test.describe('the lead time', () => {
  test('one number, and the words everywhere follow it', () => {
    expect(answer(facts.leadDays) ?? LEAD_DAYS).toBe(LEAD_DAYS);
    expect(leadDaysText('en', 5)).toBe('5 days');
    expect(leadDaysText('bg', 5)).toBe('5 дни');
    expect(leadDaysText('en', 1)).toBe('1 day');
    expect(leadDaysText('bg', 1)).toBe('1 ден');
    for (const locale of ['bg', 'en'] as const) {
      const dictionary = getDictionary(locale);
      for (const text of [dictionary.how.steps[0].body, dictionary.how.stepsBox[1].body, dictionary.box.finish.orderAhead])
        expect(text).toContain(leadDaysText(locale));
    }
  });
});

test.describe('the sample facts', () => {
  test('only with FACTS=sample, and never in production', () => {
    expect(factsInUse({})).toBe(facts);
    expect(factsInUse({ FACTS: '' })).toBe(facts);
    expect(factsInUse({ VERCEL_ENV: 'production' })).toBe(facts);
    expect(factsInUse({ FACTS: 'sample', VERCEL_ENV: 'preview' }).pickup).toEqual(sampleFacts.pickup);
    expect(() => factsInUse({ FACTS: 'sample', VERCEL_ENV: 'production' })).toThrow('must never be published');
    expect(() => factsInUse({ FACTS: 'smaple' })).toThrow('only "sample"');
  });

  test('nothing the site is built from imports them, so no bundle can hold them', () => {
    const walk = (dir: string): string[] =>
      readdirSync(join(root, dir), { withFileTypes: true }).flatMap((entry) =>
        entry.isDirectory() ? walk(join(dir, entry.name)) : /\.(tsx?|mjs)$/.test(entry.name) ? [join(dir, entry.name)] : [],
      );
    const files = [...['app', 'components', 'dictionaries', 'lib'].flatMap(walk), 'proxy.ts', 'next.config.ts'];
    expect(files.length).toBeGreaterThan(50);
    for (const file of files) {
      const source = readFileSync(join(root, file), 'utf8');
      expect(source, file).not.toMatch(/(from|import|import\()\s*['"][^'"]*(fixtures|sample-facts)/);
      expect(source, file).not.toMatch(/Sample Street/);
    }
  });

  test('fill every field; the only thing that can be left is the stand-in prices', () => {
    expect(checkFacts(sample).flatMap((state) => state.missing)).toEqual([]);
    expect(checkFacts(sample).filter((state) => !state.done && state.number !== 2)).toEqual([]);
  });

  test('are obviously made up, and repeat nothing the site already shows', () => {
    for (const [field, fact] of Object.entries(facts)) if ('shown' in fact) expect(sampleFacts).not.toHaveProperty(field);
    expect(valueOf(sample.pickup)).toMatchObject({ address: { en: 'Sample: Sample Street 1' } });
    expect(valueOf(sample.contacts)).toBe((facts.contacts as { shown: unknown }).shown);
  });
});

test.describe('allergens', () => {
  test('in the law’s order: the flavour’s, plus what the shape adds; contained is not also a trace', () => {
    expect(allergens).toHaveLength(14);
    expect(allergensOf('lemon', 'cakepop', sample)).toEqual({ contains: ['gluten', 'eggs', 'milk'], traces: ['nuts'] });
    expect(allergensOf('lemon', 'cakesicle', sample)).toEqual({ contains: ['gluten', 'eggs', 'soybeans', 'milk'], traces: ['peanuts', 'nuts'] });
  });

  test('a shape can only add: every shape has all of its flavour’s', () => {
    for (const shape of popShapes)
      expect(allergensOf('vanilla', shape, sample)!.contains).toEqual(expect.arrayContaining(['gluten', 'eggs', 'milk']));
  });

  test('unknown is not "none"', () => {
    const partly = { allergens: { ...sample.allergens, lemon: unknown as Fact<never> } };
    expect(allergensOf('lemon', 'disc', partly)).toBeUndefined();
    expect(allergensComplete(partly)).toBe(false);
    expect(allergensComplete(sample)).toBe(true);
  });
});

test.describe('answers that can’t be right are found', () => {
  test('words: both languages, the right way round', () => {
    expect(wrong(11, { storage: known({ bg: 'В хладилник', en: ' ' }) })).toHaveLength(1);
    expect(wrong(11, { storage: known({ bg: 'In the fridge', en: 'В хладилник' }) })).toHaveLength(1);
    expect(wrong(8, { ingredients: { ...sample.ingredients, lemon: known({ bg: '', en: '' }) } })).toHaveLength(1);
  });
  test('values that are written elsewhere have to be changed there', () => {
    expect(wrong(5, { boxSizes: known([6, 12]) })).toHaveLength(1);
    expect(wrong(5, { shapesMixInOneBox: known(false) })).toHaveLength(1);
    expect(wrong(6, { boxCharges: known({ box: 100, discounts: [] }) })).toHaveLength(1);
    expect(wrong(12, { leadDays: known(LEAD_DAYS + 1) })).toHaveLength(1);
    expect(wrong(7, { pricesIncludeVat: known(!prices.vatIncluded) })).toHaveLength(1);
    expect(wrong(7, { vatRegistered: known(false) })).toHaveLength(prices.vatIncluded ? 1 : 0);
  });
  test('sizes the pictures don’t match', () => {
    const size = { widthCm: 3.8, heightCm: 4 };
    expect(wrong(4, { shapeSizes: known({ cakepop: size, disc: size, cakesicle: size }) })).toHaveLength(4);
  });
  test('allergens', () => {
    const one = (set: unknown) => wrong(9, { allergens: { ...sample.allergens, lemon: known(set as never) } });
    expect(one({ contains: [] })).toHaveLength(1);
    expect(one({ contains: ['gluten', 'wheat'] })).toEqual(['lemon: not one of the 14 allergens: wheat']);
    expect(one({ contains: ['milk'], extraIn: { disc: { traces: ['almonds'] } } })).toHaveLength(1);
  });
  test('a claim that isn’t true', () => {
    expect(wrong(10, { claims: { ...sample.claims, madagascanVanilla: known(false) } })).toHaveLength(1);
  });
  test('days, dates and times', () => {
    expect(wrong(11, { shelfLifeDays: known(0) })).toHaveLength(1);
    expect(wrong(12, { closedWeekdays: known(['monday' as never]) })).toHaveLength(1);
    expect(wrong(12, { closedDates: known([{ from: '2027-02-30', to: '2027-03-02' }]) })).toHaveLength(1);
    expect(wrong(12, { closedDates: known([{ from: '2027-03-02', to: '2027-03-01' }]) })).toHaveLength(1);
    const pickup = (hours: never) => wrong(13, { pickup: known({ city: t, hours }) });
    expect(pickup({} as never)).toHaveLength(1);
    expect(pickup({ mon: [{ from: '18:00', to: '10:00' }] } as never)).toHaveLength(1);
    expect(pickup({ mon: [{ from: '9', to: '18' }] } as never)).toHaveLength(1);
    expect(pickup({ mon: [{ from: '09:00', to: '18:00' }] } as never)).toEqual([]);
  });
  test('delivery and payment', () => {
    const zone = { id: 'a', name: t, cents: 500 };
    expect(wrong(14, { delivery: known({ how: t, zones: [] }) })).toHaveLength(1);
    expect(wrong(14, { delivery: known({ how: t, zones: [zone, zone] }) })).toHaveLength(1);
    expect(wrong(14, { delivery: known({ how: t, zones: [{ ...zone, cents: 4.5 }] }) })).toHaveLength(1);
    expect(wrong(14, { delivery: known('none'), pickup: known('none') })).toHaveLength(1);
    expect(wrong(14, { delivery: known('none') })).toEqual([]);
    const payment = valueOf(sample.payment);
    expect(wrong(15, { payment: known({ ...payment, methods: [] }) })).toHaveLength(1);
    expect(wrong(15, { payment: known({ ...payment, deposit: { percent: 0 } }) })).toHaveLength(1);
    expect(wrong(15, { payment: known({ ...payment, deposit: 'none' }) })).toEqual([]);
  });
  test('the company: the EIK’s check digit, and the VAT number agreeing with question 7', () => {
    for (const eik of ['000000000', '831902088', '175074752', '121699202']) expect(isEik(eik), eik).toBe(true);
    for (const eik of ['831902089', '12345678', '1234567890', 'BG831902088', '']) expect(isEik(eik), eik).toBe(false);
    const company = valueOf<Company>(sample.company);
    expect(wrong(19, { company: known({ ...company, eik: '123' }) })).toHaveLength(1);
    expect(wrong(19, { company: known({ ...company, vatNumber: 'none' }) })).toHaveLength(1);
    expect(wrong(19, { company: known({ ...company, vatNumber: '831902088' }) })).toHaveLength(1);
    expect(wrong(19, { vatRegistered: known(false) })).toHaveLength(1);
  });
  test('photos, reviews and the Google profile', () => {
    expect(wrong(24, { photos: known('received'), photoRights: known({ mayPublish: false }) })).toHaveLength(1);
    const review = valueOf(sample.reviews)[0];
    expect(wrong(26, { reviews: known([{ ...review, permission: '' }]) })).toHaveLength(1);
    expect(wrong(28, { googleProfile: known('maps') })).toHaveLength(1);
  });
});

test.describe('pnpm facts', () => {
  const run = (args: string[] = [], env: Record<string, string> = {}) => {
    const result = spawnSync(process.execPath, ['scripts/facts.mjs', ...args], {
      cwd: root,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, NODE_ENV: 'test', ...env },
    });
    return { code: result.status, out: result.stdout, err: result.stderr };
  };
  const open = checkFacts().filter((state) => state.blocker && !state.done).length;

  test('lists every question and ends well; with --launch it fails while a blocker is open', () => {
    const list = run();
    expect(list.code, list.err).toBe(0);
    questions.forEach(({ title }, i) => expect(list.out).toMatch(new RegExp(`^ ?${i + 1}  (done   |missing|PROBLEM)  .*${title}$`, 'm')));
    expect(run(['--launch']).code).toBe(open > 0 ? 1 : 0);
  });

  test('a launch is checked against the owners’ answers, never the sample ones', () => {
    const sampled = run([], { FACTS: 'sample' });
    expect(sampled.out).toContain('made-up sample facts');
    expect(run(['--launch'], { FACTS: 'sample' }).out).toBe(run(['--launch']).out);
    expect(run([], { FACTS: 'sample', VERCEL_ENV: 'production' }).code).toBe(1);
  });
});

test('the owners’ original photographs stay out of the repository', () => {
  expect(execFileSync('git', ['ls-files', 'scripts/photos/drop'], { cwd: root, encoding: 'utf8' })).toBe('');
});
