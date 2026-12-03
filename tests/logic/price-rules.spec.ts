import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import {
  addPop,
  boxPrice,
  boxPriceParts,
  boxSizes,
  emptyBox,
  fillRest,
  flavourCounts,
  mixRest,
  popsCents,
  popsIn,
  priceNow,
  type Box,
  type Pop,
} from '../../lib/box';
import { loadBox, saveBox } from '../../lib/box-storage';
import { boxOrder, boxSummary } from '../../lib/box-text';
import {
  boxCharges,
  boxSum,
  cakePopBoxRange,
  flavoursSold,
  notSold,
  popPrice,
  popPrices,
  shapesOnSale,
  shapesSold,
  sumPopPrices,
  type BoxCharges,
  type PriceTable,
} from '../../lib/prices';
import { flavourOffers } from '../../lib/seo';

/* A pair the bakery doesn't make, and what a full box costs besides its pops. Prices by hand: a Lemon cake pop is €2.50. */

/** No Lemon disc, no Salted caramel cake pop, no cakesicles at all */
const table: PriceTable = {
  ...popPrices,
  lemon: { ...popPrices.lemon, disc: notSold },
  caramel: { ...popPrices.caramel, cakepop: notSold },
};
for (const id of flavourIds) table[id] = { ...table[id], cakesicle: notSold };
const lemons = (size: (typeof boxSizes)[number]) => fillRest(emptyBox(size), 'lemon', 'cakepop');

test.describe('today', () => {
  test('the box is included and there are no discounts: a box costs what its pops cost', () => {
    expect(boxCharges).toEqual({ box: 0, discounts: [] });
    for (const size of boxSizes) {
      const box = mixRest(emptyBox(size), 'cakepop');
      expect(boxPriceParts(box)).toEqual({ pops: popsCents(box), box: 0, discount: 0, total: popsCents(box) });
      expect(boxPrice(box)).toBe(popsCents(box));
      expect(priceNow(box)).toBe(popsCents(box));
    }
    const box = lemons(12);
    expect(boxOrder(box, getDictionary('en'), 'en')!.charges).toEqual([]);
    expect(boxSummary(box, getDictionary('en'), 'en')).not.toMatch(/The box|Discount/);
  });
});

test.describe('a pair that isn’t sold', () => {
  test('is in no list, and has no price', () => {
    expect(shapesSold('lemon', table)).toEqual(['cakepop']);
    expect(shapesSold('caramel', table)).toEqual(['disc']);
    expect(flavoursSold('cakepop', table)).toEqual(flavourIds.filter((id) => id !== 'caramel'));
    expect(flavoursSold('disc', table)).toEqual(flavourIds.filter((id) => id !== 'lemon'));
    expect(flavoursSold('cakesicle', table)).toEqual([]);
    expect(shapesOnSale(table)).toEqual(['cakepop', 'disc']);
    expect(() => popPrice('lemon', 'disc', table)).toThrow('not sold: lemon disc');
    expect(() => sumPopPrices([{ flavour: 'lemon', shape: 'disc' }], table)).toThrow(RangeError);
  });

  test('can’t get into a box: not by +, Fill or Mix', () => {
    const empty = emptyBox(6);
    expect(addPop(empty, 'lemon', 'disc', table)).toEqual({ box: empty, full: false });
    expect(fillRest(empty, 'lemon', 'disc', table)).toBe(empty);
    expect(mixRest(empty, 'cakesicle', table)).toBe(empty);
    expect(addPop(empty, 'lemon', 'cakepop', table).box.slots[0]).toEqual({ flavour: 'lemon', shape: 'cakepop' });
  });

  test('Mix shares the box between the flavours that are sold in the shape', () => {
    const mixed = mixRest(emptyBox(10), 'disc', table);
    expect(popsIn(mixed).every((pop) => pop.shape === 'disc')).toBe(true);
    expect(flavourCounts(mixed)).toEqual({ raspberry: 2, blueberry: 2, caramel: 2, strawberry: 2, vanilla: 2, lemon: 0 });
  });

  test('comes out of a saved box, with its own note, and the rest stays', () => {
    const entries = new Map<string, string>();
    const storage = {
      getItem: (key: string) => entries.get(key) ?? null,
      setItem: (key: string, value: string) => void entries.set(key, value),
      removeItem: (key: string) => void entries.delete(key),
    };
    const disc: Pop = { flavour: 'lemon', shape: 'disc' };
    const cakePop: Pop = { flavour: 'lemon', shape: 'cakepop' };
    const box: Box = { size: 6, slots: [disc, cakePop, null, null, null, null], order: [0, 1] };
    saveBox(storage, { box, furthest: 'done' }, { now: 1000, changed: true });
    const loaded = loadBox(storage, 2000, flavourIds, table)!;
    expect(loaded.unsold).toBe(true);
    expect(loaded.step).toBe('fill');
    expect(loaded.box.slots.slice(0, 2)).toEqual([null, { flavour: 'lemon', shape: 'cakepop' }]);
    expect(loaded.box.order).toEqual([1]);
    // written back without it: the note shows once
    expect(loadBox(storage, 2000, flavourIds, table)!.unsold).toBeUndefined();
  });

  test('the empty box’s price and the search offers leave it out', () => {
    // Raspberry (2.90) and the 2.50 flavours are left
    expect(cakePopBoxRange(6, table)).toMatchObject({ min: 1500, max: 1740 });
    const noDear = { ...table, raspberry: { ...table.raspberry, cakepop: notSold } };
    expect(cakePopBoxRange(6, noDear)).toMatchObject({ min: 1500, max: 1500 });
    const offers = flavourOffers('live', { ...Object.fromEntries(flavourIds.map((id) => [id, { cents: 250 }])), lemon: null } as never)!;
    expect(Object.keys(offers)).toEqual(flavourIds.filter((id) => id !== 'lemon'));
  });
});

test.describe('the box’s own price and discounts', () => {
  const charges: BoxCharges = { box: 150, discounts: [{ from: 12, percent: 5 }, { from: 24, percent: 10 }] };

  test('one price for every box, or one per size', () => {
    expect(boxSum(1500, 6, { box: 150, discounts: [] })).toEqual({ pops: 1500, box: 150, discount: 0, total: 1650 });
    const bySize: BoxCharges = { box: { 6: 100, 8: 120 }, discounts: [] };
    expect(boxSum(1500, 6, bySize).total).toBe(1600);
    expect(boxSum(2000, 8, bySize).total).toBe(2120);
    expect(() => boxSum(2500, 10, bySize)).toThrow('no price for a box of 10');
  });

  test('a discount counts from its size up, is off the pops only, and the best one wins', () => {
    expect(boxSum(2500, 10, charges).discount).toBe(0);
    expect(boxSum(3000, 12, charges)).toEqual({ pops: 3000, box: 150, discount: 150, total: 3000 });
    expect(boxSum(6000, 24, charges)).toEqual({ pops: 6000, box: 150, discount: 600, total: 5550 });
    expect(boxSum(3000, 12, { box: 0, discounts: [{ from: 6, cents: 200 }, { from: 6, percent: 5 }] }).discount).toBe(200);
  });

  test('half a cent rounds up, and a discount never goes below nothing', () => {
    expect(boxSum(1010, 6, { box: 0, discounts: [{ from: 6, percent: 5 }] }).discount).toBe(51); // 50.5
    expect(boxSum(1500, 6, { box: 100, discounts: [{ from: 6, cents: 9999 }] })).toMatchObject({ discount: 1500, total: 100 });
  });

  test('only a full box has them: until then, its pops', () => {
    const box = addPop(emptyBox(12), 'lemon', 'cakepop').box;
    expect(boxPrice(box, charges)).toBeNull();
    expect(priceNow(box, charges)).toBe(250);
    expect(boxPrice(lemons(12), charges)).toBe(3000);
    expect(priceNow(lemons(12), charges)).toBe(3000);
  });

  test('an empty box’s range is what it would cost full', () => {
    expect(cakePopBoxRange(6, popPrices, charges)).toMatchObject({ min: 1650, max: 1890 });
    expect(cakePopBoxRange(12, popPrices, charges)).toMatchObject({ min: 3000, max: 3456 });
  });

  test('the order and the message list them, so the lines add up to the total', () => {
    const box = lemons(12);
    const en = getDictionary('en');
    const order = boxOrder(box, en, 'en', true, charges)!;
    expect(order.lines.map((line) => line.price)).toEqual(['€30.00']);
    expect(order.charges).toEqual([
      { label: 'The box', price: '€1.50' },
      { label: 'Discount', price: '−€1.50' },
    ]);
    expect(order.total).toBe('€30.00');
    expect(boxSummary(box, en, 'en', true, charges)).toContain('The box: €1.50\nDiscount: −€1.50\nPrice: €30.00, VAT included');
    expect(boxSummary(box, getDictionary('bg'), 'bg', true, charges)).toContain('Кутията: 1,50 €\nОтстъпка: −1,50 €');
  });
});
