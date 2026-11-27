import { expect, test } from '@playwright/test';
import { bg as bgDictionary } from '../../dictionaries/bg';
import { en as enDictionary } from '../../dictionaries/en';
import { flavourIds, getDictionary, type FlavourId } from '../../dictionaries';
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
} from '../../lib/box';
import {
  addLabel,
  boxFullMessage,
  boxFullNote,
  boxLabel,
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
  priceFlash,
  priceNoteText,
  sampleMark,
  sizeCountLine,
  sizeDownMessage,
  sizeDownNote,
  sizeName,
  sizesGroupLabel,
  sizeUpButton,
  sizeUpMessage,
  sizeWord,
  stepBarDetail,
  stepBarName,
  tallyParts,
  stepHeading,
  tally,
  takeOutLabel,
  toGoLabel,
  undoMessage,
} from '../../lib/box-text';
import { ORDER_CHANNELS } from '../../lib/site';

/*
 * Every string of Create your box, en and bg (#27's table, #24's box summary, #29's lines, the build spec's own table and rulings,
 * and the box-size rework's pop sizes). Each expected string is typed out, with the prices worked out by hand from lib/prices.ts:
 * Classic €2.90 for Raspberry and Salted caramel, €2.50 the rest; the stand-ins Mini €0.70 less (€2.20, €1.80) and Large €1.20 more
 * (€4.10, €3.70). Notes: en uses the site's typographic apostrophe (’), as dictionaries/en.ts does; bg money has a no-break space
 * before € (written \u00a0 here); flavour names keep the dictionary's no-break spaces except in the summary.
 */
const en = getDictionary('en');
const bg = getDictionary('bg');
const R: FlavourId = 'raspberry';
const B: FlavourId = 'blueberry';
const C: FlavourId = 'caramel';
const V: FlavourId = 'vanilla';
const L: FlavourId = 'lemon';
const mini = (flavour: FlavourId): Pop => ({ flavour, size: 'mini' });
const classic = (flavour: FlavourId): Pop => ({ flavour, size: 'classic' });
const large = (flavour: FlavourId): Pop => ({ flavour, size: 'large' });
/** A flavour on its own is a Classic pop */
type PopLike = FlavourId | Pop;
const asPop = (pop: PopLike): Pop => (typeof pop === 'string' ? classic(pop) : pop);
const times = (pop: PopLike, n: number): PopLike[] => Array<PopLike>(n).fill(pop);
function boxOf(size: BoxSize, ...pops: PopLike[]): Box {
  return pops.map(asPop).reduce((box, pop) => addPop(box, pop.flavour, pop.size).box, emptyBox(size));
}
const viberOnly = ORDER_CHANNELS.filter((channel) => channel.id === 'viber');
const whatsappOnly = ORDER_CHANNELS.filter((channel) => channel.id === 'whatsapp');

test.describe('box summary', () => {
  const box = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));

  test('en: one line per flavour in guide order, its pop sizes after it; VAT included', () => {
    expect(boxSummary(box, en, 'en')).toBe(
      'Hello Pops and Love! I’d like this box:\n' +
        '\n' +
        'Box of 12 cake pops\n' +
        'Raspberry: 4 Classic\n' +
        'Vanilla bean: 4 Classic\n' +
        'Lemon: 4 Classic\n' +
        'Price: €31.60, VAT included\n' +
        '\n' +
        'Date: \n' +
        'Collect or delivery: ',
    );
  });

  test('bg: the same, the pop sizes in lower case', () => {
    expect(boxSummary(box, bg, 'bg')).toBe(
      'Здравейте! Искам тази кутия от Pops and Love:\n' +
        '\n' +
        'Кутия с 12 броя кейк попс\n' +
        'Малина: 4 класически\n' +
        'Ванилия: 4 класически\n' +
        'Лимон: 4 класически\n' +
        'Цена: 31,60\u00a0€, с включен ДДС\n' +
        '\n' +
        'Дата: \n' +
        'Вземане или доставка: ',
    );
  });

  test('no-break spaces in flavour names become plain spaces; flavours with none are skipped', () => {
    const mixed = boxOf(6, 'strawberry', 'strawberry', C, C, C, C);
    expect(boxSummary(mixed, en, 'en')?.split('\n').slice(3, 5)).toEqual(['Salted caramel: 4 Classic', 'Strawberry & cream: 2 Classic']);
    expect(boxSummary(mixed, bg, 'bg')?.split('\n').slice(3, 5)).toEqual(['Солен карамел: 4 класически', 'Ягода със сметана: 2 класически']);
    expect(boxSummary(mixed, en, 'en')).not.toContain('\u00a0');
  });

  test('mixed pop sizes: Mini, Classic, Large after each flavour; the price is the plain sum; the line about sample prices follows it', () => {
    // 2 Large Lemon €7.40, 1 Mini Raspberry €2.20, 2 Classic Raspberry €5.80, 1 Large Raspberry €4.10, 2 Mini Lemon €3.60 = €23.10
    const mixed = boxOf(8, large(L), large(L), R, mini(R), R, large(R), mini(L), mini(L));
    expect(boxSummary(mixed, en, 'en')?.split('\n').slice(2, 7)).toEqual([
      'Box of 8 cake pops',
      'Raspberry: 1 Mini, 2 Classic, 1 Large',
      'Lemon: 2 Mini, 2 Large',
      'Price: €23.10, VAT included',
      'Some of these prices are samples for now: we’ll confirm the price.',
    ]);
    expect(boxSummary(mixed, bg, 'bg')?.split('\n').slice(2, 7)).toEqual([
      'Кутия с 8 броя кейк попс',
      'Малина: 1 мини, 2 класически, 1 голям',
      'Лимон: 2 мини, 2 големи',
      'Цена: 23,10\u00a0€, с включен ДДС',
      'Някои от цените засега са примерни – ще потвърдим цената.',
    ]);
  });

  test('every price the owner’s: no sample line', () => {
    expect(boxSummary(box, en, 'en')).not.toContain(en.box.summary.sampleNote);
    expect(boxSummary(box, bg, 'bg')).not.toContain(bg.box.summary.sampleNote);
  });

  test('only a full box has a summary', () => {
    expect(boxSummary(boxOf(12, R, L), en, 'en')).toBeNull();
    expect(boxSummary(emptyBox(6), bg, 'bg')).toBeNull();
  });

  test('without VAT the price line ends at the price', () => {
    expect(boxSummary(box, en, 'en', false)?.split('\n')[6]).toBe('Price: €31.60');
    expect(boxSummary(box, bg, 'bg', false)?.split('\n')[6]).toBe('Цена: 31,60\u00a0€');
  });

  test('Bulgarian terms match dictionaries/bg.ts', () => {
    expect(bgDictionary.meta.title).toContain('кейк попс');
    expect(bgDictionary.flavours.intro).toContain('броя');
    expect(boxSummary(box, bg, 'bg')).toContain('кейк попс');
    expect(bgDictionary.flavours.items.raspberry.name).toBe('Малина');
  });
});

test.describe('the box picture’s label', () => {
  const box = boxOf(12, R, R, R, L, L);
  test('en', () => {
    expect(boxLabel(box, en)).toBe('Box of 12. Raspberry: 3 Classic; Lemon: 2 Classic; 7 empty');
  });
  test('bg', () => {
    expect(boxLabel(box, bg)).toBe('Кутия с 12 броя. Малина: 3 класически; Лимон: 2 класически; 7 празни');
  });
  test('a full box has no "empty" part; flavours in guide order, then Mini, Classic, Large', () => {
    const full = boxOf(6, L, L, large(R), R, mini(R), R);
    expect(boxLabel(full, en)).toBe('Box of 6. Raspberry: 1 Mini, 2 Classic, 1 Large; Lemon: 2 Classic');
    expect(boxLabel(full, bg)).toBe('Кутия с 6 броя. Малина: 1 мини, 2 класически, 1 голям; Лимон: 2 класически');
  });
  test('an empty box', () => {
    expect(boxLabel(emptyBox(6), en)).toBe('Box of 6. 6 empty');
    expect(boxLabel(emptyBox(6), bg)).toBe('Кутия с 6 броя. 6 празни');
  });
  test('one empty slot', () => {
    expect(boxLabel(boxOf(6, R, R, R, R, R), en)).toBe('Box of 6. Raspberry: 5 Classic; 1 empty');
    expect(boxLabel(boxOf(6, R, R, R, R, R), bg)).toBe('Кутия с 6 броя. Малина: 5 класически; 1 празно');
  });
});

test.describe('visible tally', () => {
  test('filling: "8 of 12 · €21.20 so far"', () => {
    const box = boxOf(12, ...times(R, 3), ...times(L, 5));
    expect(tally(box, en, 'en')).toBe('8 of 12 · €21.20 so far');
    expect(tally(box, bg, 'bg')).toBe('8 от 12 · 21,20\u00a0€ досега');
  });
  test('full: "12 of 12 · €31.60 box price"', () => {
    const box = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(tally(box, en, 'en')).toBe('12 of 12 · €31.60 box price');
    expect(tally(box, bg, 'bg')).toBe('12 от 12 · 31,60\u00a0€ цена на кутията');
  });
  test('empty: the range of an all-Classic box, cheapest flavour to dearest, never "from"; the slider above names the size', () => {
    expect(tally(emptyBox(6), en, 'en')).toBe('€15.00–€17.40 in Classic');
    expect(tally(emptyBox(12), bg, 'bg')).toBe('30,00–34,80\u00a0€ в класически размер');
    expect(tally(emptyBox(24), en, 'en')).toBe('€60.00–€69.60 in Classic');
    expect(tally(emptyBox(6), en, 'en')).not.toContain('from');
  });
  test('in parts, the money cut out for the display face, and whether it includes a stand-in price', () => {
    // the Classic price is the owner's: no sample
    expect(tallyParts(emptyBox(12), en, 'en')).toEqual({ before: '', price: '€30.00–€34.80', after: ' in Classic', sample: false });
    expect(tallyParts(emptyBox(12), bg, 'bg')).toEqual({ before: '', price: '30,00–34,80\u00a0€', after: ' в класически размер', sample: false });
    const eight = tallyParts(boxOf(12, ...times(R, 3), ...times(L, 5)), bg, 'bg');
    expect([eight.price, eight.before + eight.price + eight.after]).toEqual(['21,20\u00a0€', tally(boxOf(12, ...times(R, 3), ...times(L, 5)), bg, 'bg')]);
    expect(eight.sample).toBe(false);
    expect(tallyParts(boxOf(6, ...times(L, 6)), en, 'en')).toEqual({ before: '6 of 6 · ', price: '€15.00', after: ' box price', sample: false });
    // one Large among Classics: the sum includes a stand-in
    expect(tallyParts(boxOf(6, ...times(L, 5), large(L)), en, 'en')).toEqual({
      before: '6 of 6 · ',
      price: '€16.20',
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
    const part = boxOf(12, ...times(R, 7));
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(stepBarDetail('fill', emptyBox(6), 'en')).toBe('0/6');
    expect(stepBarDetail('fill', part, 'en')).toBe('7/12');
    expect(stepBarDetail('done', part, 'en')).toBeNull();
    expect(stepBarDetail('done', full, 'en')).toBe('€31.60');
    expect(stepBarDetail('done', full, 'bg')).toBe('31,60\u00a0€');
  });
});

test.describe('live region: adding and taking out', () => {
  test('add or take out: the flavour, then how many of that pop size are in the box', () => {
    const box = boxOf(12, ...times(L, 5), R, R, R);
    expect(popMessage(box, classic(R), en, 'en')).toBe('Raspberry: 3 Classic in the box. 8 of 12, €21.20 so far.');
    expect(popMessage(box, classic(R), bg, 'bg')).toBe('Малина: 3 класически в кутията. 8 от 12 – 21,20\u00a0€ досега.');
  });

  test('bg agrees in number: 1 голям, 2 големи; en keeps the name', () => {
    const one = boxOf(12, R, large(R));
    const two = boxOf(12, R, large(R), large(R));
    expect(popMessage(one, large(R), bg, 'bg')).toBe('Малина: 1 голям в кутията. 2 от 12 – 7,00\u00a0€ (с примерни цени) досега.');
    expect(popMessage(two, large(R), bg, 'bg')).toBe('Малина: 2 големи в кутията. 3 от 12 – 11,10\u00a0€ (с примерни цени) досега.');
    expect(popMessage(one, large(R), en, 'en')).toBe('Raspberry: 1 Large in the box. 2 of 12, €7.00 (includes sample prices) so far.');
    expect(popMessage(two, large(R), en, 'en')).toBe('Raspberry: 2 Large in the box. 3 of 12, €11.10 (includes sample prices) so far.');
    expect([sizeWord('large', 1, bg), sizeWord('large', 2, bg), sizeWord('mini', 1, bg), sizeWord('classic', 2, bg)]).toEqual([
      'голям',
      'големи',
      'мини',
      'класически',
    ]);
  });

  test('the count is of that flavour in that pop size only', () => {
    const box = boxOf(12, R, R, large(R));
    expect(popMessage(box, mini(R), bg, 'bg')).toBe('Малина: няма мини в кутията. 3 от 12 – 9,90\u00a0€ (с примерни цени) досега.');
    expect(popMessage(box, mini(R), en, 'en')).toBe('Raspberry: no Mini in the box. 3 of 12, €9.90 (includes sample prices) so far.');
  });

  test('last of a pop size out', () => {
    const box = takeOutPop(boxOf(12, R, C, C, ...times(L, 5)), R, 'classic');
    expect(popMessage(box, classic(R), en, 'en')).toBe('Raspberry: no Classic in the box. 7 of 12, €18.30 so far.');
    expect(popMessage(box, classic(R), bg, 'bg')).toBe('Малина: няма класически в кутията. 7 от 12 – 18,30\u00a0€ досега.');
  });

  test('box just became full', () => {
    const box = boxOf(12, C, ...times(L, 8), R, R, R);
    expect(popMessage(box, classic(R), en, 'en')).toBe('Raspberry: 3 Classic in the box. Your box is full: 12 of 12, box price €31.60.');
    expect(popMessage(box, classic(R), bg, 'bg')).toBe(
      'Малина: 3 класически в кутията. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
  });

  test('last pop out', () => {
    const box = takeOutPop(boxOf(12, R), R, 'classic');
    expect(popMessage(box, classic(R), en, 'en')).toBe('Raspberry: no Classic in the box. Your box is empty.');
    expect(popMessage(box, classic(R), bg, 'bg')).toBe('Малина: няма класически в кутията. Кутията е празна.');
  });
});

test.describe('box-full note', () => {
  test('on a 12: the note is short (its button offers the box of 14); #box-live says the offer in words', () => {
    const box = boxOf(12, ...times(R, 12));
    expect(boxFullNote(box, en)).toBe('Your box is full.');
    expect(boxFullNote(box, bg)).toBe('Кутията е пълна.');
    expect(boxFullMessage(box, en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 14.');
    expect(boxFullMessage(box, bg)).toBe('Кутията е пълна. Извади един кейк поп, за да освободиш място, или я направи с 14 броя.');
  });
  test('on a 6 it offers a box of 8; on a 22, a box of 24', () => {
    expect(boxFullMessage(boxOf(6, ...times(R, 6)), en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 8.');
    expect(boxFullMessage(boxOf(22, ...times(R, 22)), en)).toBe('Your box is full. Take a pop out to make room, or make it a box of 24.');
  });
  test('on a 24: only "take a pop out"', () => {
    const box = boxOf(24, ...times(R, 24));
    expect(boxFullNote(box, en)).toBe('Your box is full. Take a pop out to make room.');
    expect(boxFullNote(box, bg)).toBe('Кутията е пълна. Извади един кейк поп, за да освободиш място.');
  });
  test('its button, and what is said after it', () => {
    expect(sizeUpButton(14, en)).toBe('Make it a box of 14');
    expect(sizeUpButton(14, bg)).toBe('Направи я с 14 броя');
    const after = sizeUpAndAdd(boxOf(12, ...times(R, 3), ...times(V, 9)), L, 'classic') as Box;
    expect(sizeUpMessage(after, classic(L), en, 'en')).toBe('Now a box of 14. Lemon: 1 Classic in the box. 13 of 14, €33.70 so far.');
    expect(sizeUpMessage(after, classic(L), bg, 'bg')).toBe(
      'Вече е кутия с 14 броя. Лимон: 1 класически в кутията. 13 от 14 – 33,70\u00a0€ досега.',
    );
  });
});

test.describe('shortcuts', () => {
  const before = boxOf(12, ...times(R, 4), ...times(V, 3));

  test('the chooser’s label names the count and the pop size it fills with (in bg lower case, agreeing with the count)', () => {
    expect(fillLastLabel(before, 'classic', en)).toBe('Fill the last 5 with Classic');
    expect(fillLastLabel(before, 'classic', bg)).toBe('Напълни последните 5 с класически');
    expect(fillLastLabel(before, 'large', bg)).toBe('Напълни последните 5 с големи');
    expect(fillLastLabel(boxOf(12, ...times(R, 11)), 'large', bg)).toBe('Напълни последното място с голям');
    expect(fillLastLabel(emptyBox(6), 'mini', en)).toBe('Fill the last 6 with Mini');
    expect([en.box.shortcuts.size, bg.box.shortcuts.size]).toEqual(['Fill and mix with', 'Пълни и смесвай с размер']);
  });

  test('Fill the rest', () => {
    const after = fillRest(before, L, 'classic');
    expect(fillRestMessage(before, after, classic(L), en, 'en')).toBe(
      'The last 5 are Lemon, Classic. Your box is full: 12 of 12, box price €31.60.',
    );
    expect(fillRestMessage(before, after, classic(L), bg, 'bg')).toBe(
      'Последните 5 са Лимон, класически. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
    // in Large: €3.70 × 5 = €18.50 in place of €12.50, so €37.60, a sample
    expect(fillRestMessage(before, fillRest(before, L, 'large'), large(L), bg, 'bg')).toBe(
      'Последните 5 са Лимон, големи. Кутията е пълна: 12 от 12, цена на кутията 37,60\u00a0€ (с примерни цени).',
    );
  });

  test('Mix the rest evenly', () => {
    const part = boxOf(12, R, R, R, L, L, L, L); // the mix adds Blueberry, caramel, Strawberry, Vanilla, Blueberry: €12.90
    const after = mixRest(part, 'classic');
    expect(mixRestMessage(part, after, en, 'en')).toBe(
      'The last 5 are mixed evenly, all Classic. Your box is full: 12 of 12, box price €31.60.',
    );
    expect(mixRestMessage(part, after, bg, 'bg')).toBe(
      'Последните 5 са смесени поравно, всички класически. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
    // in Minis: €9.40 (the caramel €2.20, the other four €1.80) in place of the Classics' €12.90, so €28.10
    expect(mixRestMessage(part, mixRest(part, 'mini'), en, 'en')).toBe(
      'The last 5 are mixed evenly, all Mini. Your box is full: 12 of 12, box price €28.10 (includes sample prices).',
    );
    expect(mixRestMessage(part, mixRest(part, 'large'), bg, 'bg')).toContain('всички големи');
  });

  test('one empty slot left: singular wording', () => {
    const eleven = boxOf(12, ...times(R, 11));
    expect(fillLastLabel(eleven, 'classic', en)).toBe('Fill the last one with Classic');
    expect(fillLastLabel(eleven, 'classic', bg)).toBe('Напълни последното място с класически');
    const filled = fillRest(eleven, L, 'classic');
    expect(fillRestMessage(eleven, filled, classic(L), en, 'en')).toBe(
      'The last one is Lemon, Classic. Your box is full: 12 of 12, box price €34.40.',
    );
    expect(fillRestMessage(eleven, filled, classic(L), bg, 'bg')).toBe(
      'Последният е Лимон, класически. Кутията е пълна: 12 от 12, цена на кутията 34,40\u00a0€.',
    );
    // bg: a Large one is „голям“, never „големи“
    expect(fillRestMessage(eleven, fillRest(eleven, R, 'large'), large(R), bg, 'bg')).toBe(
      'Последният е Малина, голям. Кутията е пълна: 12 от 12, цена на кутията 36,00\u00a0€ (с примерни цени).',
    );
    // Mix with one slot left gives it the flavour with the fewest (Blueberry), and says which
    const mixed = mixRest(eleven, 'classic');
    expect(mixRestMessage(eleven, mixed, en, 'en')).toBe(
      'The last one is Blueberry, Classic. Your box is full: 12 of 12, box price €34.40.',
    );
  });

  test('Clear, as its undo note', () => {
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(clearNote(full, en)).toBe('Your box is empty: all 12 came out.');
    expect(clearNote(full, bg)).toBe('Кутията е празна – извадихме всичките 12.');
    expect(clearNote(boxOf(12, R), en)).toBe('Your box is empty: the only pop came out.');
    expect(clearNote(boxOf(12, R), bg)).toBe('Кутията е празна – извадихме единствения кейк поп.');
  });

  test('nothing to fill, mix or clear says nothing (no note, no announcement)', () => {
    const full = boxOf(6, ...times(R, 6));
    expect(fillRestMessage(full, full, classic(L), en, 'en')).toBeNull();
    expect(mixRestMessage(full, full, en, 'en')).toBeNull();
    expect(clearNote(emptyBox(6), en)).toBeNull();
  });

  test('Undo of Clear: full, and the "so far" variant', () => {
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(undoMessage('clear', full, en, 'en')).toBe('Back as it was. 12 of 12, box price €31.60.');
    expect(undoMessage('clear', full, bg, 'bg')).toBe('Всичко е както преди. 12 от 12 – цена на кутията 31,60\u00a0€.');
    const part = boxOf(12, C, C, ...times(L, 5));
    expect(undoMessage('clear', part, en, 'en')).toBe('Back as it was. 7 of 12, €18.30 so far.');
    expect(undoMessage('clear', part, bg, 'bg')).toBe('Всичко е както преди. 7 от 12 – 18,30\u00a0€ досега.');
  });
});

test.describe('size changes', () => {
  test('the undo note is short, however many came out; #box-live says a little more, never the list', () => {
    const { removed } = changeSize(boxOf(24, ...times(R, 10), ...times(mini(L), 8)), 6);
    expect(sizeDownNote(removed, en)).toBe('12 pops came out');
    expect(sizeDownNote(removed, bg)).toBe('Извадихме 12 кейк попс');
    expect(sizeDownMessage(6, removed, en)).toBe('A box of 6 holds 6, so your newest 12 came out.');
    expect(sizeDownMessage(6, removed, bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последните 12, които добави.');
  });

  test('size down, one out: the note says one, #box-live names it', () => {
    const { removed } = changeSize(boxOf(12, R, R, B, C, V, V, large(L)), 6);
    expect(sizeDownNote(removed, en)).toBe('1 pop came out');
    expect(sizeDownNote(removed, bg)).toBe('Извадихме 1 кейк поп');
    expect(sizeDownMessage(6, removed, en)).toBe('A box of 6 holds 6, so your newest pop came out: Lemon, Large.');
    expect(sizeDownMessage(6, removed, bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последния, който добави: Лимон, голям.');
  });

  test('nothing out (size up, or a box that still fits): no undo note, nothing said', () => {
    expect(sizeDownNote([], en)).toBeNull();
    expect(sizeDownMessage(6, [], en)).toBeNull();
    expect(sizeDownNote(changeSize(boxOf(12, R, L), 6).removed, bg)).toBeNull();
  });

  test('Undo of a size change', () => {
    const undo = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(undoMessage('size', undo, en, 'en')).toBe('Back to a box of 12. 12 of 12, box price €31.60.');
    expect(undoMessage('size', undo, bg, 'bg')).toBe('Отново е кутия с 12 броя. 12 от 12 – цена на кутията 31,60\u00a0€.');
  });

  test('Undo of "Start over" says "Back as it was." with the tally (spec ruling 11)', () => {
    const part = boxOf(12, C, C, ...times(L, 5));
    expect(undoMessage('start-over', part, en, 'en')).toBe('Back as it was. 7 of 12, €18.30 so far.');
    expect(en.box.live.startedOver).toBe('Your box is cleared.');
    expect(bg.box.live.startedOver).toBe('Кутията ти е изчистена.');
    expect([en.box.undo, bg.box.undo]).toEqual(['Undo', 'Отмени']);
  });
});

test.describe('sending', () => {
  test('copied and copy failed', () => {
    expect([en.box.finish.copiedSend, bg.box.finish.copiedSend]).toEqual(['Your order is in the message. It’s copied too, if the chat opens empty', 'Поръчката ти е в съобщението. Копирана е и ако чатът се отвори празен']);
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
    expect(en.box.finish.orderAhead).toBe('Order at least 5\u00a0days ahead.');
    expect(bg.box.finish.orderAhead).toBe('Поръчай поне 5\u00a0дни предварително.');
  });
});

test.describe('the saved box (#29)', () => {
  test('the restored line and Start over', () => {
    expect([en.box.restored, en.box.startOver]).toEqual(['Your box is where you left it.', 'Start over']);
    expect([bg.box.restored, bg.box.startOver]).toEqual(['Кутията ти е както я остави.', 'Започни отначало']);
  });

  test('one flavour no longer on the menu', () => {
    expect(offMenuLine(['lemon'], en, 'en')).toBe('Lemon isn’t on the menu any more, so it came out of your box.');
    expect(offMenuLine(['lemon'], bg, 'bg')).toBe('Лимонът вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['raspberry'], bg, 'bg')).toBe('Малината вече не е в менюто, затова я извадихме от кутията ти.');
  });

  test('several, joined into one line', () => {
    expect(offMenuLine(['lemon', 'raspberry'], en, 'en')).toBe(
      'Raspberry and Lemon aren’t on the menu any more, so they came out of your box.',
    );
    expect(offMenuLine(['lemon', 'raspberry'], bg, 'bg')).toBe(
      'Малината и Лимонът вече не са в менюто, затова ги извадихме от кутията ти.',
    );
    expect(offMenuLine(['lemon', 'caramel', 'raspberry'], en, 'en')).toBe(
      'Raspberry, Salted caramel and Lemon aren’t on the menu any more, so they came out of your box.',
    );
  });

  test('every flavour can be named: en from the flavour names, bg with its own article and gender', () => {
    expect(Object.keys(en.box.offMenu.names)).toEqual([]);
    for (const id of flavourIds) {
      expect(offMenuLine([id], en, 'en'), id).toBe(
        `${en.flavours.items[id].name} isn’t on the menu any more, so it came out of your box.`,
      );
      expect(Object.hasOwn(bg.box.offMenu.names, id), id).toBe(true);
    }
    expect(offMenuLine(['caramel'], bg, 'bg')).toBe('Соленият карамел вече не е в менюто, затова го извадихме от кутията ти.');
    expect(offMenuLine(['strawberry'], bg, 'bg')).toBe(
      'Ягодата със\u00a0сметана вече не е в менюто, затова я извадихме от кутията ти.',
    );
  });

  test('pop sizes no longer on the menu: their own line', () => {
    expect(en.box.offMenu.sizes).toBe('Some pop sizes aren’t on the menu any more, so those pops came out of your box.');
    expect(bg.box.offMenu.sizes).toBe('Някои размери вече не са в менюто, затова извадихме тези кейк попс от кутията ти.');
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
    const part = boxOf(12, ...times(R, 3), ...times(L, 4));
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(stepBarName('fill', part, en, 'en')).toBe('Step 1: Fill it, 7 of 12');
    expect(stepBarName('done', full, en, 'en')).toBe('Step 2: Your box, €31.60');
    expect(stepBarName('fill', part, bg, 'bg')).toBe('Стъпка 1: Напълни, 7 от 12');
    expect(stepBarName('done', full, bg, 'bg')).toBe('Стъпка 2: Твоята кутия, 31,60\u00a0€');
  });

  test('a box price with a stand-in in it says so', () => {
    const full = boxOf(6, ...times(R, 5), large(R));
    expect(stepBarName('done', full, en, 'en')).toBe('Step 2: Your box, €18.60 (includes sample prices)');
    expect(stepBarName('done', full, bg, 'bg')).toBe('Стъпка 2: Твоята кутия, 18,60\u00a0€ (с примерни цени)');
  });

  test('"Your box" before the box is full has no price', () => {
    expect(stepBarName('done', boxOf(12, R), en, 'en')).toBe('Step 2: Your box');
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

  test('pop sizes: names and prices, the stand-ins marked', () => {
    expect(en.box.popSizes).toEqual({
      mini: { label: 'Mini', one: 'Mini', many: 'Mini' },
      classic: { label: 'Classic', one: 'Classic', many: 'Classic' },
      large: { label: 'Large', one: 'Large', many: 'Large' },
    });
    // bg: a size on its own is a label in the singular (a size row names one kind of pop); in a sentence it is lower case and
    // agrees with the number
    expect(bg.box.popSizes).toEqual({
      mini: { label: 'Мини', one: 'мини', many: 'мини' },
      classic: { label: 'Класически', one: 'класически', many: 'класически' },
      large: { label: 'Голям', one: 'голям', many: 'големи' },
    });
    expect(popPriceText(R, 'mini', 'en')).toEqual({ price: '€2.20', sample: true });
    expect(popPriceText(R, 'classic', 'en')).toEqual({ price: '€2.90', sample: false });
    expect(popPriceText(L, 'large', 'bg')).toEqual({ price: '3,70\u00a0€', sample: true });
  });

  test('a flavour’s button, its line when closed, and its group of pop sizes', () => {
    const counts = popCounts(boxOf(12, R, large(R), R, L));
    expect(flavourButtonName(R, counts.raspberry, en)).toBe('Raspberry, 3 in the box');
    expect(flavourButtonName(B, counts.blueberry, en)).toBe('Blueberry');
    expect(flavourButtonName(R, counts.raspberry, bg)).toBe('Малина, 3 в кутията');
    expect(sizeCountLine(counts.raspberry, en)).toBe('2 Classic · 1 Large');
    expect(sizeCountLine(counts.raspberry, bg)).toBe('2 класически · 1 голям');
    expect(sizeCountLine(popCounts(boxOf(12, large(R), large(R))).raspberry, bg)).toBe('2 големи');
    expect(sizeCountLine(counts.blueberry, en)).toBeNull();
    expect(sizesGroupLabel(R, en)).toBe('Raspberry sizes');
    expect(sizesGroupLabel(R, bg)).toBe('Размери – Малина');
  });

  test('− and +', () => {
    expect(addLabel(R, 'mini', en)).toBe('Add a Mini Raspberry');
    expect(takeOutLabel(R, 'large', en)).toBe('Take out a Large Raspberry');
    expect(addLabel(R, 'classic', bg)).toBe('Добави класически кейк поп Малина');
    expect(addLabel(R, 'large', bg)).toBe('Добави голям кейк поп Малина');
    expect(takeOutLabel(R, 'mini', bg)).toBe('Извади мини кейк поп Малина');
  });

  test('the bottom button', () => {
    expect(toGoLabel(boxOf(12, ...times(R, 7)), en)).toBe('5 more pops to go');
    expect(toGoLabel(boxOf(12, ...times(R, 11)), en)).toBe('1 more pop to go');
    expect(toGoLabel(boxOf(12, ...times(R, 7)), bg)).toBe('Още 5 до пълна кутия');
    expect(toGoLabel(boxOf(12, ...times(R, 11)), bg)).toBe('Още 1 до пълна кутия');
    expect(toGoLabel(boxOf(6, ...times(R, 6)), en)).toBe('See your box');
    expect(toGoLabel(boxOf(6, ...times(R, 6)), bg)).toBe('Виж кутията си');
  });

  test('the shortcuts', () => {
    expect([en.box.shortcuts.fillRest, en.box.shortcuts.mixRest, en.box.shortcuts.clear]).toEqual([
      'Fill with…',
      'Mix evenly',
      'Clear',
    ]);
    // bg short enough for a third of the row at 360px; Mix's name keeps the full meaning
    expect([bg.box.shortcuts.fillRest, bg.box.shortcuts.mixRest, bg.box.shortcuts.clear]).toEqual(['Допълни…', 'Смеси', 'Изпразни']);
    expect([en.box.shortcuts.mixRestName, bg.box.shortcuts.mixRestName]).toEqual(['Mix evenly', 'Смеси останалите поравно']);
  });

  test('the price flash', () => {
    expect(priceFlash(290, 'en')).toBe('+€2.90');
    expect(priceFlash(-250, 'en')).toBe('−€2.50');
    expect(priceFlash(1450, 'en')).toBe('+€14.50');
    expect(priceFlash(290, 'bg')).toBe('+2,90\u00a0€');
    expect(priceFlash(-250, 'bg')).toBe('−2,50\u00a0€');
    expect(priceFlash(0, 'en')).toBeNull();
  });

  test('the price note follows the price mode and the VAT switch', () => {
    expect(priceNoteText('sample', en)).toBe('Sample prices, not real');
    expect(priceNoteText('sample', bg)).toBe('Примерни цени, не са истински');
    expect(priceNoteText('live', en, true)).toBe('Prices include VAT. Delivery is extra, priced when you order.');
    expect(priceNoteText('live', bg, true)).toBe('Цените са крайни, с включен ДДС. Доставката се доплаща.');
    expect(priceNoteText('live', en, false)).toBe('Final prices. Delivery is extra, priced when you order.');
    expect(priceNoteText('live', bg, false)).toBe('Цените са крайни. Доставката се доплаща.');
    expect(priceNoteText('hidden', en)).toBeNull();
  });

  test('without scripts', () => {
    expect(en.box.sizesLine).toBe('A box holds any even number of cake pops from 6 to\u00a024, in any mix of flavours and sizes.');
    expect(en.box.noScript).toBe('Turn on JavaScript to fill your box here, or call us and we’ll put it together.');
    expect(bg.box.noScript).toBe('Включи JavaScript, за да напълниш кутията тук, или ни се обади и ще я подредим заедно.');
  });
});

test.describe('the privacy paragraph follows the order channels', () => {
  test('both channels: #24’s paragraph', () => {
    expect(channelsPrivacyParagraph(en, 'en')).toBe(
      'If you call us or send us your box on Viber or WhatsApp, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price, your date and how you’d like to get your order. We use it the same way. Viber (Rakuten Viber) and WhatsApp (Meta) carry those conversations under their own privacy policies.',
    );
    expect(channelsPrivacyParagraph(bg, 'bg')).toBe(
      'Ако ни се обадиш или ни изпратиш кутията си във Viber или WhatsApp, получаваме телефонния ти номер, името ти в приложението и това, което ни изпратиш: вкусовете, цената, датата и как искаш да получиш поръчката. Използваме ги по същия начин. Viber (Rakuten Viber) и WhatsApp (Meta) пренасят тези разговори според собствените си политики за поверителност.',
    );
  });

  test('one channel left', () => {
    expect(channelsPrivacyParagraph(en, 'en', whatsappOnly)).toBe(
      'If you call us or send us your box on WhatsApp, we receive your phone number, your name as it shows in the app, and what you send: the flavours, the price, your date and how you’d like to get your order. We use it the same way. WhatsApp (Meta) carries those conversations under its own privacy policy.',
    );
    expect(channelsPrivacyParagraph(bg, 'bg', whatsappOnly)).toBe(
      'Ако ни се обадиш или ни изпратиш кутията си в WhatsApp, получаваме телефонния ти номер, името ти в приложението и това, което ни изпратиш: вкусовете, цената, датата и как искаш да получиш поръчката. Използваме ги по същия начин. WhatsApp (Meta) пренася тези разговори според собствената си политика за поверителност.',
    );
  });
});

test('the dictionaries are the ones the site uses', () => {
  expect(getDictionary('en')).toBe(enDictionary);
  expect(getDictionary('bg')).toBe(bgDictionary);
});
