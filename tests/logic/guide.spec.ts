import { ESLint } from 'eslint';
import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import { boxOrder, boxPriceParts, boxSummary, emptyBox, fillRest, sizesSold } from './frozen';
import { inForce, known, unconfirmed, unknown } from '../../lib/fact';
import { checkFacts, factProblems, factWarnings, questions } from '../../lib/facts-check';
import { readBack, readBackText, siteChanges, versionOf } from '../../lib/facts-readback';
import type { AllFacts } from '../../lib/facts-types';
import { allergensComplete } from '../../lib/facts-use';
import { photos } from '../../lib/photos';
import { asked, owner, rulesFrom, sample, type SiteFacts } from '../../lib/rules';
import { examples, files, fill, guide, original, root, run, typeErrors, type AnswerFile } from './guide-examples';

/* The guide is followed here as a person would follow it: its examples in lib/rules.ts and lib/facts.ts, and two whole sets of answers. */

/** Both files with every example that isn't an "or" in them, a flavour's one in all six */
const filled = examples
  .filter((example) => !example.or)
  .reduce((texts, example) => ({ ...texts, [example.file]: fill(texts[example.file], example, flavourIds) }), original);
const answersIn = (texts: Record<AnswerFile, string>) => Object.assign({}, ...files.map((file) => run(texts[file]))) as AllFacts;
/** The photos that are really there decide one answer */
const withPhotos = (all: AllFacts): AllFacts => ({ ...all, photos: known(photos.length > 0 ? 'received' : 'none') });
const ordinary = withPhotos(answersIn(filled));
const notDone = (all: AllFacts) => checkFacts(all).filter((state) => !state.done || state.warnings.length > 0);
const euros = (text: string) => text.replace(/ /g, ' ');

test.describe('the guide’s examples', () => {
  test('every question has one for each of its fields, and every block is one', () => {
    for (const [i, { fields }] of questions.entries()) {
      const own = examples.filter((example) => example.question === i + 1);
      expect([...new Set(own.map(({ field }) => field))].sort(), `${i + 1}`).toEqual([...fields].sort());
      for (const example of own) expect(files, `${i + 1}`).toContain(example.file);
    }
    expect(guide.match(/^```ts$/gm)).toHaveLength(examples.length);
  });

  for (const [i, example] of examples.entries())
    test(`${i + 1}: question ${example.question}, ${example.field}`, () => {
      const text = fill(original[example.file], example);
      expect(typeErrors(example.file, text)).toEqual([]);
      // in an otherwise ordinary set of answers it is a good answer to its question
      const all = { ...answersIn({ ...filled, [example.file]: fill(filled[example.file], example, flavourIds) }) };
      const own = factProblems(all).filter(({ question, text }) => question === example.question && !text.includes('pnpm photos'));
      expect(own).toEqual([]);
      expect(factWarnings(all)).toEqual([]);
    });

  test('all of them at once: the types and lint are fine, and nothing is missing or wrong', async () => {
    const eslint = new ESLint({ cwd: root });
    for (const file of files) {
      expect(typeErrors(file, filled[file]), file).toEqual([]);
      const [{ messages }] = await eslint.lintText(filled[file], { filePath: `${root}/${file}` });
      // a helper the working file shares between answers can go unused once every example replaces them
      const real = messages.filter(({ ruleId }) => ruleId !== '@typescript-eslint/no-unused-vars');
      expect(real.map(({ message }) => message), file).toEqual([]);
    }
  });
});

const t = (bg: string, en: string) => ({ bg, en });
const cents = { cakepop: owner(250), disc: owner(310), cakesicle: owner(380) };
const all = ['cakepop', 'disc', 'cakesicle'] as const;
const each = <T>(value: T) => Object.fromEntries(flavourIds.map((id) => [id, value])) as Record<(typeof flavourIds)[number], T>;

/** Not VAT-registered, no Oreo cakesicle, at most 20, the box €1, 10% off from 18, three days ahead, closed on Mondays, pickup by
    appointment, two delivery zones, traces of nuts */
const awkward: AllFacts = withPhotos({
  ...ordinary,
  prices: { ...each(cents), cocoa: { cakepop: owner(290), disc: owner(350), cakesicle: owner(420) } },
  pairs: known({ ...each(all), oreo: ['cakepop', 'disc'] }),
  boxes: known({ smallest: 6, largest: 20 }),
  charges: known({ box: 100, discounts: [{ from: 18, percent: 10 }] }),
  vat: known('not registered'),
  company: known({ name: t('„Сладка роза“ ЕООД', 'Sladka Roza EOOD'), eik: '123456786', address: t('София, ул. „Роза“ 1', '1 Roza Street, Sofia'), vatNumber: 'none' }),
  leadDays: known(3),
  closedWeekdays: known(['mon']),
  allergens: each(known({ contains: ['gluten:wheat', 'eggs', 'milk', 'soybeans'] as const, traces: ['nuts'] as const, extraIn: {} })),
  pickup: known({ city: t('София', 'Sofia'), hours: 'by appointment' }),
  delivery: known({
    how: t('С наша кола.', 'By our own car.'),
    zones: [
      { id: 'centre', name: t('център', 'the centre'), cents: 500 },
      { id: 'rest', name: t('останалите квартали', 'the other districts'), cents: 800, freeFromCents: 6000 },
    ],
  }),
});

test.describe('an ordinary set of answers', () => {
  test('27 of 27 (25 is retired), nothing wrong, and a read-back of everything', () => {
    expect(notDone(ordinary)).toEqual([]);
    expect(allergensComplete(ordinary)).toBe(true);
    for (const locale of ['bg', 'en'] as const) {
      const { answers, open } = readBack(ordinary, locale);
      expect(open).toEqual([]);
      const asked = questions.flatMap(({ retired }, i) => (retired ? [] : [i + 1]));
      expect(answers.flatMap(({ title }) => title.match(/^[\d, ]+/)![0].split(', ').map(Number))).toEqual(asked);
      expect(readBackText(ordinary, locale)).not.toMatch(/undefined|NaN|null|\[object/);
    }
  });

  test('sums: 12 Cocoa cake pops', () => {
    const box = fillRest(emptyBox(12), 'cocoa', 'cakepop');
    expect(boxPriceParts(box, rulesFrom(ordinary))).toEqual({ pops: 3000, box: 0, discount: 0, total: 3000 });
  });
});

test.describe('an awkward set of answers', () => {
  test('27 of 27 and nothing wrong, with no word on the site to change', () => {
    expect(notDone(awkward)).toEqual([]);
  });

  test('sums: 18 Cocoa cake pops, the box, the discount; nothing for a box of 16', () => {
    const rules = rulesFrom(awkward);
    expect(sizesSold(rules)).toEqual([6, 8, 10, 12, 14, 16, 18, 20]);
    // 18 × 2.90 = 52.20, + 1.00, − 5.22
    expect(boxPriceParts(fillRest(emptyBox(18), 'cocoa', 'cakepop', rules), rules)).toEqual({ pops: 5220, box: 100, discount: 522, total: 4798 });
    expect(boxPriceParts(fillRest(emptyBox(16), 'cocoa', 'cakepop', rules), rules)).toEqual({ pops: 4640, box: 100, discount: 0, total: 4740 });
    const bg = getDictionary('bg');
    const box = fillRest(emptyBox(18), 'cocoa', 'cakepop', rules);
    expect(boxOrder(box, bg, 'bg', rules)!.charges.map(({ label, price }) => euros(`${label} ${price}`))).toEqual(['Попсовете 52,20 €', 'Кутията 1,00 €', 'Отстъпка −5,22 €']);
    expect(euros(boxSummary(box, bg, 'bg', rules)!)).toContain('Попсовете: 52,20 €\nКутията: 1,00 €\nОтстъпка: −5,22 €\nЦена: 47,98 €\n');
  });

  test('the read-back says it as the owners would', () => {
    const bg = readBackText(awkward, 'bg');
    for (const line of [
      'Кейк поп: Какао 2,90 €, Ванилия 2,50 €, Брауни 2,50 €, Червено кадифе 2,50 €, Фънфети 2,50 €, Орео 2,50 €.',
      'НЕ правите: Орео – ескимо.',
      'Кутии с четен брой, от 6 до 20.',
      'Кутията се плаща отделно: 1,00 €.',
      'Отстъпка 10% от 18 броя нагоре, само от цената на попсовете.',
      'Пример: кутия с 18 кейк попс с вкус Какао = 52,20 € + 1,00 € за кутията − 5,22 € отстъпка = 47,98 €.',
      'НЕ сте регистрирани по ДДС. Цените са крайни и никъде не пише ДДС.',
      'Какао\n  Съставки: захар, пшенично брашно, бял шоколад (с лецитин от соя), масло, яйца, какао\n  Алергени: глутен (пшеница), яйца, мляко, соя. Може да има следи от: ядки.\n  Еднакво за всички форми.',
      'Поръчва се поне 3 дни предварително.',
      'Почивни дни: понеделник.',
      'Часът се уговаря за всяка поръчка.',
      'център: 5,00 €.\nостаналите квартали: 8,00 €, безплатно от 60,00 € нагоре.',
      'Пример за поръчка: кутия с 18 кейк попс с вкус Какао 47,98 € + доставка (център) 5,00 € = 52,98 €.',
      'Аванс 50%: за кутия от 47,98 € това са 23,99 €.',
    ])
      expect(bg).toContain(line);
    const en = readBackText(awkward, 'en');
    for (const line of [
      'Example: a box of 18 cake pops (Cocoa) = €52.20 + €1.00 for the box − €5.22 discount = €47.98.',
      'You DON’T make: Oreo – cakesicle.',
      'Example order: a box of 18 cake pops (Cocoa) €47.98 + delivery (the centre) €5.00 = €52.98.',
    ])
      expect(en).toContain(line);
  });

  test('the read-back shows what changes on the site, old and new', () => {
    const before: AllFacts = {
      ...awkward,
      boxes: unconfirmed({ smallest: 6, largest: 24 }),
      leadDays: unconfirmed(5),
      contacts: unconfirmed({ phone: '+359878123456', email: 'a@b.bg', instagram: 'a', tiktok: 'b' }),
      prices: { ...each(cents), cocoa: { cakepop: asked(290), disc: sample(350), cakesicle: sample(420) } },
    };
    const after: AllFacts = {
      ...before,
      boxes: known({ smallest: 8, largest: 20 }),
      leadDays: known(1),
      pairs: known(each(all)),
      contacts: known({ phone: '+359878123465', email: 'b@b.bg', instagram: 'c', tiktok: 'd' }),
      prices: { ...before.prices, cocoa: { cakepop: owner(2900), disc: owner(350), cakesicle: sample(420) }, oreo: { ...before.prices.oreo, cakesicle: owner(9900) } },
    };
    expect(siteChanges(after, before, 'bg').map(euros)).toEqual([
      'Кейк поп, Какао: 2,90 € → 29,00 €',
      'Близалка, Какао: 3,50 € (примерна) → 3,50 €',
      'Ескимо, Орео: не се прави → 99,00 €',
      'Най-малка кутия: 6 → 8',
      'Най-голяма кутия: 24 → 20',
      'Поръчва се предварително: 5 дни → 1 ден',
      'Телефон: +359 878 123 456 → +359 878 123 465',
      'Имейл: a@b.bg → b@b.bg',
      'Instagram: @a → @c',
      'TikTok: @b → @d',
    ]);
    expect(siteChanges(after, before, 'en')).toContain('Cake pop, Cocoa: €2.90 → €29.00');
    expect(euros(readBackText(after, 'bg', before))).toContain('ТОВА СЕ ПРОМЕНЯ (сега на сайта → ново):\nКейк поп, Какао: 2,90 € → 29,00 €\n');
    // nothing to show, or nothing to compare with
    expect(readBackText(before, 'bg', before)).not.toContain('→');
    expect(readBackText(after, 'bg')).not.toContain('→');
    // a yes is to the answers, whatever the site shows
    expect(readBackText(after, 'bg', before)).toContain(`Версия ${versionOf(after)}`);
    // main's lib/rules.ts from before a fact was added (the weights, 2026-12-13): the rest is compared, the new fact isn't listed
    const { shapeWeights, ...older } = before;
    void shapeWeights;
    expect(siteChanges(after, older as typeof before, 'bg')).toEqual(siteChanges(after, before, 'bg'));
    expect(siteChanges({ ...after, shapeWeights: known({ cakepop: 75, disc: 40, cakesicle: 130 }) }, before, 'en')).toContain(
      'Cake pop, weight: about 70 g → about 75 g',
    );

    // questions 12 to 14 change what "Your box" lets a visitor pick: the days that can't be picked (with collecting the only way,
    // only the days with pickup hours)
    const answered: AllFacts = {
      ...before,
      closedWeekdays: known(['mon', 'sun'] as const),
      closedDates: known([{ from: '2027-01-01', to: '2027-01-03' }]),
      pickup: known({ city: { bg: 'Град', en: 'Town' }, hours: { tue: [{ from: '10:00', to: '18:00' }], sat: [{ from: '10:00', to: '14:00' }] } }),
      delivery: known('none' as const),
    };
    expect(siteChanges(answered, before, 'en')).toEqual([
      '"Your box", days that can’t be picked: Monday, 2027-01-01 – 2027-01-03 → Monday, Sunday, 2027-01-01 – 2027-01-03',
      '"Your box", only pickup days: no → Tuesday, Saturday',
    ]);
    expect(siteChanges(answered, before, 'bg')).toContain('„Твоята кутия“, само дни за вземане: не → вторник, събота');
    // main's facts not read: nothing said about "Your box"
    const { closedWeekdays, closedDates, pickup, delivery, ...rulesOnly } = before;
    void [closedWeekdays, closedDates, pickup, delivery];
    expect(siteChanges(answered, rulesOnly as typeof before, 'en')).toEqual([]);
  });

  test('every fact visitors see, changed alone, is in that list', () => {
    const { prices, contacts } = awkward;
    const none = <T>(list: readonly T[], one: T) => list.filter((each) => each !== one);
    const pairs = inForce(awkward.pairs);
    const start = { ...awkward, charges: known({ box: 100, discounts: [{ from: 12, percent: 5 }, { from: 18, cents: 300 }] }), channels: known(['viber', 'whatsapp'] as const) };
    const changes: Record<keyof SiteFacts, Partial<SiteFacts>[]> = {
      prices: flavourIds.flatMap((id) =>
        pairs[id].flatMap((shape) => [owner(999), sample(prices[id][shape].cents)].map((price) => ({ prices: { ...prices, [id]: { ...prices[id], [shape]: price } } }))),
      ),
      pairs: [
        ...flavourIds.flatMap((id) => pairs[id].map((shape) => ({ pairs: known({ ...pairs, [id]: none(pairs[id], shape) }) }))),
        { pairs: known({ ...pairs, oreo: all }) },
      ],
      shapeWeights: [{ shapeWeights: known({ cakepop: 75, disc: 40, cakesicle: 130 }) }, { shapeWeights: known({ cakepop: 70, disc: 40, cakesicle: 140 }) }],
      boxes: [{ boxes: known({ smallest: 8, largest: 20 }) }, { boxes: known({ smallest: 6, largest: 22 }) }],
      charges: [
        { box: 0 },
        { box: 120 },
        { box: { 6: 100, 8: 100, 10: 100, 12: 100, 14: 100, 16: 100, 18: 100, 20: 150 } },
        { discounts: [] },
        { discounts: [{ from: 12, percent: 5 }] },
        { discounts: [{ from: 14, percent: 5 }, { from: 18, cents: 300 }] },
        { discounts: [{ from: 12, percent: 6 }, { from: 18, cents: 300 }] },
        { discounts: [{ from: 12, percent: 5 }, { from: 18, cents: 400 }] },
      ].map((change) => ({ charges: known({ ...inForce(start.charges), ...change }) })),
      vat: [{ vat: known('included') }],
      leadDays: [{ leadDays: known(4) }],
      contacts: Object.entries({ phone: '+359878999999', email: 'other@example.com', instagram: 'other', tiktok: 'other' }).map(([key, value]) => ({
        contacts: known({ ...inForce(contacts), [key]: value }),
      })),
      channels: [{ channels: known(['viber']) }, { channels: known(['whatsapp']) }, { channels: known(['whatsapp', 'viber']) }],
    };
    for (const locale of ['bg', 'en'] as const) {
      expect(siteChanges(start, start, locale)).toEqual([]);
      for (const change of Object.values(changes).flat()) expect(siteChanges({ ...start, ...change }, start, locale), JSON.stringify(change)).toHaveLength(1);
    }
    expect(euros(siteChanges({ ...start, ...changes.charges[6] }, start, 'bg')[0])).toBe('Отстъпки: 5% от 12 броя, 3,00 € от 18 броя → 6% от 12 броя, 3,00 € от 18 броя');
    expect(euros(siteChanges({ ...start, ...changes.channels[2] }, start, 'bg')[0])).toBe('Приложения, първото е най-отпред: Viber, WhatsApp → WhatsApp, Viber');
  });

  test('the read-back: a deposit bigger than the cheapest box, and words that go on from a colon', () => {
    const said = (cents: number) => euros(readBackText({ ...awkward, payment: known({ methods: ['cash'], deposit: { cents }, how: t('При вземане.', 'On collection.') }) }, 'bg'));
    // 6 × 2.50 and the box
    expect(said(1601)).toContain('Внимание: това е повече от най-евтината кутия (16,00 €).');
    expect(said(1600)).not.toContain('Внимание');
    const confirmed = (confirmedWhen: string) => readBackText({ ...awkward, replies: known({ who: t('М', 'M'), howFast: t('до час', 'in an hour'), confirmedWhen: t(confirmedWhen, 'When we reply.') }) }, 'bg');
    expect(confirmed('Когато ти отговорим.')).toContain('Поръчката е потвърдена: когато ти отговорим.');
    expect(confirmed('Мария ти пише.')).toContain('Поръчката е потвърдена: Мария ти пише.');
  });

  test('the read-back: a sum for each discount, numbers as Bulgarians write them, every flavour’s allergens', () => {
    const bg = readBackText(
      {
        ...awkward,
        charges: known({ box: 100, discounts: [{ from: 13, percent: 2.5 }, { from: 18, cents: 600 }] }),
        payment: known({ methods: ['cash'], deposit: { percent: 12.5 }, how: t('При вземане.', 'On collection.') }),
        contacts: known({ phone: '+359878123456', email: 'a@b.bg', instagram: 'a', tiktok: 'a' }),
        ingredients: { ...each(unknown), oreo: ordinary.ingredients.oreo },
        allergens: {
          ...each(unknown),
          oreo: known({ contains: ['milk'], traces: [], extraIn: { disc: { contains: [], traces: [] }, cakesicle: { contains: ['soybeans'], traces: [] } } }),
          funfetti: known({ contains: [], traces: [], extraIn: { disc: { contains: [], traces: [] } } }),
        },
      },
      'bg',
    );
    for (const line of [
      'Отстъпка 2,5% от 13 броя нагоре, само от цената на попсовете.',
      'Пример: кутия с 14 кейк попс с вкус Какао = 40,60 € + 1,00 € за кутията − 1,02 € отстъпка = 40,58 €.',
      'Пример: кутия с 18 кейк попс с вкус Какао = 52,20 € + 1,00 € за кутията − 6,00 € отстъпка = 47,20 €.',
      'Аванс 12,5%: за кутия от 40,58 € това са 5,07 €.',
      'Телефон: +359 878 123 456',
      'Какао\n  Съставки: още чакаме\n  Алергени: още чакаме\nВанилия',
      '  Алергени: няма. Следи: няма.\n  Еднакво за всички форми.',
      '  Алергени: мляко. Следи: няма.\n  Освен това, ескимо: соя.\n',
    ])
      expect(bg).toContain(line);
  });
});
