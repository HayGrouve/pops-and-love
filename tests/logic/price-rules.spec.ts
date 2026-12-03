import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import type { BoxCharges, Rules } from '../../lib/rules';
import {
  addPop,
  boxOrder,
  boxPrice,
  boxPriceParts,
  boxSizes,
  boxSum,
  boxSummary,
  cakePopBoxRange,
  emptyBox,
  fillRest,
  flavourCounts,
  flavourOffers,
  flavoursSold,
  frozen,
  isBoxSize,
  isSold,
  loadBox,
  mixRest,
  nextSize,
  popsCents,
  popsIn,
  priceFlash,
  priceNow,
  restoredLine,
  saveBox,
  shapesOnSale,
  shapesSold,
  sizesSold,
  type Box,
  type Pop,
} from './frozen';

/* The rules an owner's answer can change: shapes not made, what a full box costs besides its pops, a smaller biggest box. Prices by hand:
   a Lemon cake pop is €2.50. */

/** No Lemon disc, no Salted caramel cake pop, no cakesicles at all */
const fewer: Rules = {
  ...frozen,
  pairs: {
    raspberry: ['cakepop', 'disc'],
    blueberry: ['cakepop', 'disc'],
    caramel: ['disc'],
    strawberry: ['cakepop', 'disc'],
    vanilla: ['cakepop', 'disc'],
    lemon: ['cakepop'],
  },
};
const charged = (charges: BoxCharges): Rules => ({ ...frozen, charges });
const box11 = () => Array.from({ length: 11 }).reduce<Box>((box) => addPop(box, 'lemon', 'cakepop').box, emptyBox(12));
const lemons = (size: (typeof boxSizes)[number]) => fillRest(emptyBox(size), 'lemon', 'cakepop');

function store(box: Box) {
  const entries = new Map<string, string>();
  const storage = {
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => void entries.set(key, value),
    removeItem: (key: string) => void entries.delete(key),
  };
  saveBox(storage, { box, furthest: 'done' }, { now: 1000, changed: true });
  return storage;
}

test('with the box included and no discounts, a box costs what its pops cost', () => {
  for (const size of boxSizes) {
    const box = mixRest(emptyBox(size), 'cakepop');
    expect(boxPriceParts(box)).toEqual({ pops: popsCents(box), box: 0, discount: 0, total: popsCents(box) });
    expect(boxPrice(box)).toBe(popsCents(box));
    expect(priceNow(box)).toBe(popsCents(box));
  }
  const box = lemons(12);
  expect(boxOrder(box, getDictionary('en'), 'en')!.charges).toEqual([]);
  expect(boxSummary(box, getDictionary('en'), 'en')).not.toMatch(/The pops|The box|Discount/);
});

test.describe('a pair that isn’t sold', () => {
  test('is in no list', () => {
    expect(shapesSold('lemon', fewer)).toEqual(['cakepop']);
    expect(shapesSold('caramel', fewer)).toEqual(['disc']);
    expect(flavoursSold('cakepop', fewer)).toEqual(flavourIds.filter((id) => id !== 'caramel'));
    expect(flavoursSold('disc', fewer)).toEqual(flavourIds.filter((id) => id !== 'lemon'));
    expect(flavoursSold('cakesicle', fewer)).toEqual([]);
    expect(shapesOnSale(fewer)).toEqual(['cakepop', 'disc']);
    expect(isSold('lemon', 'disc', fewer)).toBe(false);
    expect(isSold('lemon', 'cakepop', fewer)).toBe(true);
  });

  test('can’t get into a box: not by +, Fill or Mix', () => {
    const empty = emptyBox(6);
    expect(addPop(empty, 'lemon', 'disc', fewer)).toEqual({ box: empty, full: false });
    expect(fillRest(empty, 'lemon', 'disc', fewer)).toBe(empty);
    expect(mixRest(empty, 'cakesicle', fewer)).toBe(empty);
    expect(addPop(empty, 'lemon', 'cakepop', fewer).box.slots[0]).toEqual({ flavour: 'lemon', shape: 'cakepop' });
  });

  test('Mix shares the box between the flavours that are sold in the shape', () => {
    const mixed = mixRest(emptyBox(10), 'disc', fewer);
    expect(popsIn(mixed).every((pop) => pop.shape === 'disc')).toBe(true);
    expect(flavourCounts(mixed)).toEqual({ raspberry: 2, blueberry: 2, caramel: 2, strawberry: 2, vanilla: 2, lemon: 0 });
  });

  test('comes out of a saved box, with its own note, and the rest stays', () => {
    const disc: Pop = { flavour: 'lemon', shape: 'disc' };
    const cakePop: Pop = { flavour: 'lemon', shape: 'cakepop' };
    const box: Box = { size: 6, slots: [disc, cakePop, null, null, null, null], order: [0, 1] };
    const storage = store(box);
    const loaded = loadBox(storage, 2000, flavourIds, fewer)!;
    expect(loaded.unsold).toBe(true);
    expect(loaded.step).toBe('fill');
    expect(loaded.box.slots.slice(0, 2)).toEqual([null, { flavour: 'lemon', shape: 'cakepop' }]);
    expect(loaded.box.order).toEqual([1]);
    // written back without it: the note shows once
    expect(loadBox(storage, 2000, flavourIds, fewer)!.unsold).toBeUndefined();
  });

  test('the empty box’s price and the search offers leave it out', () => {
    // Raspberry (2.90) and the 2.50 flavours are left
    expect(cakePopBoxRange(6, fewer)).toMatchObject({ min: 1500, max: 1740 });
    const noDear = { ...fewer, pairs: { ...fewer.pairs, raspberry: ['disc'] as const } };
    expect(cakePopBoxRange(6, noDear)).toMatchObject({ min: 1500, max: 1500 });
    expect(Object.keys(flavourOffers(fewer))).toEqual(flavourIds.filter((id) => id !== 'caramel'));
  });
});

test.describe('the box’s own price and discounts', () => {
  const charges: BoxCharges = { box: 150, discounts: [{ from: 12, percent: 5 }, { from: 24, percent: 10 }] };

  test('one price for every box, or one per size', () => {
    expect(boxSum(1500, 6, charged({ box: 150, discounts: [] }))).toEqual({ pops: 1500, box: 150, discount: 0, total: 1650 });
    const bySize: BoxCharges = { box: { 6: 100, 8: 120 }, discounts: [] };
    expect(boxSum(1500, 6, charged(bySize)).total).toBe(1600);
    expect(boxSum(2000, 8, charged(bySize)).total).toBe(2120);
    expect(() => boxSum(2500, 10, charged(bySize))).toThrow('no price for a box of 10');
  });

  test('a discount counts from its size up, is off the pops only, and the best one wins', () => {
    expect(boxSum(2500, 10, charged(charges)).discount).toBe(0);
    expect(boxSum(3000, 12, charged(charges))).toEqual({ pops: 3000, box: 150, discount: 150, total: 3000 });
    expect(boxSum(6000, 24, charged(charges))).toEqual({ pops: 6000, box: 150, discount: 600, total: 5550 });
    expect(boxSum(3000, 12, charged({ box: 0, discounts: [{ from: 6, cents: 200 }, { from: 6, percent: 5 }] })).discount).toBe(200);
  });

  test('half a cent rounds up, and a discount never goes below nothing', () => {
    expect(boxSum(1010, 6, charged({ box: 0, discounts: [{ from: 6, percent: 5 }] })).discount).toBe(51); // 50.5
    expect(boxSum(1500, 6, charged({ box: 100, discounts: [{ from: 6, cents: 9999 }] }))).toMatchObject({ discount: 1500, total: 100 });
  });

  test('only a full box has them: until then, its pops', () => {
    const box = addPop(emptyBox(12), 'lemon', 'cakepop').box;
    expect(boxPrice(box, charged(charges))).toBeNull();
    expect(priceNow(box, charged(charges))).toBe(250);
    expect(boxPrice(lemons(12), charged(charges))).toBe(3000);
    expect(priceNow(lemons(12), charged(charges))).toBe(3000);
  });

  test('the price flash names a discount only as it starts, and says nothing as it stops', () => {
    const eleven = box11();
    const [en, bg] = [getDictionary('en'), getDictionary('bg')];
    const discount = charged({ box: 0, discounts: [{ from: 12, percent: 10 }] });
    // 27.50 + 2.50 − 3.00: "−€0.50" for a pop put in would puzzle
    expect(priceFlash(eleven, lemons(12), en, 'en', discount)).toEqual({ text: 'Discount −€3.00', up: true });
    expect(priceFlash(eleven, lemons(12), bg, 'bg', discount)!.text).toBe('Отстъпка −3,00\u00a0€');
    expect(priceFlash(lemons(12), eleven, en, 'en', discount)).toBeNull();
    // already there: the change in the price, as without one. 12 at 27.00, 14 at 31.50
    expect(priceFlash(lemons(14), lemons(12), en, 'en', discount)).toEqual({ text: '−€4.50', up: false });
    expect(priceFlash(lemons(12), lemons(14), en, 'en', discount)).toEqual({ text: '+€4.50', up: true });
    // the box's own price is part of the change
    expect(priceFlash(eleven, lemons(12), en, 'en', charged({ box: 100, discounts: [] }))).toEqual({ text: '+€3.50', up: true });
    // below the discount's size nothing is different
    expect(priceFlash(emptyBox(6), lemons(6), en, 'en', discount)).toEqual({ text: '+€15.00', up: true });
  });

  test('an empty box’s range is what it would cost full', () => {
    expect(cakePopBoxRange(6, charged(charges))).toMatchObject({ min: 1650, max: 1890 });
    expect(cakePopBoxRange(12, charged(charges))).toMatchObject({ min: 3000, max: 3456 });
  });

  test('the order and the message list them, so the lines add up to the total', () => {
    const box = lemons(12);
    const en = getDictionary('en');
    const order = boxOrder(box, en, 'en', charged(charges))!;
    expect(order.lines.map((line) => line.price)).toEqual(['€30.00']);
    expect(order.charges).toEqual([
      { label: 'The pops', price: '€30.00' },
      { label: 'The box', price: '€1.50' },
      { label: 'Discount', price: '−€1.50' },
    ]);
    expect(order.total).toBe('€30.00');
    expect(boxSummary(box, en, 'en', charged(charges))).toContain('The pops: €30.00\nThe box: €1.50\nDiscount: −€1.50\nPrice: €30.00, VAT included');
    expect(boxSummary(box, getDictionary('bg'), 'bg', charged(charges))).toContain('Попсовете: 30,00\u00a0€\nКутията: 1,50 €\nОтстъпка: −1,50 €');
  });
});

test.describe('a smaller biggest box', () => {
  const to18: Rules = { ...frozen, boxes: { smallest: 8, largest: 18 } };

  test('the sizes, and the next one up, stop there', () => {
    expect(sizesSold(to18)).toEqual([8, 10, 12, 14, 16, 18]);
    expect([6, 8, 18, 20].map((size) => isBoxSize(size, to18))).toEqual([false, true, true, false]);
    expect([nextSize(16, to18), nextSize(18, to18)]).toEqual([18, null]);
  });

  test('a saved box that is now too big becomes the biggest one, its newest pops out, with a note', () => {
    const storage = store(lemons(24));
    const loaded = loadBox(storage, 2000, flavourIds, to18)!;
    expect(loaded).toMatchObject({ step: 'fill', resized: { from: 24, to: 18, out: 6 } });
    expect(popsIn(loaded.box)).toHaveLength(18);
    expect(restoredLine(loaded, getDictionary('en'), 'en')).toBe(
      'We don’t sell boxes of 24 any more, so yours is now a box of 18. The newest pops came out.',
    );
    expect(restoredLine(loaded, getDictionary('bg'), 'bg')).toBe(
      'Вече нямаме кутии с\u00a024\u00a0броя, затова твоята вече е с\u00a018. Извадихме последно добавените.',
    );
    // written back in its new size: the note shows once
    const again = loadBox(storage, 2000, flavourIds, to18)!;
    expect(again.resized).toBeUndefined();
    expect(again.box).toEqual(loaded.box);
  });

  test('nothing comes out when every pop fits; a box now too small grows', () => {
    const few = addPop(emptyBox(24), 'lemon', 'disc').box;
    const loaded = loadBox(store(few), 2000, flavourIds, to18)!;
    expect(loaded).toMatchObject({ box: { size: 18, order: [0] }, resized: { from: 24, to: 18, out: 0 } });
    expect(restoredLine(loaded, getDictionary('en'), 'en')).toBe('We don’t sell boxes of 24 any more, so yours is now a box of 18.');
    expect(loadBox(store(lemons(6)), 2000, flavourIds, to18)).toMatchObject({ box: { size: 8 }, resized: { from: 6, to: 8, out: 0 } });
  });

  test('several reasons are all said', () => {
    const box: Box = { size: 24, slots: Array(24).fill(null).fill({ flavour: 'lemon', shape: 'disc' }, 0, 1), order: [0] };
    const both = loadBox(store(box), 2000, flavourIds, { ...fewer, boxes: to18.boxes })!;
    expect(restoredLine(both, getDictionary('en'), 'en')).toBe(
      `${getDictionary('en').box.offMenu.pairs} We don’t sell boxes of 24 any more, so yours is now a box of 18.`,
    );
  });
});
