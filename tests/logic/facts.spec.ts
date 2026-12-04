import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { getDictionary } from '../../dictionaries';
import { answer, inForce, known, unconfirmed, unknown, type Fact } from '../../lib/fact';
import { facts } from '../../lib/facts';
import { checkFacts, factProblems, factWarnings, isEik, LAST_BLOCKER, questions, siteWords, wordsToChange } from '../../lib/facts-check';
import { allFacts, loadFacts } from '../../lib/facts-load';
import { versionOf, yesProblem, yesTo } from '../../lib/facts-readback';
import { forgotten } from '../../lib/facts-words';
import { allergenGroups, allergens, type AllFacts, type Company } from '../../lib/facts-types';
import { allergensComplete, allergensOf, factsInUse } from '../../lib/facts-use';
import { photos } from '../../lib/photos';
import { popShapes } from '../../lib/pop-shape';
import { boxLimitsText, flavourCountText, leadDaysText, mixText, owner, rules, rulesFrom, siteFacts } from '../../lib/rules';
import { sampleFacts, sampleSiteFacts } from '../fixtures/sample-facts';
import { frozen } from './frozen';

const root = join(__dirname, '../..');
/** Every question answered, whatever the owners have said */
const sample: AllFacts = { ...sampleFacts, ...sampleSiteFacts };
/** What is wrong with the sample answers after a change, at one question */
const wrong = (question: number, change: Partial<AllFacts>) =>
  factProblems({ ...sample, ...change }, { sample: true })
    .filter((problem) => problem.question === question)
    .map((problem) => problem.text);
/** The words a change makes untrue, at one question: the site's own, unless given others */
const untrue = (question: number, change: Partial<AllFacts>, words = siteWords()) =>
  wordsToChange({ ...sample, ...change }, words)
    .filter((found) => found.question === question)
    .map((found) => found.text);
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
    // the prices are two questions: the cake pops', and the other shapes'
    const fields = questions.slice(1).flatMap((question) => question.fields);
    expect(new Set(fields).size).toBe(fields.length);
    expect([...fields].sort()).toEqual(Object.keys({ ...facts, ...siteFacts }).sort());
  });

  test('a question is done when all its fields are known and none is wrong', () => {
    const state = (all: AllFacts, number: number) => checkFacts(all, { sample: true })[number - 1];
    expect(state(sample, 12)).toMatchObject({ done: true, blocker: true, missing: [], problems: [] });
    expect(state(sample, 23).blocker).toBe(false);
    expect(state({ ...sample, closedDates: unknown }, 12)).toMatchObject({ done: false, missing: ['closedDates'] });
    expect(state({ ...sample, leadDays: unconfirmed(5) }, 12).missing).toEqual(['leadDays (confirm)']);
    expect(state({ ...sample, allergens: { ...sample.allergens, lemon: unknown } }, 9).missing).toEqual(['allergens.lemon']);
    expect(state({ ...sample, shelfLifeDays: known(0) }, 11)).toMatchObject({ done: false, missing: [] });
  });

  test('prices: the cake pops are question 1, the other shapes question 2, and a pair that isn’t made needs none', () => {
    const missing = (all: AllFacts) => checkFacts(all, { sample: true }).map((state) => state.missing);
    const prices = { ...sample.prices, lemon: frozen.prices.lemon };
    expect(missing({ ...sample, prices }).slice(0, 2)).toEqual([[], ['prices.lemon.disc', 'prices.lemon.cakesicle']]);
    const asked = { ...sample.prices.lemon, cakepop: { cents: 250, placeholder: false, asked: true as const } };
    expect(missing({ ...sample, prices: { ...prices, lemon: asked } }).slice(0, 2)).toEqual([['prices.lemon.cakepop (confirm)'], []]);
    const pairs = known({ ...frozen.pairs, lemon: ['cakepop'] as const });
    expect(missing({ ...sample, prices, pairs })[1]).toEqual([]);
  });

  test('lib/facts.ts and lib/rules.ts have nothing that can’t be right', () => {
    expect(factProblems(allFacts({}))).toEqual([]);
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

test.describe('words made from the rules', () => {
  const at = (change: Partial<typeof frozen>) => ({ ...frozen, ...change });
  test('the lead time', () => {
    expect([leadDaysText('en', at({})), leadDaysText('bg', at({}))]).toEqual(['5\u00a0days', '5\u00a0дни']);
    expect([leadDaysText('en', at({ leadDays: 1 })), leadDaysText('bg', at({ leadDays: 1 }))]).toEqual(['1\u00a0day', '1\u00a0ден']);
  });
  test('the box sizes', () => {
    const boxes = { smallest: 8, largest: 18 };
    expect([boxLimitsText('en', at({ boxes })), boxLimitsText('bg', at({ boxes }))]).toEqual(['8 to\u00a018', '8 до\u00a018']);
  });
  test('what a box mixes', () => {
    expect([mixText('en', frozen), mixText('bg', frozen)]).toEqual(['flavours and shapes', 'вкусове и\u00a0форми']);
    const pairs = Object.fromEntries(Object.keys(frozen.pairs).map((id) => [id, ['cakepop']])) as unknown as typeof frozen.pairs;
    expect([mixText('en', at({ pairs })), mixText('bg', at({ pairs }))]).toEqual(['flavours', 'вкусове']);
  });
  test('how many flavours there are as cake pops', () => {
    expect([flavourCountText('en', frozen), flavourCountText('bg', frozen)]).toEqual(['6\u00a0flavours', '6\u00a0вкуса']);
    const pairs = { ...frozen.pairs, lemon: ['disc'] as const };
    expect(flavourCountText('en', at({ pairs }))).toBe('5\u00a0flavours');
    const one = Object.fromEntries(Object.keys(frozen.pairs).map((id) => [id, id === 'lemon' ? ['cakepop'] : ['disc']])) as unknown as typeof frozen.pairs;
    expect([flavourCountText('en', at({ pairs: one })), flavourCountText('bg', at({ pairs: one }))]).toEqual(['1\u00a0flavour', '1\u00a0вкус']);
  });
  test('both dictionaries use them wherever they name days or sizes, and type no number themselves', () => {
    for (const locale of ['bg', 'en'] as const) {
      const { meta, flavours, how, box } = getDictionary(locale);
      for (const text of [how.steps[1].body, box.finish.orderAhead]) expect(text).toContain(leadDaysText(locale));
      for (const text of [meta.description, flavours.intro, how.steps[0].body, box.sizesLine]) expect(text).toContain(boxLimitsText(locale));
      for (const text of [how.steps[0].body, box.sizesLine]) expect(text).toContain(mixText(locale));
      const source = readFileSync(join(root, `dictionaries/${locale}.ts`), 'utf8');
      expect(source).not.toMatch(/\b\d+ (to|до)(?: |\\u00a0)\d+/);
      expect(source).not.toMatch(/\b\d+(?: |\\u00a0)(days|дни|flavours|вкуса)/);
    }
  });
  test('the rules are read from the answers, confirmed or not', () => {
    expect(rulesFrom({ ...siteFacts, leadDays: unconfirmed(4), vat: known('not registered') })).toEqual({ ...rules, leadDays: 4, vatIncluded: false });
    expect(inForce(known(3))).toBe(3);
  });
});

test.describe('the sample facts', () => {
  test('only with FACTS=sample, and never in production', () => {
    for (const env of [{}, { FACTS: '' }, { VERCEL_ENV: 'production' }]) expect(loadFacts(env)).toBe(facts);
    // the reviews' private notes are left out
    expect({ ...factsInUse({}), reviews: null }).toEqual({ ...facts, reviews: null });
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

  test('a production build with them fails in next.config.ts, whatever its pages read', () => {
    const load = (env: Record<string, string>) =>
      spawnSync(process.execPath, ['-e', "require('next/dist/server/config').default('phase-production-build', process.cwd())"], {
        cwd: root,
        encoding: 'utf8',
        env: { PATH: process.env.PATH, NODE_ENV: 'production', ...env } as NodeJS.ProcessEnv,
      });
    const refused = load({ FACTS: 'sample', VERCEL_ENV: 'production' });
    expect(refused.status).not.toBe(0);
    expect(refused.stderr).toContain('must never be published');
    const preview = load({ FACTS: 'sample', VERCEL_ENV: 'preview' });
    expect(preview.status, preview.stderr).toBe(0);
  });

  test('fill every field, with nothing wrong but being made up', () => {
    expect(checkFacts(sample, { sample: true }).filter((state) => !state.done)).toEqual([]);
  });

  test('are obviously made up, and none of the owners’ answers are among them', () => {
    expect(allFacts({ FACTS: 'sample' })).toEqual(sample);
    expect(allFacts({})).toEqual({ ...facts, ...siteFacts });
    expect(valueOf(sample.pickup)).toMatchObject({ address: { en: 'Sample: Sample Street 1' } });
    expect(Object.values(inForce(sample.contacts)).filter((own) => Object.values(inForce(siteFacts.contacts)).includes(own))).toEqual([]);
  });
});

test.describe('the facts stay on the server', () => {
  const sources = new Map<string, string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (/\.tsx?$/.test(entry.name)) sources.set(path, readFileSync(join(root, path), 'utf8'));
    }
  };
  for (const dir of ['app', 'components', 'dictionaries', 'lib']) walk(dir);
  /** The files a file's code imports (type imports are gone once it is built) */
  const pathsIn = (source: string) =>
    [...source.matchAll(/(?:^|[;\s])(?:(?:import|export)\s(?!type\b)[^;'"]*?from\s*|import\s*\(?\s*)(['"])([^'"]+)\1/gm)].map((match) => match[2]);
  const importsOf = (file: string) =>
    pathsIn(sources.get(file)!)
      .filter((path) => /^[.@]\.?\//.test(path))
      .map((path) => (path.startsWith('@/') ? path.slice(2) : join(dirname(file), path)))
      .flatMap((base) => [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].filter((path) => sources.has(path)).slice(0, 1));
  const reach = (from: string[]) => {
    const seen = new Set(from);
    for (const file of seen) for (const next of importsOf(file)) seen.add(next);
    return seen;
  };
  const client = reach([...sources].filter(([, source]) => /^['"]use client['"]/m.test(source)).map(([file]) => file));
  const private_ = ['lib/facts.ts', 'lib/facts-load.ts', 'lib/facts-use.ts', 'lib/facts-check.ts', 'lib/facts-readback.ts', 'lib/facts-words.ts'];

  test('every way to import is seen', () => {
    const source = `import { a } from './a'; import b from "./b";import './c'\nexport * from "./d"; const e = import("./e");
      import type { F } from './f'; import { g,
        h } from './g'; const i = await import('./i');`;
    expect(pathsIn(source)).toEqual(['./a', './b', './c', './d', './e', './g', './i']);
  });

  test('no file the browser gets reaches them', () => {
    // the walk works: it finds the builder and what it is made from
    for (const file of ['components/BoxBuilder.tsx', 'lib/box-text.ts', 'lib/rules.ts']) expect(client).toContain(file);
    expect(private_.filter((file) => client.has(file))).toEqual([]);
  });

  test('pages read them only through lib/facts-use.ts, which has no private notes', () => {
    const inside = [...private_, 'lib/facts-types.ts'];
    for (const file of sources.keys())
      if (!inside.includes(file)) expect(importsOf(file).filter((path) => private_.includes(path) && path !== 'lib/facts-use.ts'), file).toEqual([]);
    const review = { text: 'Good', locale: 'en' as const, name: 'A', permission: 'PRIVATE' };
    expect(valueOf(loadFacts({ FACTS: 'sample' }).reviews)[0].permission).toBeTruthy();
    expect(JSON.stringify(factsInUse({ FACTS: 'sample' }))).not.toContain('permission');
    expect(Object.keys(valueOf(factsInUse({ FACTS: 'sample' }).reviews)[0]).sort()).toEqual(Object.keys(review).filter((key) => key !== 'permission').sort());
  });
});

test.describe('allergens', () => {
  test('in the law’s order: the flavour’s, plus what the shape adds; contained is not also a trace', () => {
    expect(allergenGroups).toHaveLength(14);
    expect(allergens).not.toContain('gluten');
    expect(allergensOf('lemon', 'cakepop', sample)).toEqual({ contains: ['gluten:wheat', 'eggs', 'milk'], traces: ['nuts'] });
    expect(allergensOf('lemon', 'cakesicle', sample)).toEqual({
      contains: ['gluten:wheat', 'eggs', 'soybeans', 'milk', 'nuts:almonds'],
      traces: ['peanuts', 'nuts'],
    });
  });

  test('a shape can only add: every shape has all of its flavour’s', () => {
    for (const shape of popShapes)
      expect(allergensOf('vanilla', shape, sample)!.contains).toEqual(expect.arrayContaining(['gluten:wheat', 'eggs', 'milk']));
  });

  test('nothing missing reads as "none": a flavour without its whole answer has no list, and the site then shows no list at all', () => {
    const lemon = (set: unknown) => ({ allergens: { ...sample.allergens, lemon: known(set as never) } });
    const whole = { contains: ['milk'], traces: [], extraIn: {} };
    expect(allergensOf('lemon', 'cakepop', lemon(whole))).toEqual({ contains: ['milk'], traces: [] });
    for (const part of [{ ...whole, traces: undefined }, { ...whole, contains: undefined }, { ...whole, extraIn: undefined }]) {
      expect(allergensOf('lemon', 'cakepop', lemon(part))).toBeUndefined();
      expect(allergensComplete(lemon(part))).toBe(false);
      expect(wrong(9, lemon(part))).toHaveLength(1);
    }
    const shape = lemon({ ...whole, extraIn: { disc: { contains: ['eggs'] } } });
    expect(allergensOf('lemon', 'disc', shape)).toBeUndefined();
    expect(allergensComplete(shape)).toBe(false);
    const partly = { allergens: { ...sample.allergens, lemon: unknown } };
    expect(allergensOf('lemon', 'cakepop', partly)).toBeUndefined();
    expect(allergensComplete(partly)).toBe(false);
    expect(allergensComplete(sample)).toBe(true);
  });
});

test.describe('answers that can’t be right are found', () => {
  test('words: both languages, the right way round', () => {
    expect(wrong(11, { storage: known({ bg: 'В хладилник', en: ' ' }) })).toHaveLength(1);
    expect(wrong(11, { storage: known({ bg: 'In the fridge', en: 'В хладилник' }) })).toHaveLength(1);
    expect(wrong(11, { storage: known({ bg: 'Keep in the fridge', en: 'Keep in the fridge' }) })[0]).toContain('in English');
    // a name may be the same in both
    expect(wrong(14, { delivery: known({ how: t, zones: [{ id: 'a', name: { bg: 'Econt', en: 'Econt' }, cents: 500 }] }) })).toEqual([]);
    expect(wrong(24, { photoRights: known({ mayPublish: true, credit: { bg: 'Ann Lee', en: 'Ann Lee' } }) })).toEqual([]);
    expect(wrong(8, { ingredients: { ...sample.ingredients, lemon: known({ bg: '', en: '' }) } })).toHaveLength(1);
  });
  test('made-up text', () => {
    const real = (change: Partial<AllFacts>) => factProblems({ ...sample, ...change }).filter((problem) => problem.question === 11);
    expect(real({ storage: known({ bg: 'В хладилник, примерно на 5 градуса', en: 'In the fridge' }) })).toEqual([]);
    for (const bg of ['ще питам', 'Да се попълни.']) expect(real({ storage: known({ bg, en: 'In the fridge' }) }), bg).toHaveLength(1);
    for (const en of ['Sample: in the fridge', 'TODO', '…', 'Lorem ipsum', 'Will ask them']) expect(real({ storage: known({ bg: 'В хладилник', en }) })).toHaveLength(1);
    // every question answered with the sample facts' words is caught
    const caught = new Set(factProblems(sample).map((problem) => problem.question));
    for (const question of [8, 11, 12, 13, 14, 15, 16, 17, 19, 20, 21, 24, 26, 27, 28]) expect([...caught]).toContain(question);
  });
  test('prices: whole cents, 50 to 5000', () => {
    const lemon = (cents: number) => ({ prices: { ...sample.prices, lemon: { ...sample.prices.lemon, cakepop: owner(cents) } } });
    for (const cents of [2.9, 0, 49, 5001, NaN, -290]) expect(wrong(1, lemon(cents)), `${cents}`).toHaveLength(1);
    expect(wrong(1, lemon(2.9))[0]).toContain('whole cents');
    expect([...wrong(1, lemon(50)), ...wrong(1, lemon(5000))]).toEqual([]);
    const disc = { prices: { ...sample.prices, lemon: { ...sample.prices.lemon, disc: owner(3) } } };
    expect(wrong(2, disc)).toHaveLength(1);
  });
  test('shapes', () => {
    const pairs = (lemon: readonly string[], rest?: readonly string[]) =>
      wrong(3, { pairs: known(Object.fromEntries(Object.entries(frozen.pairs).map(([id, all]) => [id, id === 'lemon' ? lemon : (rest ?? all)])) as never) });
    expect(pairs(['cakepop', 'disc'])).toEqual([]);
    expect(pairs([])).toHaveLength(1);
    expect(pairs(['cakepop', 'cakepop'])).toHaveLength(1);
    expect(pairs(['ball'])).toHaveLength(1);
    expect(pairs(['disc'], ['disc'])).toHaveLength(1); // no cake pops at all
  });
  test('boxes', () => {
    const boxes = (smallest: number, largest: number) => wrong(5, { boxes: known({ smallest, largest }) });
    expect(boxes(6, 18)).toEqual([]);
    for (const [smallest, largest] of [[6, 25], [5, 24], [6, 26], [18, 6], [6, 6], [0, 24]]) expect(boxes(smallest, largest), `${smallest} ${largest}`).toHaveLength(1);
    expect(wrong(5, { shapesMixInOneBox: known(false) })).toHaveLength(1);
  });
  test('charges', () => {
    const charges = (value: unknown) => wrong(6, { charges: known(value as never) });
    expect(charges({ box: 150, discounts: [{ from: 12, percent: 5 }, { from: 24, cents: 200 }] })).toEqual([]);
    for (const discount of [
      { from: 12, percent: 0.05 },
      { from: 12, percent: 0.5 },
      { from: 12, percent: 51 },
      { from: 30, percent: 5 },
      { from: 4, percent: 5 },
      { from: 12, cents: 2 },
      { from: 12, cents: 1.5 },
      { from: 6, cents: 1400 },
    ])
      expect(charges({ box: 0, discounts: [discount] }), JSON.stringify(discount)).toHaveLength(1);
    for (const box of [1.5, 49, -100, 2001]) expect(charges({ box, discounts: [] }).length, `${box}`).toBeGreaterThan(0);
    expect(charges({ box: { 6: 100 }, discounts: [] })).toHaveLength(9);
  });
  test('VAT and lead time', () => {
    expect(wrong(7, { vat: known('excluded' as never) })).toHaveLength(1);
    for (const days of [0, -1, 2.5, 61, NaN]) expect(wrong(12, { leadDays: known(days) }), `${days}`).toHaveLength(1);
  });
  test('contacts and channels', () => {
    const contacts = valueOf(sample.contacts);
    for (const change of [{ phone: '0888 000 000' }, { phone: '+35988800000' }, { phone: '+359088800000' }, { email: 'a@b' }, { email: 'a b@c.bg' }, { email: 'a.b.bg' }, { instagram: '@a' }, { tiktok: 'https://tiktok.com/@a' }])
      expect(wrong(18, { contacts: known({ ...contacts, ...change }) }), JSON.stringify(change)).toHaveLength(1);
    expect(wrong(18, { channels: known([]) })).toHaveLength(1);
    expect(wrong(18, { channels: known(['viber', 'viber']) })).toHaveLength(1);
    expect(wrong(18, { channels: known(['telegram' as never]) })).toHaveLength(1);
  });
  // the sentences are written out here, so that one changed on the site for an owner's answer changes nothing in these tests
  test('every word on the site is searched, with plain spaces, so a no-break space never hides one', () => {
    const words = siteWords();
    for (const locale of ['bg', 'en'] as const) {
      const { hero, how, box, privacy } = getDictionary(locale);
      const plain = (text: string) => text.replace(/\u00a0/g, ' ').replace(/[\u00ad\u2060]/g, '');
      for (const [at, text] of [
        ['hero.sub', hero.sub],
        ['how.steps.2.title', how.steps[2].title],
        ['box.priceNote.vat', box.priceNote.vat],
        ['privacy.sections.0.body.0', privacy.sections[0].body[0] as string],
      ])
        expect(words).toContainEqual({ at: `${locale} ${at}`, text: plain(text) });
    }
    expect(words.some(({ text }) => /[\u00a0\u2060]/.test(text))).toBe(false);
    expect(words.length).toBeGreaterThan(300);
  });
  test('a false claim, until its words are gone', () => {
    const said = {
      madagascanVanilla: ['I’m the classic: real Madagascan vanilla seeds', 'със семена от истинска мадагаскарска ванилия'],
      realChocolate: ['A coat of real chocolate', 'В истински шоколад', 'Tart berry, white chocolate', 'с шоколадови нишки'],
      handmade: ['Handmade cake pops to order', 'Ръчно правени кейк попс', 'Drizzled by hand', 'Оформени и глазирани на ръка'],
      bakedForTheDay: ['Baked fresh for the day you choose', 'Изпечени специално за деня, който избереш', 'Fresh on the day', 'Приготвяме ги в самия ден', 'специално за твоя празник'],
    };
    for (const [claim, sentences] of Object.entries(said)) {
      const change = { claims: { ...sample.claims, [claim]: known(false) } };
      const words = sentences.map((text, i) => ({ at: `en here.${i}`, text }));
      expect(untrue(10, change, words), claim).toEqual([expect.stringMatching(new RegExp(`${words.map(({ at }) => at).join(', ')}$`))]);
      // words gone: the answer stays false, and the question is done
      expect(untrue(10, change, [])).toEqual([]);
      // a true one may be said
      expect(untrue(10, {}, words)).toEqual([]);
    }
    const coating = [{ at: 'bg x', text: 'глазура с вкус на шоколад' }, { at: 'en x', text: 'a chocolate-flavoured coating' }];
    expect(untrue(10, { claims: { ...sample.claims, realChocolate: known(false) } }, coating)).toEqual([]);
  });
  /** Answers in words that speak of nothing, so only a test's own words are found */
  const quiet = {
    payment: known({ ...valueOf(sample.payment), how: t }),
    pickup: known({ city: t, hours: 'by appointment' as const }),
    delivery: known({ how: t, zones: [{ id: 'a', name: t, cents: 500 }] }),
  };
  test('no pickup, no delivery, no macarons, no cakes: while the site says otherwise', () => {
    const said = (change: Partial<AllFacts>, question: number, words: string[]) => {
      for (const text of words) expect(untrue(question, { ...quiet, ...change }, [{ at: 'here', text }]), text).toHaveLength(1);
    };
    said({ pickup: known('none') }, 13, ['Collect or delivery: ', 'Collect or have it delivered', 'You can pick it up', 'Вземи на място', 'Взимане на място', 'дали ще я вземеш']);
    said({ delivery: known('none') }, 14, [
      'Collect or have it delivered',
      'Prices include VAT. When you order, we’ll tell you what delivery costs.',
      'except what a courier needs',
      'Вземане или доставка: ',
      'При поръчка ти казваме колко струва доставката.',
      'освен с куриера',
    ]);
    said({ otherBakes: known({ macarons: false, celebrationCakes: true }) }, 25, ['Ask about macarons', 'френски макарони']);
    said({ otherBakes: known({ macarons: true, celebrationCakes: false }) }, 25, ['An event, a cake, or a question?', 'празнични торти']);
    // the delivery sentence is true for any delivery but none
    const sentences = ['When you order, we’ll tell you what delivery costs.', 'При поръчка ти казваме колко струва доставката.'].map((text) => ({ at: 'here', text }));
    for (const cents of ['free', 'agreed', 500] as const) expect(untrue(14, { delivery: known({ how: t, zones: [{ id: 'a', name: t, cents }] }) }, sentences)).toEqual([]);
    // words stop a launch, not a read-back
    expect(checkFacts({ ...sample, delivery: known('none') }, { sample: true, words: sentences })[13]).toMatchObject({ done: false, problems: [], missing: [], words: [expect.any(String)] });
    // what isn't about it stays
    const other = ['It collects as little as it can', 'Cake pops in 6 flavours', 'our hosting provider', 'хостинг доставчика ни'].map((text) => ({ at: 'en', text }));
    const none = { pickup: known('none' as const), otherBakes: known({ macarons: false, celebrationCakes: false }) };
    expect(wordsToChange({ ...sample, ...quiet, ...none }, other)).toEqual([]);
    expect(wordsToChange({ ...sample, ...quiet, delivery: known('none') }, other)).toEqual([]);
  });
  test('answers that contradict each other in words', () => {
    const both = (question: number, change: Partial<AllFacts>, where: string) =>
      expect(untrue(question, { ...quiet, ...change }, []), where).toEqual([expect.stringContaining(`answer ${where}`)]);
    const paid = (methods: readonly ('cash' | 'card' | 'bank-transfer' | 'revolut' | 'cash-on-delivery')[], en: string, deposit: 'none' | { percent: number } = { percent: 50 }) =>
      known({ methods, deposit, how: { bg: 'Текст', en } });
    both(13, { pickup: known('none'), payment: paid(['cash'], 'The rest on collection.') }, 'payment.how en');
    both(13, { pickup: known('none'), urgentOrders: known({ possible: true, note: { bg: 'Взимаш я същия ден.', en: 'Text' } }) }, 'urgentOrders.note bg');
    both(14, { delivery: known('none'), payment: paid(['cash'], 'You pay the courier.') }, 'payment.how en');
    both(15, { payment: paid(['cash'], 'The deposit by post.', 'none') }, 'payment.how en');
    both(15, { payment: paid(['cash'], 'Text', 'none'), replies: known({ who: t, howFast: t, confirmedWhen: { bg: 'Когато получим капарото.', en: 'Text' } }) }, 'replies.confirmedWhen bg');
    both(15, { payment: paid(['cash'], 'The deposit by bank transfer.') }, 'payment.how en');
    both(15, { payment: paid(['revolut'], 'By card, please.') }, 'payment.how en');
    both(18, { channels: known(['viber']), replies: known({ who: { bg: 'Мария, в WhatsApp', en: 'Text' }, howFast: t, confirmedWhen: t }) }, 'replies.who bg');
    both(10, { claims: { ...sample.claims, realChocolate: known(false) }, ingredients: { ...sample.ingredients, lemon: known({ bg: 'Текст', en: 'white chocolate' }) } }, 'ingredients.lemon en');
    both(10, { claims: { ...sample.claims, handmade: known(false) }, about: known([{ bg: 'Всичко правим на ръка.', en: 'Text' }]) }, 'about.0 bg');
    both(25, { otherBakes: known({ macarons: false, celebrationCakes: true }), replies: known({ who: t, howFast: { bg: 'За торти и макарони – до ден.', en: 'Text' }, confirmedWhen: t }) }, 'replies.howFast bg');
    both(7, { vat: known('not registered'), payment: paid(['cash'], 'Prices with VAT.') }, 'payment.how en');
    // none of these is one
    for (const how of ['No deposit, cash.', 'Без капаро, в брой.', 'Cash on collection.', 'We don’t ask for a deposit.'])
      expect(untrue(15, { ...quiet, payment: known({ methods: ['cash'], deposit: 'none', how: { bg: how, en: how } }) }, []), how).toEqual([]);
    expect(untrue(15, { payment: paid(['cash-on-delivery'], 'In cash, to the courier.') }, [])).toEqual([]);
    // a story of what was once, and the customers' own words
    const was = { about: known([{ bg: 'Започнахме с торти.', en: 'We began with cakes.' }]), reviews: known([{ text: 'Great cakes!', locale: 'en' as const, name: 'A', permission: 'B' }]) };
    expect(untrue(25, { ...quiet, ...was, otherBakes: known({ macarons: true, celebrationCakes: false }) }, [])).toEqual([]);
  });
  test('sizes the pictures don’t match', () => {
    const ours = { cakepop: { widthCm: 3.8 }, disc: { widthCm: 6.5 }, cakesicle: { widthCm: 5, heightCm: 8 } };
    expect(wrong(4, { shapeSizes: known(ours) })).toEqual([]);
    for (const widthCm of [6, 7]) expect(wrong(4, { shapeSizes: known({ ...ours, disc: { widthCm } }) })).toEqual([]);
    for (const widthCm of [5.9, 7.1]) expect(wrong(4, { shapeSizes: known({ ...ours, disc: { widthCm } }) })).toHaveLength(1);
  });
  test('allergens: the law’s words, gluten and nuts with their kind', () => {
    const one = (set: object) => wrong(9, { allergens: { ...sample.allergens, lemon: known({ traces: [], extraIn: {}, ...set } as never) } });
    expect(one({ contains: ['gluten:wheat', 'nuts:almonds'], traces: ['nuts', 'gluten'] })).toEqual([]);
    expect(one({ contains: [] })).toHaveLength(1);
    expect(one({ contains: ['gluten', 'wheat'] })[0]).toContain('gluten, wheat');
    expect(one({ contains: ['nuts'] })).toHaveLength(1);
    expect(one({ contains: ['milk'], traces: ['almonds'] })).toHaveLength(1);
    expect(one({ contains: ['milk'], extraIn: { disc: { contains: ['almonds'], traces: [] } } })).toHaveLength(1);
    expect(one({ contains: ['milk'], extraIn: { ball: { contains: ['eggs'], traces: [] } } })).toHaveLength(1);
  });
  test('ingredients that bring an allergen the list doesn’t have: to be sure of before launch', () => {
    const missing = (bg: string, en: string, listed: never[] = []) => forgotten({ bg, en }, listed).map(({ allergen }) => allergen);
    expect(missing('захар, пшенично брашно', 'sugar, wheat flour')).toEqual(['gluten']);
    expect(missing('ванилов пандишпан', 'vanilla sponge')).toEqual(['gluten']);
    expect(missing('яйца', 'eggs')).toEqual(['eggs']);
    for (const milk of ['масло', 'бита сметана', 'ванилов крем', 'бял шоколад', 'млечен шоколад', 'сухо мляко']) expect(missing(milk, '-'), milk).toEqual(['milk']);
    for (const milk of ['butter', 'whipped cream', 'white chocolate', 'milk chocolate']) expect(missing('-', milk), milk).toEqual(['milk']);
    expect(missing('лецитин от соя', 'soya lecithin')).toEqual(['soybeans']);
    expect(missing('соев лецитин', 'soy lecithin')).toEqual(['soybeans']);
    expect(missing('бадеми', 'almonds')).toEqual(['nuts:almonds']);
    expect(missing('лешници, орехи', 'hazelnuts, walnuts')).toEqual(['nuts', 'nuts:hazelnuts', 'nuts:walnuts']);
    expect(missing('фъстъци', 'peanuts')).toEqual(['peanuts']);
    expect(missing('какаово масло, слънчогледово масло, кокосов орех, захар, малини', 'cocoa butter, sunflower oil, coconut, sugar, raspberries')).toEqual([]);
    expect(missing('брашно, бадеми', 'flour, almonds', ['gluten:oats', 'nuts:almonds'] as never[])).toEqual([]);

    const lemon = (more: object) => ({
      ingredients: { ...sample.ingredients, lemon: known({ bg: 'брашно, соев лецитин, масло', en: 'flour, soya lecithin, butter' }) },
      allergens: { ...sample.allergens, lemon: known({ contains: ['gluten:wheat', 'milk'], traces: [], extraIn: {}, ...more } as never) },
    });
    const [warning, ...rest] = factWarnings(lemon({}));
    expect(rest).toEqual([]);
    expect(warning).toMatchObject({ question: 9, text: expect.stringMatching(/^lemon: ".*" is in the ingredients, but soybeans/) });
    expect(factWarnings(lemon({ why: { soybeans: 'sunflower lecithin' } }))).toEqual([]);
    expect(factWarnings(lemon({ why: { milk: 'x', soybeans: ' ' } }))).toHaveLength(1);
    expect(factWarnings(lemon({ extraIn: { disc: { contains: ['soybeans'], traces: [] } } }))).toEqual([]);
    // a trace isn't enough
    expect(factWarnings(lemon({ traces: ['soybeans'] }))).toHaveLength(1);
    expect(checkFacts({ ...sample, ...lemon({}) }, { sample: true })[8]).toMatchObject({ done: true, problems: [], warnings: [warning.text] });
  });
  test('days, dates and times', () => {
    for (const days of [0, 1.5, 61]) expect(wrong(11, { shelfLifeDays: known(days) })).toHaveLength(1);
    expect(wrong(12, { closedWeekdays: known(['monday' as never]) })).toHaveLength(1);
    expect(wrong(12, { closedDates: known([{ from: '2027-02-30', to: '2027-03-02' }]) })).toHaveLength(1);
    expect(wrong(12, { closedDates: known([{ from: '2027-03-02', to: '2027-03-01' }]) })).toHaveLength(1);
    const pickup = (hours: never) => wrong(13, { closedWeekdays: known([]), pickup: known({ city: t, hours }) });
    expect(pickup({} as never)).toHaveLength(1);
    expect(pickup({ mon: [{ from: '18:00', to: '10:00' }] } as never)).toHaveLength(1);
    expect(pickup({ mon: [{ from: '9', to: '18' }] } as never)).toHaveLength(1);
    const monday = { mon: [{ from: '09:00', to: '18:00' }] };
    expect(pickup(monday as never)).toEqual([]);
    expect(pickup('by appointment' as never)).toEqual([]);
    expect(pickup('when we like' as never)).toHaveLength(1);
    const off = { closedWeekdays: known(['mon'] as const) };
    expect(wrong(13, { ...off, pickup: known({ city: t, hours: monday }) })).toHaveLength(1);
    expect(wrong(13, { ...off, pickup: known({ city: t, hours: { tue: monday.mon } }) })).toEqual([]);
  });
  test('delivery and payment', () => {
    const zone = { id: 'a', name: t, cents: 500 };
    expect(wrong(14, { delivery: known({ how: t, zones: [] }) })).toHaveLength(1);
    expect(wrong(14, { delivery: known({ how: t, zones: [zone, zone] }) })).toHaveLength(1);
    const one = (change: object) => wrong(14, { delivery: known({ how: t, zones: [{ ...zone, ...change }] }) });
    for (const cents of [0, 5, 99, 4.5, 10001, null]) expect(one({ cents }), `${cents}`).toHaveLength(1);
    for (const cents of [100, 500, 'free', 'agreed']) expect(one({ cents }), `${cents}`).toEqual([]);
    expect(one({ freeFromCents: 5000 })).toEqual([]);
    expect(one({ freeFromCents: 999 })[0]).toContain('really?');
    const noPrices = Object.fromEntries(Object.entries(sample.prices).map(([id]) => [id, { cakepop: owner(NaN), disc: owner(NaN), cakesicle: owner(NaN) }]));
    for (const text of wrong(14, { prices: noPrices as never, delivery: known({ how: t, zones: [{ ...zone, freeFromCents: 5000 }] }) })) expect(text).not.toContain('NaN');
    for (const freeFromCents of [50, 50.5, 99999]) expect(one({ freeFromCents }), `${freeFromCents}`).toHaveLength(1);
    expect(one({ cents: 'agreed', freeFromCents: 5000 })).toHaveLength(1);
    expect(wrong(14, { delivery: known('none'), pickup: known('none') })).toHaveLength(1);
    expect(wrong(14, { delivery: known('none') })).toEqual([]);
    const payment = valueOf(sample.payment);
    expect(wrong(15, { payment: known({ ...payment, methods: [] }) })).toHaveLength(1);
    for (const deposit of [{ percent: 0 }, { percent: 0.5 }, { percent: 101 }, { cents: 10 }, { cents: 10.5 }, { cents: 10000 }, {}, undefined])
      expect(wrong(15, { payment: known({ ...payment, deposit: deposit as never }) }), JSON.stringify(deposit)).toHaveLength(1);
    expect(wrong(15, { payment: known({ ...payment, deposit: 'none' }) })).toEqual([]);
    // the cheapest box is 6 × 2.50
    expect(wrong(15, { payment: known({ ...payment, deposit: { cents: 1500 } }) })).toEqual([]);
    expect(wrong(15, { payment: known({ ...payment, deposit: { cents: 1501 } }) })[0]).toContain('cheapest box costs €15.00');
    const onDelivery = { payment: known({ ...payment, methods: ['cash', 'cash-on-delivery'] as const }) };
    expect(wrong(15, onDelivery)).toEqual([]);
    expect(wrong(15, { ...onDelivery, delivery: known('none') })[0]).toContain('question 14 says there is no delivery');
  });
  test('the company: the EIK’s check digit, and the VAT number agreeing with question 7', () => {
    for (const eik of ['831902088', '175074752', '121699202']) expect(isEik(eik), eik).toBe(true);
    for (const eik of ['000000000', '0000000000000', '831902089', '12345678', '1234567890', 'BG831902088', '']) expect(isEik(eik), eik).toBe(false);
    const company = valueOf<Company>(sample.company);
    expect(wrong(19, { company: known({ ...company, eik: '123', vatNumber: 'BG123' }) })).toHaveLength(1);
    expect(wrong(19, { company: known({ ...company, vatNumber: 'none' }) })).toHaveLength(1);
    expect(wrong(19, { company: known({ ...company, vatNumber: '831902088' }) })).toHaveLength(1);
    expect(wrong(19, { company: known({ ...company, vatNumber: 'BG831902088' }) })).toHaveLength(1);
    expect(wrong(19, { vat: known('not registered') })).toHaveLength(1);
    expect(wrong(19, { vat: known('not registered'), company: known({ ...company, vatNumber: 'none' }) })).toEqual([]);
    expect(wrong(20, { bfsaRegistration: known('да') })).toHaveLength(1);
  });
  test('photos, reviews and the Google profile', () => {
    expect(wrong(24, { photos: known('received'), photoRights: known({ mayPublish: false }) })).toHaveLength(1);
    const review = valueOf(sample.reviews)[0];
    expect(wrong(26, { reviews: known([{ ...review, permission: '' }]) })).toHaveLength(1);
    const profile = (link: string) => factProblems({ ...sample, googleProfile: known(link) }).filter((problem) => problem.question === 28);
    for (const link of ['maps', 'http://maps.google.com/x', 'https://facebook.com/google.com/x', 'https://google.evil.com/maps', 'https://notgoogle.com/x', 'https://evil.com.goo.gl/x']) expect(profile(link), link).toHaveLength(1);
    for (const link of ['none', 'https://maps.app.goo.gl/abc', 'https://www.google.com/maps/place/x', 'https://g.page/x']) expect(profile(link), link).toEqual([]);
    const received = factProblems({ ...sample, photos: known('received') }).filter((problem) => problem.question === 23);
    expect(received).toHaveLength(photos.length === 0 ? 1 : 0);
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
  const said = existsSync(join(root, 'docs/client-yes.json'));

  test('lists every question and ends well; with --launch it fails while a blocker is open', () => {
    const list = run();
    expect(list.code, list.err).toBe(0);
    questions.forEach(({ title }, i) => expect(list.out).toMatch(new RegExp(`^ ?${i + 1}  (done   |missing|PROBLEM|words  )  .*${title}$`, 'm')));
    if (open > 0 || !said) expect(run(['--launch']).code).toBe(1);
  });

  test('a launch is checked against the owners’ answers, never the sample ones', () => {
    const sampled = run([], { FACTS: 'sample' });
    expect(sampled.out).toContain('made-up sample facts');
    expect(run(['--launch'], { FACTS: 'sample' }).out).toBe(run(['--launch']).out);
    expect(run([], { FACTS: 'sample', VERCEL_ENV: 'production' }).code).toBe(1);
    for (const args of [['--lunch'], ['--launch', '--en'], ['--yes'], ['--readback', 'bg'], ['--en']]) expect(run(args), `${args}`).toMatchObject({ code: 1, out: '' });
  });
});

test.describe('the owners’ yes', () => {
  test('is to these very answers: any later change needs a new one', () => {
    const yes = yesTo(versionOf(sample), '2027-01-31', sample, '2027-01-31');
    expect(yes).toEqual({ date: '2027-01-31', version: versionOf(sample) });
    expect(yesProblem(yes, sample)).toBeUndefined();
    expect(yesProblem(undefined, sample)).toContain('haven’t said yes');
    const changes: Partial<AllFacts>[] = [
      { leadDays: known(4) },
      { leadDays: unconfirmed(5) },
      { prices: { ...sample.prices, lemon: { ...sample.prices.lemon, cakepop: owner(251) } } },
      { allergens: { ...sample.allergens, lemon: known({ ...valueOf(sample.allergens.lemon), traces: [] }) } },
    ];
    for (const change of changes) expect(yesProblem(yes, { ...sample, ...change }), JSON.stringify(change)).toContain('changed after');
    // the order the fields are written in is not an answer
    expect(versionOf(Object.fromEntries(Object.entries(sample).reverse()) as unknown as AllFacts)).toBe(versionOf(sample));
  });

  test('is written down only with the read-back’s version and a date', () => {
    expect(() => yesTo('00000000', '2027-01-31', sample, '2027-01-31')).toThrow('send the owners a new read-back');
    expect(() => yesTo(versionOf(sample), '2027-02-01', sample, '2027-01-31')).toThrow('in the future');
    for (const date of ['31.01.2027', '2027-02-30', 'today', '2027-13-01']) expect(() => yesTo(versionOf(sample), date, sample), date).toThrow('Not a date');
  });

  test('pnpm facts --readback prints the sample answers; --yes with another version writes nothing', () => {
    const run = (...args: string[]) =>
      spawnSync(process.execPath, ['scripts/facts.mjs', ...args], { cwd: root, encoding: 'utf8', env: { PATH: process.env.PATH, NODE_ENV: 'test', FACTS: 'sample' } });
    expect(run('--readback').stdout).toContain('Адресът СЕ ВИЖДА на сайта: Примерно: ул. „Примерна“ 1.');
    expect(run('--readback', '--en').stdout).toContain('The address SHOWS on the site: Sample: Sample Street 1.');
    expect(run('--yes', 'nothing!', '2027-01-31').status).toBe(1);
  });
});

test('the owners’ original photographs stay out of the repository', () => {
  expect(execFileSync('git', ['ls-files', 'scripts/photos/drop'], { cwd: root, encoding: 'utf8' })).toBe('');
});
