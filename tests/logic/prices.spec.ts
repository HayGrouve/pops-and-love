import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, boxPrice, emptyBox, priceSoFar, type Box, type BoxSize } from '../../lib/box';
import { popSizes, type PopSize } from '../../lib/pop-size';
import {
  classicPrices,
  formatPrice,
  fromPrice,
  hasPlaceholder,
  popPrice,
  popPrices,
  priceMode,
  prices,
  sumPopPrices,
} from '../../lib/prices';

/*
 * The price data and its sums (#23, #31 "prices.spec.ts", and the pop sizes). Every expected number is worked out by hand: Classic
 * €2.50 for Vanilla bean, Lemon, Strawberry & cream and Blueberry, €2.90 for Raspberry and Salted caramel (the owner's); the
 * stand-ins Mini = Classic − €0.70 and Large = Classic + €1.20.
 */
const repeat = (flavour: FlavourId, n: number, size: PopSize = 'classic') => Array.from({ length: n }, () => ({ flavour, size }));

function boxOf(size: BoxSize, pops: { flavour: FlavourId; size: PopSize }[]): Box {
  return pops.reduce((box, pop) => addPop(box, pop.flavour, pop.size).box, emptyBox(size));
}

test.describe('box price is the plain sum of its pops’ prices, in cents', () => {
  test('4 Raspberry + 4 Lemon + 4 Vanilla bean, all Classic = 3160', () => {
    expect(sumPopPrices([...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)])).toBe(3160);
  });
  test('12 Lemon = 3000', () => {
    expect(sumPopPrices(repeat('lemon', 12))).toBe(3000);
  });
  test('6 Salted caramel = 1740', () => {
    expect(sumPopPrices(repeat('caramel', 6))).toBe(1740);
  });
  test('mixed pop sizes: 2 Mini Raspberry 440 + 1 Classic Lemon 250 + 3 Large Vanilla bean 1110 = 1800', () => {
    expect(sumPopPrices([...repeat('raspberry', 2, 'mini'), ...repeat('lemon', 1), ...repeat('vanilla', 3, 'large')])).toBe(1800);
  });
  test('a full box carries its box price', () => {
    const box = boxOf(12, [...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)]);
    expect(boxPrice(box)).toBe(3160);
    expect(priceSoFar(box)).toBeNull();
  });
  test('a full box of 8 in mixed sizes', () => {
    const box = boxOf(8, [...repeat('caramel', 4, 'large'), ...repeat('blueberry', 4, 'mini')]);
    expect(boxPrice(box)).toBe(4 * 410 + 4 * 180);
  });
});

test.describe('from-price is size × the cheapest of the owner’s prices (a Classic, €2.50: no stand-in sets it)', () => {
  test('6 → 1500, 12 → 3000, 24 → 6000, with "from"', () => {
    expect(fromPrice(6)).toEqual({ cents: 1500, exact: false, placeholder: false });
    expect(fromPrice(12)).toEqual({ cents: 3000, exact: false, placeholder: false });
    expect(fromPrice(24)).toEqual({ cents: 6000, exact: false, placeholder: false });
  });
  test('once the owner gives a Mini price, it is the cheapest, by itself', () => {
    const owned = Object.fromEntries(
      Object.entries(popPrices).map(([id, sizes]) => [id, { ...sizes, mini: { cents: sizes.mini.cents, placeholder: false } }]),
    ) as typeof popPrices;
    expect(fromPrice(6, owned)).toEqual({ cents: 1080, exact: false, placeholder: false });
  });
  test('with every pop the same price it is exact, so "from" drops away', () => {
    const same = { cents: 270, placeholder: false };
    const equal = Object.fromEntries(flavourIds.map((id) => [id, { mini: same, classic: same, large: same }])) as typeof popPrices;
    expect(fromPrice(12, equal)).toEqual({ cents: 3240, exact: true, placeholder: false });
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
  test('every flavour has a price in every pop size, in whole cents, Mini < Classic < Large', () => {
    expect(Object.keys(popPrices).sort()).toEqual([...flavourIds].sort());
    for (const id of flavourIds) {
      expect(Object.keys(popPrices[id]).sort(), id).toEqual([...popSizes].sort());
      for (const size of popSizes) {
        expect(Number.isInteger(popPrice(id, size).cents), `${id} ${size}`).toBe(true);
        expect(popPrice(id, size).cents, `${id} ${size}`).toBeGreaterThan(0);
      }
      expect(popPrice(id, 'mini').cents).toBeLessThan(popPrice(id, 'classic').cents);
      expect(popPrice(id, 'classic').cents).toBeLessThan(popPrice(id, 'large').cents);
    }
  });

  test('Classic is the owner’s price (#23’s figures), confirmed, VAT included', () => {
    expect(prices.confirmed).toBe(true);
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
      expect(popPrice(id, 'classic'), id).toEqual({ cents: expected[id], placeholder: false });
      expect(classicPrices[id], id).toBe(popPrices[id].classic);
    }
  });

  test('Mini and Large are stand-ins until the owner gives them: Classic − €0.70 and Classic + €1.20, marked placeholder', () => {
    for (const id of flavourIds) {
      const classic = popPrice(id, 'classic').cents;
      expect(popPrice(id, 'mini'), id).toEqual({ cents: classic - 70, placeholder: true });
      expect(popPrice(id, 'large'), id).toEqual({ cents: classic + 120, placeholder: true });
    }
    expect(hasPlaceholder([{ flavour: 'lemon', size: 'classic' }])).toBe(false);
    expect(hasPlaceholder([{ flavour: 'lemon', size: 'classic' }, { flavour: 'lemon', size: 'mini' }])).toBe(true);
  });
});
