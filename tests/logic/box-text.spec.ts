import { expect, test } from '@playwright/test';
import { bg as bgDictionary } from '../../dictionaries/bg';
import { en as enDictionary } from '../../dictionaries/en';
import { flavourIds, getDictionary, type FlavourId } from '../../dictionaries';
import {
  addPop,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  mixRest,
  sizeUpAndAdd,
  takeOutFlavour,
  type Box,
  type BoxSize,
} from '../../lib/box';
import {
  addLabel,
  boxFullNote,
  boxLabel,
  boxSummary,
  channelsPrivacyParagraph,
  clearNote,
  didntOpenNote,
  fillLastLabel,
  fillRestMessage,
  flavourRowPrice,
  mixRestMessage,
  offMenuLine,
  popMessage,
  priceFlash,
  priceNoteText,
  sizeCard,
  sizeDownNote,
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
} from '../../lib/box-text';
import { ORDER_CHANNELS } from '../../lib/site';

/*
 * Every string of Create your box, en and bg (#27's table, #24's box summary, #29's lines, and the build spec's own table and
 * rulings). Each expected string is typed out from those tickets, with #23's placeholder prices worked out by hand (€2.50, and €2.90
 * for Raspberry and Salted caramel). Notes: en uses the site's typographic apostrophe (’), as dictionaries/en.ts does; bg money
 * has a no-break space before € (written \u00a0 here); flavour names keep the dictionary's no-break spaces except in the summary.
 */
const en = getDictionary('en');
const bg = getDictionary('bg');
const R: FlavourId = 'raspberry';
const B: FlavourId = 'blueberry';
const C: FlavourId = 'caramel';
const V: FlavourId = 'vanilla';
const L: FlavourId = 'lemon';
const times = (flavour: FlavourId, n: number): FlavourId[] => Array<FlavourId>(n).fill(flavour);
function boxOf(size: BoxSize, ...pops: FlavourId[]): Box {
  return pops.reduce((box, flavour) => addPop(box, flavour).box, emptyBox(size));
}
const viberOnly = ORDER_CHANNELS.filter((channel) => channel.id === 'viber');
const whatsappOnly = ORDER_CHANNELS.filter((channel) => channel.id === 'whatsapp');

test.describe('box summary', () => {
  const box = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));

  test('en, flavour-guide order, VAT included', () => {
    expect(boxSummary(box, en, 'en')).toBe(
      'Hello Pops and Love! I’d like this box:\n' +
        '\n' +
        'Box of 12 cake pops\n' +
        '4 × Raspberry\n' +
        '4 × Vanilla bean\n' +
        '4 × Lemon\n' +
        'Price: €31.60, VAT included\n' +
        '\n' +
        'Date: \n' +
        'Collect or delivery: ',
    );
  });

  test('bg, flavour-guide order, VAT included', () => {
    expect(boxSummary(box, bg, 'bg')).toBe(
      'Здравейте! Искам тази кутия от Pops and Love:\n' +
        '\n' +
        'Кутия с 12 броя кейк попс\n' +
        '4 × Малина\n' +
        '4 × Ванилия\n' +
        '4 × Лимон\n' +
        'Цена: 31,60\u00a0€, с включен ДДС\n' +
        '\n' +
        'Дата: \n' +
        'Вземане или доставка: ',
    );
  });

  test('no-break spaces in flavour names become plain spaces; zeros are skipped', () => {
    const mixed = boxOf(6, 'strawberry', 'strawberry', C, C, C, C);
    expect(boxSummary(mixed, en, 'en')?.split('\n').slice(3, 5)).toEqual(['4 × Salted caramel', '2 × Strawberry & cream']);
    expect(boxSummary(mixed, bg, 'bg')?.split('\n').slice(3, 5)).toEqual(['4 × Солен карамел', '2 × Ягода със сметана']);
    expect(boxSummary(mixed, en, 'en')).not.toContain('\u00a0');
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
    expect(boxLabel(box, en)).toBe('Box of 12: 3 Raspberry, 2 Lemon, 7 empty');
  });
  test('bg', () => {
    expect(boxLabel(box, bg)).toBe('Кутия с 12 броя: 3 Малина, 2 Лимон, 7 празни');
  });
  test('a full box has no "empty" part; flavours in guide order', () => {
    const full = boxOf(6, L, L, L, R, R, R);
    expect(boxLabel(full, en)).toBe('Box of 6: 3 Raspberry, 3 Lemon');
    expect(boxLabel(full, bg)).toBe('Кутия с 6 броя: 3 Малина, 3 Лимон');
  });
  test('an empty box', () => {
    expect(boxLabel(emptyBox(6), en)).toBe('Box of 6: 6 empty');
    expect(boxLabel(emptyBox(6), bg)).toBe('Кутия с 6 броя: 6 празни');
  });
  test('one empty slot', () => {
    expect(boxLabel(boxOf(6, R, R, R, R, R), en)).toBe('Box of 6: 5 Raspberry, 1 empty');
    expect(boxLabel(boxOf(6, R, R, R, R, R), bg)).toBe('Кутия с 6 броя: 5 Малина, 1 празно');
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
  test('empty: the size card’s text (spec ruling 7)', () => {
    expect(tally(emptyBox(12), en, 'en')).toBe('Box of 12 · from €30.00');
    expect(tally(emptyBox(12), bg, 'bg')).toBe('Кутия с 12 броя · от 30,00\u00a0€');
  });
  test('in parts, the money cut out for the display face', () => {
    expect(tallyParts(emptyBox(12), en, 'en')).toEqual({ before: 'Box of 12 · from ', price: '€30.00', after: '' });
    const eight = tallyParts(boxOf(12, ...times(R, 3), ...times(L, 5)), bg, 'bg');
    expect([eight.price, eight.before + eight.price + eight.after]).toEqual(['21,20 €', tally(boxOf(12, ...times(R, 3), ...times(L, 5)), bg, 'bg')]);
    expect(tallyParts(boxOf(6, ...times(L, 6)), en, 'en')).toEqual({ before: '6 of 6 · ', price: '€15.00', after: ' box price' });
  });
});

test.describe('step bar detail', () => {
  test('the size, the count, the box price; nothing without a box or before it is full', () => {
    const part = boxOf(12, ...times(R, 7));
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(stepBarDetail(1, null, 'en')).toBeNull();
    expect(stepBarDetail(1, part, 'en')).toBe('12');
    expect(stepBarDetail(2, part, 'en')).toBe('7/12');
    expect(stepBarDetail(3, part, 'en')).toBeNull();
    expect(stepBarDetail(3, full, 'en')).toBe('€31.60');
    expect(stepBarDetail(3, full, 'bg')).toBe('31,60 €');
  });
});

test.describe('live region: adding and taking out', () => {
  test('add or take out', () => {
    const box = boxOf(12, ...times(L, 5), R, R, R);
    expect(popMessage(box, R, en, 'en')).toBe('Raspberry: 3 in the box. 8 of 12, €21.20 so far.');
    expect(popMessage(box, R, bg, 'bg')).toBe('Малина: 3 в кутията. 8 от 12 – 21,20\u00a0€ досега.');
  });

  test('last of a flavour out', () => {
    const box = takeOutFlavour(boxOf(12, R, C, C, ...times(L, 5)), R);
    expect(popMessage(box, R, en, 'en')).toBe('Raspberry: none in the box. 7 of 12, €18.30 so far.');
    expect(popMessage(box, R, bg, 'bg')).toBe('Малина: няма в кутията. 7 от 12 – 18,30\u00a0€ досега.');
  });

  test('box just became full', () => {
    const box = boxOf(12, C, ...times(L, 8), R, R, R);
    expect(popMessage(box, R, en, 'en')).toBe('Raspberry: 3 in the box. Your box is full: 12 of 12, box price €31.60.');
    expect(popMessage(box, R, bg, 'bg')).toBe('Малина: 3 в кутията. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.');
  });

  test('last pop out', () => {
    const box = takeOutFlavour(boxOf(12, R), R);
    expect(popMessage(box, R, en, 'en')).toBe('Raspberry: none in the box. Your box is empty.');
    expect(popMessage(box, R, bg, 'bg')).toBe('Малина: няма в кутията. Кутията е празна.');
  });
});

test.describe('box-full note', () => {
  test('on a 12: offers a box of 24', () => {
    const box = boxOf(12, ...times(R, 12));
    expect(boxFullNote(box, L, en)).toBe('Your box is full. Take a pop out to add Lemon, or make it a box of 24.');
    expect(boxFullNote(box, L, bg)).toBe('Кутията е пълна. Извади един кейк поп, за да добавиш Лимон, или я направи с 24 броя.');
  });
  test('on a 6: offers a box of 12', () => {
    const box = boxOf(6, ...times(R, 6));
    expect(boxFullNote(box, L, en)).toBe('Your box is full. Take a pop out to add Lemon, or make it a box of 12.');
  });
  test('on a 24: only "take a pop out"', () => {
    const box = boxOf(24, ...times(R, 24));
    expect(boxFullNote(box, L, en)).toBe('Your box is full. Take a pop out to add Lemon.');
    expect(boxFullNote(box, L, bg)).toBe('Кутията е пълна. Извади един кейк поп, за да добавиш Лимон.');
  });
  test('its button, and what is said after it', () => {
    expect(sizeUpButton(24, en)).toBe('Make it a box of 24');
    expect(sizeUpButton(24, bg)).toBe('Направи я с 24 броя');
    const after = sizeUpAndAdd(boxOf(12, ...times(R, 3), ...times(V, 9)), L) as Box;
    expect(sizeUpMessage(after, L, en, 'en')).toBe('Now a box of 24. Lemon: 1 in the box. 13 of 24, €33.70 so far.');
    expect(sizeUpMessage(after, L, bg, 'bg')).toBe('Вече е кутия с 24 броя. Лимон: 1 в кутията. 13 от 24 – 33,70\u00a0€ досега.');
  });
});

test.describe('shortcuts', () => {
  const before = boxOf(12, ...times(R, 4), ...times(V, 3));

  test('the chooser’s label', () => {
    expect(fillLastLabel(before, en)).toBe('Fill the last 5 with');
    expect(fillLastLabel(before, bg)).toBe('Напълни последните 5 с');
  });

  test('Fill the rest', () => {
    const after = fillRest(before, L).box;
    expect(fillRestMessage(before, after, L, en, 'en')).toBe('The last 5 are Lemon. Your box is full: 12 of 12, box price €31.60.');
    expect(fillRestMessage(before, after, L, bg, 'bg')).toBe(
      'Последните 5 са Лимон. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
  });

  test('Mix the rest evenly', () => {
    const part = boxOf(12, R, R, R, L, L, L, L); // the mix adds Blueberry, caramel, Strawberry, Vanilla, Blueberry: €12.90
    const after = mixRest(part).box;
    expect(mixRestMessage(part, after, en, 'en')).toBe(
      'The last 5 are mixed evenly. Your box is full: 12 of 12, box price €31.60.',
    );
    expect(mixRestMessage(part, after, bg, 'bg')).toBe(
      'Последните 5 са смесени поравно. Кутията е пълна: 12 от 12, цена на кутията 31,60\u00a0€.',
    );
  });

  test('one empty slot left (spec gap: singular wording)', () => {
    const eleven = boxOf(12, ...times(R, 11));
    expect(fillLastLabel(eleven, en)).toBe('Fill the last one with');
    expect(fillLastLabel(eleven, bg)).toBe('Напълни последното място с');
    const filled = fillRest(eleven, L).box;
    expect(fillRestMessage(eleven, filled, L, en, 'en')).toBe('The last one is Lemon. Your box is full: 12 of 12, box price €34.40.');
    expect(fillRestMessage(eleven, filled, L, bg, 'bg')).toBe(
      'Последният е Лимон. Кутията е пълна: 12 от 12, цена на кутията 34,40\u00a0€.',
    );
    // Mix with one slot left gives it the flavour with the fewest (Blueberry), and says which
    const mixed = mixRest(eleven).box;
    expect(mixRestMessage(eleven, mixed, en, 'en')).toBe('The last one is Blueberry. Your box is full: 12 of 12, box price €34.40.');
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
    expect(fillRestMessage(full, full, L, en, 'en')).toBeNull();
    expect(mixRestMessage(full, full, en, 'en')).toBeNull();
    expect(clearNote(emptyBox(6), en)).toBeNull();
  });

  test('Undo of Clear: full, and the "so far" variant', () => {
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(undoMessage('clear', clearBox(full).undo, en, 'en')).toBe('Back as it was. 12 of 12, box price €31.60.');
    expect(undoMessage('clear', clearBox(full).undo, bg, 'bg')).toBe('Всичко е както преди. 12 от 12 – цена на кутията 31,60\u00a0€.');
    const part = boxOf(12, C, C, ...times(L, 5));
    expect(undoMessage('clear', part, en, 'en')).toBe('Back as it was. 7 of 12, €18.30 so far.');
    expect(undoMessage('clear', part, bg, 'bg')).toBe('Всичко е както преди. 7 от 12 – 18,30\u00a0€ досега.');
  });
});

test.describe('size changes', () => {
  test('size down, several out: per flavour, newest first', () => {
    const { removed } = changeSize(boxOf(12, R, R, B, C, 'strawberry', V, V, L, L), 6);
    expect(sizeDownNote(6, removed, en)).toBe('A box of 6 holds 6, so your newest 3 came out: 2 Lemon, 1 Vanilla bean.');
    expect(sizeDownNote(6, removed, bg)).toBe(
      'В кутия с 6 броя влизат 6, затова извадихме последните 3, които добави: 2 Лимон, 1 Ванилия.',
    );
  });

  test('size down, one out', () => {
    const { removed } = changeSize(boxOf(12, R, R, B, C, V, V, L), 6);
    expect(sizeDownNote(6, removed, en)).toBe('A box of 6 holds 6, so your newest pop came out: Lemon.');
    expect(sizeDownNote(6, removed, bg)).toBe('В кутия с 6 броя влизат 6, затова извадихме последния, който добави: Лимон.');
  });

  test('nothing out (size up, or a box that still fits): no undo note', () => {
    expect(sizeDownNote(6, [], en)).toBeNull();
    expect(sizeDownNote(6, changeSize(boxOf(12, R, L), 6).removed, bg)).toBeNull();
  });

  test('Undo of a size change', () => {
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    const { undo } = changeSize(full, 6);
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
    expect([en.box.finish.copiedSend, bg.box.finish.copiedSend]).toEqual(['Copied, paste it in the chat', 'Копирано – постави го в чата']);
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
    expect([en.box.finish.changeFlavours, en.box.finish.changeSize]).toEqual(['Change flavours', 'Change size']);
    expect([bg.box.finish.changeFlavours, bg.box.finish.changeSize]).toEqual(['Смени вкусовете', 'Смени размера']);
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

  test('ids from a saved record that name nothing, prototype keys included, are left out', () => {
    expect(offMenuLine(['constructor', '__proto__', 'toString', 'pistachio'], en, 'en')).toBeNull();
    expect(offMenuLine(['constructor', '__proto__', 'toString', 'pistachio'], bg, 'bg')).toBeNull();
    expect(offMenuLine(['constructor', 'lemon'], bg, 'bg')).toBe('Лимонът вече не е в менюто, затова го извадихме от кутията ти.');
  });
});

test.describe('steps', () => {
  test('headings', () => {
    expect(stepHeading(1, null, en)).toBe('Choose your box');
    expect(stepHeading(2, emptyBox(12), en)).toBe('Fill your box of 12');
    expect(stepHeading(3, emptyBox(12), en)).toBe('Your box of 12');
    expect(stepHeading(1, null, bg)).toBe('Избери кутия');
    expect(stepHeading(2, emptyBox(12), bg)).toBe('Напълни кутията с 12 броя');
    expect(stepHeading(3, emptyBox(12), bg)).toBe('Твоята кутия с 12 броя');
  });

  test('steps 2 and 3 need a box', () => {
    // @ts-expect-error: a step-2 heading names the box size, so it takes a box (tsc fails if this ever type-checks)
    expect(() => stepHeading(2, null, en)).toBeDefined();
  });

  test('step bar names', () => {
    const part = boxOf(12, ...times(R, 3), ...times(L, 4));
    const full = boxOf(12, ...times(R, 4), ...times(L, 4), ...times(V, 4));
    expect(stepBarName(1, part, en, 'en')).toBe('Step 1: Size, box of 12');
    expect(stepBarName(2, part, en, 'en')).toBe('Step 2: Fill it, 7 of 12');
    expect(stepBarName(3, full, en, 'en')).toBe('Step 3: Your box, €31.60');
    expect(stepBarName(1, part, bg, 'bg')).toBe('Стъпка 1: Размер, кутия с 12 броя');
    expect(stepBarName(2, part, bg, 'bg')).toBe('Стъпка 2: Напълни, 7 от 12');
    expect(stepBarName(3, full, bg, 'bg')).toBe('Стъпка 3: Твоята кутия, 31,60\u00a0€');
  });

  test('before a size is chosen', () => {
    expect(stepBarName(1, null, en, 'en')).toBe('Step 1: Size');
    expect(stepBarName(1, null, bg, 'bg')).toBe('Стъпка 1: Размер');
    expect(stepBarName(2, null, en, 'en')).toBe('Step 2: Fill it');
    expect(stepBarName(3, boxOf(12, R), en, 'en')).toBe('Step 3: Your box');
  });

  test('the visible labels and the nav label', () => {
    expect(en.box.steps.labels).toEqual(['Size', 'Fill it', 'Your box']);
    expect(bg.box.steps.labels).toEqual(['Размер', 'Напълни', 'Твоята кутия']);
    expect([en.box.steps.aria, bg.box.steps.aria]).toEqual(['Steps', 'Стъпки']);
  });
});

test.describe('step 1 and step 2 labels', () => {
  test('size cards', () => {
    expect(sizeCard(6, en, 'en')).toEqual({ name: 'Box of 6', price: 'from €15.00' });
    expect(sizeCard(24, en, 'en')).toEqual({ name: 'Box of 24', price: 'from €60.00' });
    expect(sizeCard(6, bg, 'bg')).toEqual({ name: 'Кутия с 6 броя', price: 'от 15,00\u00a0€' });
    expect([en.box.sizeGroup, bg.box.sizeGroup]).toEqual(['Box size', 'Размер на кутията']);
    expect([en.box.yourBoxTag, bg.box.yourBoxTag]).toEqual(['Your box', 'Твоята кутия']);
  });

  test('flavour rows', () => {
    expect(flavourRowPrice(R, en, 'en')).toBe('€2.90 each');
    expect(flavourRowPrice(L, bg, 'bg')).toBe('2,50\u00a0€ броят');
    expect(addLabel(R, en)).toBe('Add a Raspberry');
    expect(takeOutLabel(R, en)).toBe('Take out a Raspberry');
    expect(addLabel(R, bg)).toBe('Добави Малина');
    expect(takeOutLabel(R, bg)).toBe('Извади Малина');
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
      'Fill the rest with…',
      'Mix the rest evenly',
      'Clear',
    ]);
    expect([bg.box.shortcuts.fillRest, bg.box.shortcuts.mixRest, bg.box.shortcuts.clear]).toEqual([
      'Напълни останалите\u00a0с…',
      'Смеси останалите поравно',
      'Изпразни',
    ]);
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
