import { expect, test } from '@playwright/test';
import { bg as bgDictionary } from '../../dictionaries/bg';
import { en as enDictionary } from '../../dictionaries/en';
import { flavourIds, getDictionary, type Dictionary, type FlavourId } from '../../dictionaries';
import {
  addPop,
  changeSize,
  emptyBox,
  fillRest,
  mixRest,
  popCounts,
  sizeUpAndAdd,
  takeOutPop,
  type Box,
  type BoxSize,
  type Pop,
} from './frozen';
import {
  addLabel,
  boxFullMessage,
  boxFullNote,
  boxLabel,
  boxOrder,
  boxSummary,
  channelsPrivacyParagraph,
  clearNote,
  didntOpenNote,
  fillLastLabel,
  fillRestMessage,
  flavourButtonName,
  mixRestMessage,
  offMenuLine,
  popMessage,
  popPriceText,
  popWeightText,
  priceFlash,
  priceNoteText,
  sampleMark,
  shapeCountParts,
  shapesGroupLabel,
  shapeWord,
  sizeDownMessage,
  sizeDownNote,
  sizeName,
  sizeUpButton,
  sizeUpMessage,
  stepBarDetail,
  stepBarName,
  tallyParts,
  stepHeading,
  tally,
  takeOutLabel,
  toGoLabel,
  undoMessage,
  viber,
  whatsapp,
  frozen,
} from './frozen';
import { boxLimitsText, mixText, owner, type Rules } from '../../lib/rules';

/*
 * Every string of Create your box, en and bg (#27's table, #24's box summary, #29's lines, the build spec's own table and rulings,
 * the box-size rework, and the pop shapes' copy, #56 and docs/decisions/shape-copy.md). Each expected string is typed out, with the
 * prices worked out by hand from the frozen rules: the cake pop €2.90 for Cocoa and Brownie, €2.50 the rest; the stand-ins
 * disc €0.60 more (€3.50, €3.10) and cakesicle €1.20 more (€4.10, €3.70). Notes: en uses the site's typographic apostrophe (’), as dictionaries/en.ts does; bg money has a no-break space
 * before € (written \u00a0 here); flavour names keep the dictionary's no-break spaces except in the summary.
 */
const en = getDictionary('en');
const bg = getDictionary('bg');
const C: FlavourId = 'cocoa';
const V: FlavourId = 'vanilla';
const B: FlavourId = 'brownie';
const F: FlavourId = 'funfetti';
const O: FlavourId = 'oreo';
const cakePop = (flavour: FlavourId): Pop => ({ flavour, shape: 'cakepop' });
const disc = (flavour: FlavourId): Pop => ({ flavour, shape: 'disc' });
const cakesicle = (flavour: FlavourId): Pop => ({ flavour, shape: 'cakesicle' });
/** A flavour on its own is a cake pop */
type PopLike = FlavourId | Pop;
const asPop = (pop: PopLike): Pop => (typeof pop === 'string' ? cakePop(pop) : pop);
const times = (pop: PopLike, n: number): PopLike[] => Array<PopLike>(n).fill(pop);
function boxOf(size: BoxSize, ...pops: PopLike[]): Box {
  return pops.map(asPop).reduce((box, pop) => addPop(box, pop.flavour, pop.shape).box, emptyBox(size));
}
const viberOnly = [viber];
const whatsappOnly = [whatsapp];
const noVat = { ...frozen, vatIncluded: false };

test.describe('the order on "Your box"', () => {
  test('a row per flavour in guide order, its pop shapes and its own sum; the total is the summary\'s', () => {
    // 2 Oreo cakesicles €7.40, 1 Cocoa disc €3.50, 2 Cocoa cake pops €5.80, 1 Cocoa cakesicle €4.10, 2 Oreo discs
    // €6.20 = €27.00
    const mixed = boxOf(8, cakesicle(O), cakesicle(O), C, disc(C), C, cakesicle(C), disc(O), disc(O));
    expect(boxOrder(mixed, en, 'en')).toEqual({
      size: 'Box of 8',
      lines: [
        { flavour: 'cocoa', name: 'Cocoa', shapes: ['2 cake pops', '1 disc', '1 cakesicle'], price: '€13.40' },
        { flavour: 'oreo', name: 'Oreo', shapes: ['2 discs', '2 cakesicles'], price: '€13.60' },
      ],
      charges: [],
      total: '€27.00',
      sample: true,
    });
    const order = boxOrder(mixed, bg, 'bg', noVat)!;
    expect(order.lines.map((line) => [line.name, line.price])).toEqual([
      ['Какао', '13,40\u00a0€'],
      ['Орео', '13,60\u00a0€'],
    ]);
    expect(order.total).toBe('27,00\u00a0€');
  });

  test('every price the owner\'s: not a sample; only a full box has an order', () => {
    expect(boxOrder(boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4)), en, 'en')?.sample).toBe(false);
    expect(boxOrder(boxOf(12, C, O), en, 'en')).toBeNull();
  });
});

test.describe('box summary', () => {
  const box = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));

  test('en: "Box of 12", then one line per flavour in guide order, its pop shapes after it; VAT included', () => {
    expect(boxSummary(box, en, 'en')).toBe(
      'Hello Pops and Love! I’d like this box:\n' +
        '\n' +
        'Box of 12\n' +
        'Cocoa: 4 cake pops\n' +
        'Funfetti: 4 cake pops\n' +
        'Oreo: 4 cake pops\n' +
        'Price: €31.60, VAT included\n' +
        '\n' +
        'Date: ',
    );
  });

  test('bg: the same, the pop shapes in lower case', () => {
    expect(boxSummary(box, bg, 'bg')).toBe(
      'Здравейте! Искам тази кутия от Pops and Love:\n' +
        '\n' +
        'Кутия с 12 броя\n' +
        'Какао: 4 кейк попс\n' +
        'Фънфети: 4 кейк попс\n' +
        'Орео: 4 кейк попс\n' +
        'Цена: 31,60\u00a0€, с включен ДДС\n' +
        '\n' +
        'Дата: ',
    );
  });

  test('no-break spaces in flavour names become plain spaces; flavours with none are skipped', () => {
    const mixed = boxOf(6, 'redvelvet', 'redvelvet', B, B, B, B);
    expect(boxSummary(mixed, en, 'en')?.split('\n').slice(3, 5)).toEqual(['Brownie: 4 cake pops', 'Red velvet: 2 cake pops']);
    expect(boxSummary(mixed, bg, 'bg')?.split('\n').slice(3, 5)).toEqual(['Брауни: 4 кейк попс', 'Червено кадифе: 2 кейк попс']);
    expect(boxSummary(mixed, en, 'en')).not.toContain('\u00a0');
  });

  test('mixed pop shapes: cake pop, disc, cakesicle after each flavour; the price is the plain sum; the line about sample prices follows it', () => {
    // 2 Oreo cakesicles €7.40, 1 Cocoa disc €3.50, 2 Cocoa cake pops €5.80, 1 Cocoa cakesicle €4.10, 2 Oreo discs
    // €6.20 = €27.00
    const mixed = boxOf(8, cakesicle(O), cakesicle(O), C, disc(C), C, cakesicle(C), disc(O), disc(O));
    expect(boxSummary(mixed, en, 'en')?.split('\n').slice(2, 7)).toEqual([
      'Box of 8',
      'Cocoa: 2 cake pops, 1 disc, 1 cakesicle',
      'Oreo: 2 discs, 2 cakesicles',
      'Price: €27.00, VAT included',
      'Some of these prices are samples for now: we’ll confirm the price.',
    ]);
    expect(boxSummary(mixed, bg, 'bg')?.split('\n').slice(2, 7)).toEqual([
      'Кутия с 8 броя',
      'Какао: 2 кейк попс, 1 близалка, 1 ескимо',
      'Орео: 2 близалки, 2 ескимота',
      'Цена: 27,00\u00a0€, с включен ДДС',
      'Някои от цените засега са примерни – ще потвърдим цената.',
    ]);
  });

  test('every price the owner’s: no sample line', () => {
    expect(boxSummary(box, en, 'en')).not.toContain(en.box.summary.sampleNote);
    expect(boxSummary(box, bg, 'bg')).not.toContain(bg.box.summary.sampleNote);
  });

  test('only a full box has a summary', () => {
    expect(boxSummary(boxOf(12, C, O), en, 'en')).toBeNull();
    expect(boxSummary(emptyBox(6), bg, 'bg')).toBeNull();
  });

  test('without VAT the price line ends at the price', () => {
    expect(boxSummary(box, en, 'en', noVat)?.split('\n')[6]).toBe('Price: €31.60');
    expect(boxSummary(box, bg, 'bg', noVat)?.split('\n')[6]).toBe('Цена: 31,60\u00a0€');
  });

  test('Bulgarian terms match dictionaries/bg.ts', () => {
    expect(bgDictionary.meta.title).toMatch(/кейк попс/i);
    expect(bgDictionary.flavours.intro).toContain('броя');
    expect(boxSummary(box, bg, 'bg')).toContain('кейк попс');
    expect(bgDictionary.flavours.items.cocoa.name).toBe('Какао');
  });
});

test.describe('the box picture’s label', () => {
  const box = boxOf(12, C, C, C, O, O);
  test('en', () => {
    expect(boxLabel(box, en)).toBe('Box of 12. Cocoa: 3 cake pops; Oreo: 2 cake pops; 7 empty');
  });
  test('bg', () => {
    expect(boxLabel(box, bg)).toBe('Кутия с 12 броя. Какао: 3 кейк попс; Орео: 2 кейк попс; 7 празни');
  });
  test('each pop named by its shape (the picture shows one look, the label says what is in it)', () => {
    const mixed = boxOf(12, C, C, C, cakesicle(C), disc(O), disc(O));
    expect(boxLabel(mixed, en)).toBe('Box of 12. Cocoa: 3 cake pops, 1 cakesicle; Oreo: 2 discs; 6 empty');
    expect(boxLabel(mixed, bg)).toBe('Кутия с 12 броя. Какао: 3 кейк попс, 1 ескимо; Орео: 2 близалки; 6 празни');
  });
  test('a full box has no "empty" part; flavours in guide order, then cake pop, disc, cakesicle', () => {
    const full = boxOf(6, O, O, cakesicle(C), C, disc(C), C);
    expect(boxLabel(full, en)).toBe('Box of 6. Cocoa: 2 cake pops, 1 disc, 1 cakesicle; Oreo: 2 cake pops');
    expect(boxLabel(full, bg)).toBe('Кутия с 6 броя. Какао: 2 кейк попс, 1 близалка, 1 ескимо; Орео: 2 кейк попс');
  });
  test('an empty box', () => {
    expect(boxLabel(emptyBox(6), en)).toBe('Box of 6. 6 empty');
    expect(boxLabel(emptyBox(6), bg)).toBe('Кутия с 6 броя. 6 празни');
  });
  test('one empty slot', () => {
    expect(boxLabel(boxOf(6, C, C, C, C, C), en)).toBe('Box of 6. Cocoa: 5 cake pops; 1 empty');
    expect(boxLabel(boxOf(6, C, C, C, C, C), bg)).toBe('Кутия с 6 броя. Какао: 5 кейк попс; 1 празно');
  });
});

test.describe('visible tally', () => {
  test('filling: "8 of 12 · €21.20 so far"', () => {
    const box = boxOf(12, ...times(C, 3), ...times(O, 5));
    expect(tally(box, en, 'en')).toBe('8 of 12 · €21.20 so far');
    expect(tally(box, bg, 'bg')).toBe('8 от 12 · 21,20\u00a0€ досега');
  });
  test('full: "12 of 12 · €31.60 box price"', () => {
    const box = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(tally(box, en, 'en')).toBe('12 of 12 · €31.60 box price');
    expect(tally(box, bg, 'bg')).toBe('12 от 12 · 31,60\u00a0€ цена на кутията');
  });
  test('empty: the cake pop range, cheapest flavour to dearest, never "from"; the slider above names the size', () => {
    expect(tally(emptyBox(6), en, 'en')).toBe('€15.00–17.40 with cake pops');
    expect(tally(emptyBox(6), bg, 'bg')).toBe('15,00–17,40\u00a0€ с кейк попс');
    expect(tally(emptyBox(12), bg, 'bg')).toBe('30,00–34,80\u00a0€ с кейк попс');
    expect(tally(emptyBox(24), en, 'en')).toBe('€60.00–69.60 with cake pops');
    expect(tally(emptyBox(6), en, 'en')).not.toContain('from');
  });
  test('in parts, the money cut out for the display face, and whether it includes a stand-in price', () => {
    // the cake pop range is the owner's, though the disc and the cakesicle are samples: no sample
    expect(tallyParts(emptyBox(12), en, 'en')).toEqual({ before: '', price: '€30.00–34.80', after: ' with cake pops', sample: false });
    expect(tallyParts(emptyBox(12), bg, 'bg')).toEqual({ before: '', price: '30,00–34,80\u00a0€', after: ' с кейк попс', sample: false });
    const eight = tallyParts(boxOf(12, ...times(C, 3), ...times(O, 5)), bg, 'bg');
    expect([eight.price, eight.before + eight.price + eight.after]).toEqual(['21,20\u00a0€', tally(boxOf(12, ...times(C, 3), ...times(O, 5)), bg, 'bg')]);
    expect(eight.sample).toBe(false);
    expect(tallyParts(boxOf(6, ...times(O, 6)), en, 'en')).toEqual({ before: '6 of 6 · ', price: '€15.00', after: ' box price', sample: false });
    // one cakesicle, or one disc, among cake pops: the sum includes a stand-in
    expect(tallyParts(boxOf(6, ...times(O, 5), cakesicle(O)), en, 'en')).toEqual({
      before: '6 of 6 · ',
      price: '€16.20',
      after: ' box price',
      sample: true,
    });
    expect(tallyParts(boxOf(6, ...times(O, 5), disc(O)), en, 'en')).toEqual({
      before: '6 of 6 · ',
      price: '€15.60',
      after: ' box price',
      sample: true,
    });
  });
  test('the sample markers', () => {
    expect([sampleMark('price', en), sampleMark('total', en)]).toEqual(['sample price', 'includes sample prices']);
    expect([sampleMark('price', bg), sampleMark('total', bg)]).toEqual(['примерна цена', 'с примерни цени']);
  });
});

test.describe('step bar detail', () => {
  test('the count, the box price; none for "Your box" before the box is full', () => {
    const part = boxOf(12, ...times(C, 7));
    const full = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(stepBarDetail('fill', emptyBox(6), 'en')).toBe('0/6');
    expect(stepBarDetail('fill', part, 'en')).toBe('7/12');
    expect(stepBarDetail('done', part, 'en')).toBeNull();
    expect(stepBarDetail('done', full, 'en')).toBe('€31.60');
    expect(stepBarDetail('done', full, 'bg')).toBe('31,60\u00a0€');
  });
});

test.describe('live region: adding and taking out', () => {
  test('add or take out: the flavour, then how many of that pop shape are in the box', () => {
    const box = boxOf(12, ...times(O, 5), C, C, C);
    expect(popMessage(box, cakePop(C), en, 'en')).toBe('Cocoa: 3 cake pops in the box. 8 of 12, €21.20 so far.');
    expect(popMessage(box, cakePop(C), bg, 'bg')).toBe('Какао: 3 кейк попс в кутията. 8 от 12 – 21,20\u00a0€ досега.');
  });

  test('the shape word agrees with the count: 1 takes `one`, any other count `many` (21 too, and 0)', () => {
    const one = boxOf(12, C, cakesicle(C));
    const two = boxOf(12, C, cakesicle(C), cakesicle(C));
    expect(popMessage(one, cakesicle(C), bg, 'bg')).toBe('Какао: 1 ескимо в кутията. 2 от 12 – 7,00\u00a0€ (с примерни цени) досега.');
    expect(popMessage(two, cakesicle(C), bg, 'bg')).toBe('Какао: 2 ескимота в кутията. 3 от 12 – 11,10\u00a0€ (с примерни цени) досега.');
    expect(popMessage(one, cakesicle(C), en, 'en')).toBe('Cocoa: 1 cakesicle in the box. 2 of 12, €7.00 (includes sample prices) so far.');
    expect(popMessage(two, cakesicle(C), en, 'en')).toBe('Cocoa: 2 cakesicles in the box. 3 of 12, €11.10 (includes sample prices) so far.');
    expect([
      shapeWord('cakesicle', 1, bg),
      shapeWord('cakesicle', 2, bg),
      shapeWord('disc', 1, bg),
      shapeWord('disc', 21, bg),
      shapeWord('cakepop', 2, bg),
      shapeWord('cakepop', 1, en),
      shapeWord('disc', 0, en),
    ]).toEqual(['ескимо', 'ескимота', 'близалка', 'близалки', 'кейк попс', 'cake pop', 'discs']);
  });

  test('every Bulgarian count, each shape a noun of its own gender (кейк поп m, близалка f, ескимо n), and the English', () => {
    const line = (shape: 'cakepop' | 'disc' | 'cakesicle', n: number, t: typeof en) =>
      shapeCountParts({ cakepop: 0, disc: 0, cakesicle: 0, [shape]: n }, t)[0];
    const counts = [1, 2, 5, 21];
    expect(counts.map((n) => line('cakepop', n, bg))).toEqual(['1 кейк поп', '2 кейк попс', '5 кейк попс', '21 кейк попс']);
    expect(counts.map((n) => line('disc', n, bg))).toEqual(['1 близалка', '2 близалки', '5 близалки', '21 близалки']);
    expect(counts.map((n) => line('cakesicle', n, bg))).toEqual(['1 ескимо', '2 ескимота', '5 ескимота', '21 ескимота']);
    expect(counts.map((n) => line('cakepop', n, en))).toEqual(['1 cake pop', '2 cake pops', '5 cake pops', '21 cake pops']);
    expect(counts.map((n) => line('disc', n, en))).toEqual(['1 disc', '2 discs', '5 discs', '21 discs']);
    expect(counts.map((n) => line('cakesicle', n, en))).toEqual(['1 cakesicle', '2 cakesicles', '5 cakesicles', '21 cakesicles']);
  });

  test('the count is of that flavour in that pop shape only', () => {
    const box = boxOf(12, C, C, cakesicle(C));
    expect(popMessage(box, disc(C), bg, 'bg')).toBe('Какао: няма близалки в кутията. 3 от 12 – 9,90\u00a0€ (с примерни цени) досега.');
    expect(popMessage(box, disc(C), en, 'en')).toBe('Cocoa: no discs in the box. 3 of 12, €9.90 (includes sample prices) so far.');
    expect(popMessage(box, cakesicle(C), bg, 'bg')).toBe('Какао: 1 ескимо в кутията. 3 от 12 – 9,90\u00a0€ (с примерни цени) досега.');
  });

  test('last of a pop shape out', () => {
    const box = takeOutPop(boxOf(12, C, B, B, ...times(O, 5)), C, 'cakepop');
    expect(popMessage(box, cakePop(C), en, 'en')).toBe('Cocoa: no cake pops in the box. 7 of 12, €18.30 so far.');
    expect(popMessage(box, cakePop(C), bg, 'bg')).toBe('Какао: няма кейк попс в кутията. 7 от 12 – 18,30\u00a0€ досега.');
    expect(popMessage(box, cakesicle(C), bg, 'bg')).toBe('Какао: няма ескимота в кутията. 7 от 12 – 18,30\u00a0€ досега.');
  });

  test('box just became full', () => {
    const box = boxOf(12, B, ...times(O, 8), C, C, C);
    expect(popMessage(box, cakePop(C), en, 'en')).toBe('Cocoa: 3 cake pops in the box. Your box is full: 12 of 12, box price €31.60.');
    expect(popMessage(box, cakePop(C), bg, 'bg')).toBe(
      'Какао: 3 кейк попс в кутията. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
  });

  test('last pop out', () => {
    const box = takeOutPop(boxOf(12, C), C, 'cakepop');
    expect(popMessage(box, cakePop(C), en, 'en')).toBe('Cocoa: no cake pops in the box. Your box is empty.');
    expect(popMessage(box, cakePop(C), bg, 'bg')).toBe('Какао: няма кейк попс в кутията. Кутията е празна.');
  });
});

test.describe('box-full note', () => {
  test('on a 12: the note is short (its button offers the box of 14); #box-live says the offer in words', () => {
    const box = boxOf(12, ...times(C, 12));
    expect(boxFullNote(box, en)).toBe('Your box is full.');
    expect(boxFullNote(box, bg)).toBe('Кутията е пълна.');
    expect(boxFullMessage(box, en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 14.');
    expect(boxFullMessage(box, bg)).toBe('Кутията е пълна. Извади един, за да освободиш място, или я направи с 14 броя.');
  });
  test('on a 6 it offers a box of 8; on a 22, a box of 24', () => {
    expect(boxFullMessage(boxOf(6, ...times(C, 6)), en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 8.');
    expect(boxFullMessage(boxOf(22, ...times(C, 22)), en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 24.');
  });
  test('on a 24: only "take a pop out"', () => {
    const box = boxOf(24, ...times(C, 24));
    expect(boxFullNote(box, en)).toBe('Your box is full. Take a pop out to make room.');
    expect(boxFullNote(box, bg)).toBe('Кутията е пълна. Извади един, за да освободиш място.');
  });
  test('its button, and what is said after it', () => {
    expect(sizeUpButton(14, en)).toBe('Make it a box of 14');
    expect(sizeUpButton(14, bg)).toBe('Направи я с 14 броя');
    const after = sizeUpAndAdd(boxOf(12, ...times(C, 3), ...times(F, 9)), O, 'cakepop') as Box;
    expect(sizeUpMessage(after, cakePop(O), en, 'en')).toBe('Now a box of 14. Oreo: 1 cake pop in the box. 13 of 14, €33.70 so far.');
    expect(sizeUpMessage(after, cakePop(O), bg, 'bg')).toBe(
      'Вече е кутия с 14 броя. Орео: 1 кейк поп в кутията. 13 от 14 – 33,70\u00a0€ досега.',
    );
  });
});

test.describe('shortcuts', () => {
  const before = boxOf(12, ...times(C, 4), ...times(F, 3));

  test('the chooser’s label names the count and the pop shape it fills with (agreeing with the count)', () => {
    expect(fillLastLabel(before, 'cakepop', en)).toBe('Fill the last 5 with cake pops');
    expect(fillLastLabel(before, 'cakepop', bg)).toBe('Напълни последните 5 с кейк попс');
    expect(fillLastLabel(before, 'disc', bg)).toBe('Напълни последните 5 с близалки');
    expect(fillLastLabel(before, 'cakesicle', bg)).toBe('Напълни последните 5 с ескимота');
    expect(fillLastLabel(boxOf(12, ...times(C, 11)), 'cakesicle', bg)).toBe('Напълни последното място с ескимо');
    expect(fillLastLabel(boxOf(12, ...times(C, 11)), 'cakesicle', en)).toBe('Fill the last one with a cakesicle');
    expect(fillLastLabel(emptyBox(6), 'disc', en)).toBe('Fill the last 6 with discs');
    // the radio's label finishes the legend: "Fill and mix with" … "Cake pop"
    expect([en.box.shortcuts.shape, bg.box.shortcuts.shape]).toEqual(['Fill and mix with', 'Пълни и смесвай с']);
  });

  test('Fill the rest', () => {
    const after = fillRest(before, O, 'cakepop');
    expect(fillRestMessage(before, after, cakePop(O), en, 'en')).toBe(
      'The last 5 are Oreo cake pops. Your box is full: 12 of 12, box price €31.60.',
    );
    expect(fillRestMessage(before, after, cakePop(O), bg, 'bg')).toBe(
      'Последните 5 са кейк попс Орео. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
    // in cakesicles: €3.70 × 5 = €18.50 in place of €12.50, so €37.60, a sample
    expect(fillRestMessage(before, fillRest(before, O, 'cakesicle'), cakesicle(O), bg, 'bg')).toBe(
      'Последните 5 са ескимота Орео. Кутията е пълна: 12 от 12, цена на кутията 37,60\u00a0€ (с примерни цени).',
    );
    // in discs: €3.10 × 5 = €15.50, so €34.60
    expect(fillRestMessage(before, fillRest(before, O, 'disc'), disc(O), en, 'en')).toBe(
      'The last 5 are Oreo discs. Your box is full: 12 of 12, box price €34.60 (includes sample prices).',
    );
  });

  test('Mix the rest evenly', () => {
    const part = boxOf(12, C, C, C, O, O, O, O); // the mix adds Vanilla, brownie, Red velvet, Funfetti, Vanilla: €12.90
    const after = mixRest(part, 'cakepop');
    expect(mixRestMessage(part, after, en, 'en')).toBe(
      'The last 5 are mixed evenly, all cake pops. Your box is full: 12 of 12, box price €31.60.',
    );
    expect(mixRestMessage(part, after, bg, 'bg')).toBe(
      'Последните 5 са смесени поравно, всички кейк попс. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
    // in discs: €15.90 (each €0.60 more) in place of the cake pops' €12.90, so €34.60
    expect(mixRestMessage(part, mixRest(part, 'disc'), en, 'en')).toBe(
      'The last 5 are mixed evenly, all discs. Your box is full: 12 of 12, box price €34.60 (includes sample prices).',
    );
    expect(mixRestMessage(part, mixRest(part, 'cakesicle'), bg, 'bg')).toContain('всички ескимота');
  });

  test('one empty slot left: singular wording, the sentence agreeing with each shape', () => {
    const eleven = boxOf(12, ...times(C, 11));
    expect(fillLastLabel(eleven, 'cakepop', en)).toBe('Fill the last one with a cake pop');
    expect(fillLastLabel(eleven, 'cakepop', bg)).toBe('Напълни последното място с кейк поп');
    const filled = fillRest(eleven, O, 'cakepop');
    expect(fillRestMessage(eleven, filled, cakePop(O), en, 'en')).toBe(
      'The last one is an Oreo cake pop. Your box is full: 12 of 12, box price €34.40.',
    );
    // bg: „Последният“ (m), „Последната“ (f), „Последното“ (n)
    expect(fillRestMessage(eleven, filled, cakePop(O), bg, 'bg')).toBe(
      'Последният е кейк поп Орео. Кутията е пълна: 12 от 12, цена на кутията 34,40\u00a0€.',
    );
    expect(fillRestMessage(eleven, fillRest(eleven, C, 'disc'), disc(C), bg, 'bg')).toBe(
      'Последната е близалка Какао. Кутията е пълна: 12 от 12, цена на кутията 35,40\u00a0€ (с примерни цени).',
    );
    expect(fillRestMessage(eleven, fillRest(eleven, C, 'cakesicle'), cakesicle(C), bg, 'bg')).toBe(
      'Последното е ескимо Какао. Кутията е пълна: 12 от 12, цена на кутията 36,00\u00a0€ (с примерни цени).',
    );
    expect(fillRestMessage(eleven, fillRest(eleven, C, 'disc'), disc(C), en, 'en')).toBe(
      'The last one is a Cocoa disc. Your box is full: 12 of 12, box price €35.40 (includes sample prices).',
    );
    expect(fillRestMessage(eleven, fillRest(eleven, C, 'cakesicle'), cakesicle(C), en, 'en')).toBe(
      'The last one is a Cocoa cakesicle. Your box is full: 12 of 12, box price €36.00 (includes sample prices).',
    );
    // Mix with one slot left gives it the flavour with the fewest (Vanilla), and says which
    expect(mixRestMessage(eleven, mixRest(eleven, 'cakepop'), en, 'en')).toBe(
      'The last one is a Vanilla cake pop. Your box is full: 12 of 12, box price €34.40.',
    );
    expect(mixRestMessage(eleven, mixRest(eleven, 'disc'), bg, 'bg')).toBe(
      'Последната е близалка Ванилия. Кутията е пълна: 12 от 12, цена на кутията 35,00\u00a0€ (с примерни цени).',
    );
  });

  test('Clear, as its undo note; one pop: bg agrees with its shape', () => {
    const full = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(clearNote(full, en)).toBe('Your box is empty: all 12 came out.');
    expect(clearNote(full, bg)).toBe('Кутията е празна – извадихме всичките 12.');
    for (const one of [C, disc(C), cakesicle(C)]) expect(clearNote(boxOf(12, one), en)).toBe('Your box is empty: the only pop came out.');
    expect(clearNote(boxOf(12, C), bg)).toBe('Кутията е празна – извадихме единствения кейк поп.');
    expect(clearNote(boxOf(12, disc(C)), bg)).toBe('Кутията е празна – извадихме единствената близалка.');
    expect(clearNote(boxOf(12, cakesicle(C)), bg)).toBe('Кутията е празна – извадихме единственото ескимо.');
    // the one pop wherever it sits, after a gap
    expect(clearNote(takeOutPop(boxOf(12, C, cakesicle(O)), C, 'cakepop'), bg)).toBe('Кутията е празна – извадихме единственото ескимо.');
  });

  test('nothing to fill, mix or clear says nothing (no note, no announcement)', () => {
    const full = boxOf(6, ...times(C, 6));
    expect(fillRestMessage(full, full, cakePop(O), en, 'en')).toBeNull();
    expect(mixRestMessage(full, full, en, 'en')).toBeNull();
    expect(clearNote(emptyBox(6), en)).toBeNull();
  });

  test('Undo of Clear: full, and the "so far" variant', () => {
    const full = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(undoMessage('clear', full, en, 'en')).toBe('Back as it was. 12 of 12, box price €31.60.');
    expect(undoMessage('clear', full, bg, 'bg')).toBe('Всичко е както преди. 12 от 12 – цена на кутията 31,60\u00a0€.');
    const part = boxOf(12, B, B, ...times(O, 5));
    expect(undoMessage('clear', part, en, 'en')).toBe('Back as it was. 7 of 12, €18.30 so far.');
    expect(undoMessage('clear', part, bg, 'bg')).toBe('Всичко е както преди. 7 от 12 – 18,30\u00a0€ досега.');
  });
});

test.describe('size changes', () => {
  test('the undo note is short, however many came out; #box-live says a little more, never the list', () => {
    const { removed } = changeSize(boxOf(24, ...times(C, 10), ...times(disc(O), 8)), 6);
    expect(sizeDownNote(removed, en)).toBe('12 pops came out');
    expect(sizeDownNote(removed, bg)).toBe('Извадихме 12 броя');
    expect(sizeDownMessage(6, removed, en)).toBe('A box of 6 holds 6, so your newest 12 came out.');
    expect(sizeDownMessage(6, removed, bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последните 12, които добави.');
  });

  test('size down, one out: the note says one, #box-live names it in its shape’s own sentence', () => {
    const out = (last: Pop) => changeSize(boxOf(12, C, C, V, B, F, F, last), 6).removed;
    expect(sizeDownNote(out(cakesicle(O)), en)).toBe('1 pop came out');
    expect(sizeDownNote(out(cakesicle(O)), bg)).toBe('Извадихме 1 брой');
    expect(sizeDownMessage(6, out(cakePop(O)), en)).toBe('A box of 6 holds 6, so your newest pop, an Oreo cake pop, came out.');
    expect(sizeDownMessage(6, out(disc(O)), en)).toBe('A box of 6 holds 6, so your newest pop, an Oreo disc, came out.');
    expect(sizeDownMessage(6, out(cakesicle(O)), en)).toBe('A box of 6 holds 6, so your newest pop, an Oreo cakesicle, came out.');
    // bg: „последния … който“ (m), „последната … която“ (f), „последното … което“ (n)
    expect(sizeDownMessage(6, out(cakePop(O)), bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последния кейк поп, който добави: Орео.');
    expect(sizeDownMessage(6, out(disc(O)), bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последната близалка, която добави: Орео.');
    expect(sizeDownMessage(6, out(cakesicle(O)), bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последното ескимо, което добави: Орео.');
  });

  test('nothing out (size up, or a box that still fits): no undo note, nothing said', () => {
    expect(sizeDownNote([], en)).toBeNull();
    expect(sizeDownMessage(6, [], en)).toBeNull();
    expect(sizeDownNote(changeSize(boxOf(12, C, O), 6).removed, bg)).toBeNull();
  });

  test('Undo of a size change', () => {
    const undo = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(undoMessage('size', undo, en, 'en')).toBe('Back to a box of 12. 12 of 12, box price €31.60.');
    expect(undoMessage('size', undo, bg, 'bg')).toBe('Отново е кутия с 12 броя. 12 от 12 – цена на кутията 31,60\u00a0€.');
  });

  test('Undo of "Start over" says "Back as it was." with the tally (spec ruling 11)', () => {
    const part = boxOf(12, B, B, ...times(O, 5));
    expect(undoMessage('start-over', part, en, 'en')).toBe('Back as it was. 7 of 12, €18.30 so far.');
    expect(en.box.live.startedOver).toBe('Your box is cleared.');
    expect(bg.box.live.startedOver).toBe('Кутията ти е изчистена.');
    expect([en.box.undo, bg.box.undo]).toEqual(['Undo', 'Отмени']);
  });
});

test.describe('sending', () => {
  test('copied and copy failed', () => {
    // Send only opens Viber, and the note still shows when the visitor comes back: true before and after they send it there
    expect([en.box.finish.copiedSend, bg.box.finish.copiedSend]).toEqual([
      'Your order goes out only when you press Send in Viber itself. If the chat is empty or the text is cut short, paste it: we’ve copied it. If you’ve already sent it, don’t send it again. The order counts once we confirm it in the chat.',
      'Поръчката тръгва чак когато натиснеш бутона за изпращане в самия Viber. Ако чатът е празен или текстът е отрязан, постави го: копирахме го. Ако вече е изпратена, не я пращай пак. Поръчката важи, когато я потвърдим в чата.',
    ]);
    expect([en.box.finish.notCopiedSend, bg.box.finish.notCopiedSend]).toEqual([
      'Your order goes out only when you press Send in Viber itself. We couldn’t copy the text, but we’ve selected it: if the chat is empty or the text is cut short, copy it from here. If you’ve already sent it, don’t send it again. The order counts once we confirm it in the chat.',
      'Поръчката тръгва чак когато натиснеш бутона за изпращане в самия Viber. Не успяхме да копираме текста, но го маркирахме: ако чатът е празен или текстът е отрязан, копирай го оттук. Ако вече е изпратена, не я пращай пак. Поръчката важи, когато я потвърдим в чата.',
    ]);
    expect([en.box.finish.copied, bg.box.finish.copied]).toEqual(['Copied', 'Копирано']);
    expect(en.box.finish.copyFailed).toBe('We couldn’t copy it: the text is selected, copy it from there');
    expect(bg.box.finish.copyFailed).toBe('Не успяхме да копираме – текстът е маркиран, копирай го оттам');
  });

  test('"Viber didn’t open?" names the other order channels', () => {
    expect(didntOpenNote(en, 'en')).toBe('Viber didn’t open? Send it on WhatsApp, copy it, or call us');
    expect(didntOpenNote(bg, 'bg')).toBe('Viber не се отвори? Изпрати я в WhatsApp, копирай я или ни се обади');
  });

  test('without WhatsApp in the list, the note drops it', () => {
    expect(didntOpenNote(en, 'en', viberOnly)).toBe('Viber didn’t open? Copy it or call us');
    expect(didntOpenNote(bg, 'bg', viberOnly)).toBe('Viber не се отвори? Копирай я или ни се обади');
  });

  test('without Viber there is no Send on Viber, so no note', () => {
    expect(didntOpenNote(en, 'en', whatsappOnly)).toBeNull();
  });

  test('the finish step’s labels', () => {
    expect(en.box.finish).toMatchObject({ send: 'Send on Viber', whatsapp: 'WhatsApp', call: 'Call', copy: 'Copy' });
    expect(bg.box.finish).toMatchObject({ send: 'Изпрати във Viber', whatsapp: 'WhatsApp', call: 'Обади се', copy: 'Копирай' });
  });
});

test.describe('the saved box (#29)', () => {
  test('the restored line and Start over', () => {
    expect([en.box.restored, en.box.startOver]).toEqual(['Your box is where you left it.', 'Start over']);
    expect([bg.box.restored, bg.box.startOver]).toEqual(['Кутията ти е както я остави.', 'Започни отначало']);
  });

  test('one flavour no longer on the menu: the six before 2026-12-11 that left are named, with their gender in bg', () => {
    expect(offMenuLine(['lemon'], en, 'en')).toBe('Lemon isn’t on the menu any more, so it came out of your box.');
    expect(offMenuLine(['lemon'], bg, 'bg')).toBe('Лимонът вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['raspberry'], bg, 'bg')).toBe('Малината вече не е в менюто, затова я извадихме от кутията ти.');
    expect(offMenuLine(['caramel'], en, 'en')).toBe('Salted caramel isn’t on the menu any more, so it came out of your box.');
    expect(offMenuLine(['caramel'], bg, 'bg')).toBe('Соленият карамел вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['strawberry'], en, 'en')).toBe('Strawberry\u00a0&\u00a0cream isn’t on the menu any more, so it came out of your box.');
    expect(offMenuLine(['strawberry'], bg, 'bg')).toBe(
      'Ягодата със\u00a0сметана вече не е в менюто, затова я извадихме от кутията ти.',
    );
    expect(offMenuLine(['blueberry'], bg, 'bg')).toBe('Боровинката вече не е в менюто, затова я извадихме от кутията ти.');
  });

  test('several, joined into one line: the menu’s order first, then the gone ones in the order they left', () => {
    expect(offMenuLine(['lemon', 'raspberry'], en, 'en')).toBe(
      'Raspberry and Lemon aren’t on the menu any more, so they came out of your box.',
    );
    expect(offMenuLine(['lemon', 'raspberry'], bg, 'bg')).toBe(
      'Малината и Лимонът вече не са в менюто, затова ги извадихме от кутията ти.',
    );
    expect(offMenuLine(['lemon', 'caramel', 'raspberry', 'blueberry', 'strawberry'], en, 'en')).toBe(
      'Raspberry, Blueberry, Salted caramel, Strawberry\u00a0&\u00a0cream and Lemon aren’t on the menu any more, so they came out of your box.',
    );
    expect(offMenuLine(['oreo', 'brownie', 'cocoa'], en, 'en')).toBe(
      'Cocoa, Brownie and Oreo aren’t on the menu any more, so they came out of your box.',
    );
  });

  test('every flavour can be named: en from the flavour names, bg with its own article and gender', () => {
    expect(Object.keys(en.box.offMenu.names)).toEqual(['raspberry', 'blueberry', 'caramel', 'strawberry', 'lemon']);
    for (const id of flavourIds) {
      expect(offMenuLine([id], en, 'en'), id).toBe(
        `${en.flavours.items[id].name} isn’t on the menu any more, so it came out of your box.`,
      );
      expect(Object.hasOwn(bg.box.offMenu.names, id), id).toBe(true);
    }
    expect(offMenuLine(['vanilla'], bg, 'bg')).toBe('Ванилията вече не е в менюто, затова я извадихме от кутията ти.');
    expect(offMenuLine(['cocoa'], bg, 'bg')).toBe('Какаото вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['redvelvet'], bg, 'bg')).toBe('Червеното кадифе вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['cocoa', 'brownie', 'funfetti', 'oreo'], bg, 'bg')).toBe(
      'Какаото, Браунито, Фънфетито и Ореото вече не са в менюто, затова ги извадихме от кутията ти.',
    );
  });

  test('a saved box’s Mini or Large pops came out (the sizes before the shapes): their own line, naming the old sizes', () => {
    expect(en.box.offMenu.sizes).toBe('The Mini and Large sizes aren’t on the menu any more, so those pops came out of your box.');
    expect(bg.box.offMenu.sizes).toBe('Размерите „Мини“ и „Голям“ вече не са в менюто, затова извадихме тези кейк попс от кутията ти.');
  });

  test('ids from a saved record that name nothing, prototype keys included, are left out', () => {
    expect(offMenuLine(['constructor', '__proto__', 'toString', 'pistachio'], en, 'en')).toBeNull();
    expect(offMenuLine(['constructor', '__proto__', 'toString', 'pistachio'], bg, 'bg')).toBeNull();
    expect(offMenuLine(['constructor', 'lemon'], bg, 'bg')).toBe('Лимонът вече не е в менюто, затова го извадихме от кутията ти.');
  });
});

test.describe('steps', () => {
  test('headings: "Fill your box", then "Your box" names the size', () => {
    expect(stepHeading('fill', emptyBox(12), en)).toBe('Fill your box');
    expect(stepHeading('done', emptyBox(12), en)).toBe('Your box of 12');
    expect(stepHeading('fill', emptyBox(12), bg)).toBe('Напълни кутията си');
    expect(stepHeading('done', emptyBox(14), bg)).toBe('Твоята кутия с 14 броя');
  });

  test('step bar names', () => {
    const part = boxOf(12, ...times(C, 3), ...times(O, 4));
    const full = boxOf(12, ...times(C, 4), ...times(O, 4), ...times(F, 4));
    expect(stepBarName('fill', part, en, 'en')).toBe('Step 1: Fill it, 7 of 12');
    expect(stepBarName('done', full, en, 'en')).toBe('Step 2: Your box, €31.60');
    expect(stepBarName('fill', part, bg, 'bg')).toBe('Стъпка 1: Напълни, 7 от 12');
    expect(stepBarName('done', full, bg, 'bg')).toBe('Стъпка 2: Твоята кутия, 31,60\u00a0€');
  });

  test('a box price with a stand-in in it says so', () => {
    const full = boxOf(6, ...times(C, 5), cakesicle(C));
    expect(stepBarName('done', full, en, 'en')).toBe('Step 2: Your box, €18.60 (includes sample prices)');
    expect(stepBarName('done', full, bg, 'bg')).toBe('Стъпка 2: Твоята кутия, 18,60\u00a0€ (с примерни цени)');
  });

  test('"Your box" before the box is full has no price', () => {
    expect(stepBarName('done', boxOf(12, C), en, 'en')).toBe('Step 2: Your box');
    expect(stepBarName('fill', emptyBox(6), en, 'en')).toBe('Step 1: Fill it, 0 of 6');
  });

  test('the visible labels and the nav label', () => {
    expect(en.box.steps.labels).toEqual(['Fill it', 'Your box']);
    expect(bg.box.steps.labels).toEqual(['Напълни', 'Твоята кутия']);
    expect([en.box.steps.aria, bg.box.steps.aria]).toEqual(['Steps', 'Стъпки']);
  });
});

test.describe('the fill step’s labels', () => {
  test('the box size slider', () => {
    expect([en.box.sizeLabel, bg.box.sizeLabel]).toEqual(['Box size', 'Размер на кутията']);
    expect(sizeName(12, en)).toBe('Box of 12');
    expect(sizeName(16, bg)).toBe('Кутия с 16 броя');
  });

  test('pop shapes: names and prices, the stand-ins marked', () => {
    expect(en.box.popShapes).toEqual({
      cakepop: { label: 'Cake pop', one: 'cake pop', many: 'cake pops' },
      disc: { label: 'Disc', one: 'disc', many: 'discs' },
      cakesicle: { label: 'Cakesicle', one: 'cakesicle', many: 'cakesicles' },
    });
    // bg: a shape on its own is a label in the singular (a shape row names one kind of pop); in a sentence it is lower case and
    // agrees with the number; „кейк попс“ is the borrowed plural the site already prints
    expect(bg.box.popShapes).toEqual({
      cakepop: { label: 'Кейк поп', one: 'кейк поп', many: 'кейк попс' },
      disc: { label: 'Близалка', one: 'близалка', many: 'близалки' },
      cakesicle: { label: 'Ескимо', one: 'ескимо', many: 'ескимота' },
    });
    expect(popPriceText(C, 'cakepop', 'en')).toEqual({ price: '€2.90', sample: false });
    expect(popPriceText(C, 'disc', 'en')).toEqual({ price: '€3.50', sample: true });
    expect(popPriceText(C, 'cakesicle', 'en')).toEqual({ price: '€4.10', sample: true });
    expect(popPriceText(O, 'disc', 'bg')).toEqual({ price: '3,10\u00a0€', sample: true });
    expect(popPriceText(O, 'cakesicle', 'bg')).toEqual({ price: '3,70\u00a0€', sample: true });
  });

  test('each pop shape’s weight under its price: about, the owners’ round number; the unit in full for a screen reader', () => {
    expect(popWeightText('cakepop', en)).toEqual({ shown: 'about 65\u00a0g', spoken: 'about 65 grams', plain: 'about 65 g' });
    expect(popWeightText('disc', en)).toEqual({ shown: 'about 45\u00a0g', spoken: 'about 45 grams', plain: 'about 45 g' });
    expect(popWeightText('cakesicle', bg)).toEqual({ shown: 'около 120\u00a0г', spoken: 'около 120 грама', plain: 'около 120 г' });
    const owners = { ...frozen, weights: { cakepop: 70, disc: 40, cakesicle: 130 } };
    expect(popWeightText('cakepop', bg, owners)).toEqual({ shown: 'около 70\u00a0г', spoken: 'около 70 грама', plain: 'около 70 г' });
  });

  test('a flavour’s button, its line when closed, and its group of pop shapes', () => {
    const counts = popCounts(boxOf(12, C, cakesicle(C), C, O));
    // the button's name says what the closed line shows (#51 item 6)
    expect(flavourButtonName(C, counts.cocoa, en)).toBe('Cocoa, 3 in the box: 2 cake pops, 1 cakesicle');
    expect(flavourButtonName(O, counts.oreo, en)).toBe('Oreo, 1 in the box: 1 cake pop');
    expect(flavourButtonName(V, counts.vanilla, en)).toBe('Vanilla');
    expect(flavourButtonName(C, counts.cocoa, bg)).toBe('Какао, 3 в кутията: 2 кейк попс, 1 ескимо');
    // the closed line's parts, small to large, each "count shape" (the page draws the dots between them)
    expect(shapeCountParts(counts.cocoa, en)).toEqual(['2 cake pops', '1 cakesicle']);
    expect(shapeCountParts(counts.cocoa, bg)).toEqual(['2 кейк попс', '1 ескимо']);
    expect(shapeCountParts(popCounts(boxOf(12, cakesicle(C), cakesicle(C))).cocoa, bg)).toEqual(['2 ескимота']);
    expect(shapeCountParts(popCounts(boxOf(12, disc(C), C, cakesicle(C))).cocoa, bg)).toEqual(['1 кейк поп', '1 близалка', '1 ескимо']);
    expect(shapeCountParts(counts.vanilla, en)).toEqual([]);
    expect(shapesGroupLabel(C, en)).toBe('Cocoa shapes');
    expect(shapesGroupLabel(C, bg)).toBe('Форми – Какао');
  });

  test('− and +: the flavour before the shape in en, after it in bg', () => {
    expect(addLabel(C, 'cakepop', en)).toBe('Add a Cocoa cake pop');
    expect(addLabel(C, 'disc', en)).toBe('Add a Cocoa disc');
    expect(takeOutLabel(C, 'cakesicle', en)).toBe('Take out a Cocoa cakesicle');
    // "an" before a name that starts with a vowel
    expect(addLabel(O, 'disc', en)).toBe('Add an Oreo disc');
    expect(takeOutLabel(O, 'cakepop', en)).toBe('Take out an Oreo cake pop');
    expect(addLabel(O, 'disc', bg)).toBe('Добави близалка Орео');
    expect(addLabel(C, 'cakepop', bg)).toBe('Добави кейк поп Какао');
    expect(addLabel(C, 'disc', bg)).toBe('Добави близалка Какао');
    expect(takeOutLabel(C, 'cakesicle', bg)).toBe('Извади ескимо Какао');
  });

  test('the bottom button', () => {
    expect(toGoLabel(boxOf(12, ...times(C, 7)), en)).toBe('5 more pops to go');
    expect(toGoLabel(boxOf(12, ...times(C, 11)), en)).toBe('1 more pop to go');
    expect(toGoLabel(boxOf(12, ...times(C, 7)), bg)).toBe('Още 5 до пълна кутия');
    expect(toGoLabel(boxOf(12, ...times(C, 11)), bg)).toBe('Още 1 до пълна кутия');
    expect(toGoLabel(boxOf(6, ...times(C, 6)), en)).toBe('See your box');
    expect(toGoLabel(boxOf(6, ...times(C, 6)), bg)).toBe('Виж кутията си');
  });

  test('the shortcuts', () => {
    expect([en.box.shortcuts.fillRest, en.box.shortcuts.mixRest, en.box.shortcuts.clear]).toEqual([
      'Fill with…',
      'Mix evenly',
      'Empty the box',
    ]);
    // bg short enough for half the row at 320px; Mix's name keeps the full meaning; the bin is an icon named in full
    expect([bg.box.shortcuts.fillRest, bg.box.shortcuts.mixRest, bg.box.shortcuts.clear]).toEqual(['Допълни…', 'Смеси', 'Изпразни кутията']);
    expect([en.box.shortcuts.mixRestName, bg.box.shortcuts.mixRestName]).toEqual(['Mix evenly', 'Смеси останалите поравно']);
  });

  test('the price flash', () => {
    const [none, one, five] = [emptyBox(6), boxOf(6, C), boxOf(6, ...times(C, 5))];
    expect(priceFlash(none, one, en, 'en')).toEqual({ text: '+€2.90', up: true });
    expect(priceFlash(one, none, en, 'en')).toEqual({ text: '−€2.90', up: false });
    expect(priceFlash(none, five, en, 'en')!.text).toBe('+€14.50');
    expect(priceFlash(none, one, bg, 'bg')!.text).toBe('+2,90\u00a0€');
    expect(priceFlash(one, none, bg, 'bg')!.text).toBe('−2,90\u00a0€');
    expect(priceFlash(one, one, en, 'en')).toBeNull();
    expect(priceFlash(five, boxOf(6, ...times(C, 6)), en, 'en')!.text).toBe('+€2.90');
  });

  test('the price note follows the VAT switch, and never calls a sample price final', () => {
    const owners = { ...frozen, prices: Object.fromEntries(flavourIds.map((id) => [id, { cakepop: owner(250), disc: owner(310), cakesicle: owner(370) }])) as Rules['prices'] };
    for (const t of [en, bg]) {
      expect(priceNoteText(t, owners)).toBe(t.box.priceNote.vat);
      expect(priceNoteText(t, { ...owners, vatIncluded: false })).toBe(t.box.priceNote.noVat);
      expect(priceNoteText(t)).toBe(t.box.priceNote.whileSamples.vat);
      expect(priceNoteText(t, noVat)).toBe(t.box.priceNote.whileSamples.noVat);
      expect(t.box.priceNote.vat).toMatch(/VAT|ДДС/);
      expect(t.box.priceNote.noVat).not.toMatch(/VAT|ДДС/);
      expect(Object.values(t.box.priceNote.whileSamples).join(' ')).not.toMatch(/final|крайни/i);
    }
    expect(bg.box.priceNote.whileSamples.vat).toBe('Цените са с\u00a0включен ДДС. При поръчка ти казваме колко струва доставката.');
  });

  test('without scripts', () => {
    expect(en.box.sizesLine).toBe(`A box holds any even number of pops from ${boxLimitsText('en')}, in any mix of ${mixText('en')}.`);
    expect(bg.box.sizesLine).toBe(`В\u00a0една кутия събираш от ${boxLimitsText('bg')} броя (четен брой), с\u00a0каквито искаш ${mixText('bg')}.`);
    expect(en.box.noScript).toBe('Turn on JavaScript to fill your box here, or call us and we’ll put it together.');
    expect(bg.box.noScript).toBe('Включи JavaScript, за да напълниш кутията тук, или ни се обади и ще я подредим заедно.');
  });

  test('the privacy notice names shapes, not sizes', () => {
    const savedBox = (t: Dictionary) => {
      const items = t.privacy.sections.flatMap((section) => section.body.flat()).filter((block) => typeof block !== 'string');
      return items.find((item) => item.name === 'pops-box')?.body;
    };
    expect(savedBox(enDictionary)).toContain('its size, the flavour and shape of each pop in it, and the day you want it, if you pick one.');
    expect(savedBox(bgDictionary)).toContain('размерът ѝ, вкусът и\u00a0формата на всичко в\u00a0нея и\u00a0денят, за който я\u00a0искаш, ако го избереш.');
  });
});

test.describe('the privacy paragraph follows the order channels', () => {
  test('both channels: #24’s paragraph', () => {
    expect(channelsPrivacyParagraph(en, 'en')).toBe(
      'If you call us or send us your box on Viber or WhatsApp, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price and, if you add it, the date. We use it the same way. Viber (Rakuten Viber) and WhatsApp (Meta) carry those conversations under their own privacy policies.',
    );
    expect(channelsPrivacyParagraph(bg, 'bg')).toBe(
      'Ако ни се обадиш или ни изпратиш кутията си във Viber или WhatsApp, получаваме телефонния ти номер, името ти в приложението и това, което ни изпратиш: вкусовете, цената и, ако я добавиш, датата. Използваме ги по същия начин. Viber (Rakuten Viber) и WhatsApp (Meta) пренасят тези разговори според собствените си политики за поверителност.',
    );
  });

  test('one channel left', () => {
    expect(channelsPrivacyParagraph(en, 'en', whatsappOnly)).toBe(
      'If you call us or send us your box on WhatsApp, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price and, if you add it, the date. We use it the same way. WhatsApp (Meta) carries those conversations under its own privacy policy.',
    );
    expect(channelsPrivacyParagraph(bg, 'bg', whatsappOnly)).toBe(
      'Ако ни се обадиш или ни изпратиш кутията си в WhatsApp, получаваме телефонния ти номер, името ти в приложението и това, което ни изпратиш: вкусовете, цената и, ако я добавиш, датата. Използваме ги по същия начин. WhatsApp (Meta) пренася тези разговори според собствената си политика за поверителност.',
    );
  });
});

test('the dictionaries are the ones the site uses', () => {
  expect(getDictionary('en')).toBe(enDictionary);
  expect(getDictionary('bg')).toBe(bgDictionary);
});
