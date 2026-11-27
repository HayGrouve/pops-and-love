import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, boxPrice, emptyBox, priceSoFar, type Box, type BoxSize } from '../../lib/box';
import { popSizes, type PopSize } from '../../lib/pop-size';
import {
  classicPrices,
  formatPrice,
  classicBoxRange,
  formatPriceRange,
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

test.describe('an empty box’s price: the range of an all-Classic box, every pop the cheapest flavour’s to every pop the dearest’s', () => {
  test('6 → €15.00–17.40, 12 → €30.00–34.80, 24 → €60.00–69.60; the owner’s, not a sample', () => {
    expect(classicBoxRange(6)).toEqual({ min: 1500, max: 1740, placeholder: false });
    expect(classicBoxRange(12)).toEqual({ min: 3000, max: 3480, placeholder: false });
    expect(classicBoxRange(24)).toEqual({ min: 6000, max: 6960, placeholder: false });
  });
  test('always Classic, even once a cheaper Mini price is the owner’s', () => {
    const owned = Object.fromEntries(
      Object.entries(popPrices).map(([id, sizes]) => [id, { ...sizes, mini: { cents: sizes.mini.cents, placeholder: false } }]),
    ) as typeof popPrices;
    expect(classicBoxRange(6, owned)).toEqual({ min: 1500, max: 1740, placeholder: false });
  });
  test('every Classic the same price: one price; a stand-in Classic is marked a sample', () => {
    const same = { cents: 270, placeholder: true };
    const table = Object.fromEntries(flavourIds.map((id) => [id, { mini: same, classic: same, large: same }])) as typeof popPrices;
    expect(classicBoxRange(12, table)).toEqual({ min: 3240, max: 3240, placeholder: true });
    expect(formatPriceRange(3240, 3240, 'en')).toBe('€32.40');
  });
  test('the range in the locale’s own format: the two numbers, an unspaced dash, the currency where the locale puts it', () => {
    expect(formatPriceRange(1500, 1740, 'en')).toBe('€15.00–17.40');
    expect(formatPriceRange(1500, 1740, 'bg')).toBe('15,00–17,40\u00a0€');
    expect(formatPriceRange(6000, 6960, 'en')).toBe('€60.00–69.60');
  });

  test('either order gives the lower first; a negative end is no price range', () => {
    expect(formatPriceRange(1740, 1500, 'en')).toBe('€15.00–17.40');
    expect(() => formatPriceRange(-100, 1500, 'en')).toThrow(RangeError);
  });

  test('the same text without Intl.NumberFormat.prototype.formatRange (Firefox before 116 has none)', () => {
    const proto = Intl.NumberFormat.prototype as { formatRange?: unknown };
    const had = Object.getOwnPropertyDescriptor(proto, 'formatRange');
    Object.defineProperty(proto, 'formatRange', {
      configurable: true,
      value: () => {
        throw new TypeError('formatRange is not a function');
      },
    });
    try {
      expect(formatPriceRange(1700, 1940, 'en')).toBe('€17.00–19.40');
      expect(formatPriceRange(1700, 1940, 'bg')).toBe('17,00–19,40\u00a0€');
      expect(formatPriceRange(1500, 1500, 'bg')).toBe('15,00\u00a0€');
    } finally {
      if (had) Object.defineProperty(proto, 'formatRange', had);
      else delete proto.formatRange;
    }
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
