import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, boxPrice, emptyBox, priceSoFar, type Box } from '../../lib/box';
import { flavourPrices, formatPrice, fromPrice, priceMode, prices, sumFlavourPrices } from '../../lib/prices';

/*
 * The price data and its sums (#23, #31 "prices.spec.ts"). Every expected number is worked out by hand from #23's placeholders:
 * €2.50 for Vanilla bean, Lemon, Strawberry & cream and Blueberry, €2.90 for Raspberry and Salted caramel.
 */
const repeat = (flavour: FlavourId, n: number): FlavourId[] => Array<FlavourId>(n).fill(flavour);

function boxOf(size: 6 | 12 | 24, pops: FlavourId[]): Box {
  return pops.reduce((box, flavour) => addPop(box, flavour).box, emptyBox(size));
}

test.describe('box price is the sum of the flavour prices, in cents', () => {
  test('4 Raspberry + 4 Lemon + 4 Vanilla bean = 3160', () => {
    expect(sumFlavourPrices([...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)])).toBe(3160);
  });
  test('12 Lemon = 3000', () => {
    expect(sumFlavourPrices(repeat('lemon', 12))).toBe(3000);
  });
  test('6 Salted caramel = 1740', () => {
    expect(sumFlavourPrices(repeat('caramel', 6))).toBe(1740);
  });
  test('a full box carries its box price', () => {
    const box = boxOf(12, [...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)]);
    expect(boxPrice(box)).toBe(3160);
    expect(priceSoFar(box)).toBeNull();
  });
});

test.describe('from-price is size × the cheapest flavour', () => {
  test('6 → 1500, 12 → 3000, 24 → 6000, with "from"', () => {
    expect(fromPrice(6)).toEqual({ cents: 1500, exact: false });
    expect(fromPrice(12)).toEqual({ cents: 3000, exact: false });
    expect(fromPrice(24)).toEqual({ cents: 6000, exact: false });
  });
  test('with all six prices equal it is exact, so "from" drops away', () => {
    const equal = Object.fromEntries(flavourIds.map((id) => [id, { cents: 270 }])) as Record<FlavourId, { cents: number }>;
    expect(fromPrice(12, equal)).toEqual({ cents: 3240, exact: true });
  });
});

test.describe('price so far', () => {
  test('7 of 12: 3 Raspberry, 4 Lemon = 1870, and no box price yet', () => {
    const box = boxOf(12, [...repeat('raspberry', 3), ...repeat('lemon', 4)]);
    expect(priceSoFar(box)).toBe(1870);
    expect(boxPrice(box)).toBeNull();
  });
  test('an empty box has no total', () => {
    expect(priceSoFar(emptyBox(12))).toBeNull();
    expect(boxPrice(emptyBox(12))).toBeNull();
  });
});

test.describe('formatting', () => {
  test('bg puts a no-break space before €, with a decimal comma', () => {
    expect(formatPrice(3160, 'bg')).toBe('31,60\u00a0€');
    expect(formatPrice(1500, 'bg')).toBe('15,00\u00a0€');
  });
  test('en puts € first, with a decimal point', () => {
    expect(formatPrice(3160, 'en')).toBe('€31.60');
    expect(formatPrice(1500, 'en')).toBe('€15.00');
  });
});

test.describe('price mode', () => {
  const table: [boolean, string | undefined, string][] = [
    [false, 'production', 'hidden'],
    [false, 'preview', 'sample'],
    [false, undefined, 'sample'],
    [true, 'production', 'live'],
    [true, 'preview', 'live'],
    [true, undefined, 'live'],
  ];
  for (const [confirmed, env, mode] of table) {
    test(`confirmed ${confirmed}, VERCEL_ENV ${env ?? 'unset'} → ${mode}`, () => {
      expect(priceMode(confirmed, env)).toBe(mode);
    });
  }
});

test.describe('the data', () => {
  test('every flavour has a price, in whole cents', () => {
    for (const id of flavourIds) {
      expect(Number.isInteger(flavourPrices[id].cents), id).toBe(true);
      expect(flavourPrices[id].cents, id).toBeGreaterThan(0);
    }
    expect(Object.keys(flavourPrices).sort()).toEqual([...flavourIds].sort());
  });
  test('the placeholders are #23’s, marked as placeholders, and prices are not confirmed', () => {
    expect(prices.confirmed).toBe(false);
    expect(prices.vatIncluded).toBe(true);
    const expected: Record<FlavourId, number> = {
      raspberry: 290,
      blueberry: 250,
      caramel: 290,
      strawberry: 250,
      vanilla: 250,
      lemon: 250,
    };
    for (const id of flavourIds) {
      expect(flavourPrices[id], id).toEqual({ cents: expected[id], placeholder: true });
    }
  });
});
