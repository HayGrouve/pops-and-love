import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, boxPrice, emptyBox, priceSoFar, type Box, type BoxSize } from '../../lib/box';
import { popShapes, type PopShape } from '../../lib/pop-shape';
import {
  cakePopPrices,
  formatPrice,
  cakePopBoxRange,
  formatPriceRange,
  hasPlaceholder,
  popPrice,
  popPrices,
  priceMode,
  prices,
  sumPopPrices,
} from '../../lib/prices';

/*
 * The price data and its sums (#23, #31 "prices.spec.ts", and the pop shapes, #53). Every expected number is worked out by hand:
 * the cake pop €2.50 for Vanilla bean, Lemon, Strawberry & cream and Blueberry, €2.90 for Raspberry and Salted caramel (the
 * owner's); the stand-ins disc = cake pop + €0.60 and cakesicle = cake pop + €1.20.
 */
const repeat = (flavour: FlavourId, n: number, shape: PopShape = 'cakepop') => Array.from({ length: n }, () => ({ flavour, shape }));

function boxOf(size: BoxSize, pops: { flavour: FlavourId; shape: PopShape }[]): Box {
  return pops.reduce((box, pop) => addPop(box, pop.flavour, pop.shape).box, emptyBox(size));
}

test.describe('box price is the plain sum of its pops’ prices, in cents', () => {
  test('4 Raspberry + 4 Lemon + 4 Vanilla bean, all cake pops = 3160', () => {
    expect(sumPopPrices([...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)])).toBe(3160);
  });
  test('12 Lemon = 3000', () => {
    expect(sumPopPrices(repeat('lemon', 12))).toBe(3000);
  });
  test('6 Salted caramel = 1740', () => {
    expect(sumPopPrices(repeat('caramel', 6))).toBe(1740);
  });
  test('mixed pop shapes: 2 Raspberry discs 700 + 1 Lemon cake pop 250 + 3 Vanilla bean cakesicles 1110 = 2060', () => {
    expect(sumPopPrices([...repeat('raspberry', 2, 'disc'), ...repeat('lemon', 1), ...repeat('vanilla', 3, 'cakesicle')])).toBe(2060);
  });
  test('a full box carries its box price', () => {
    const box = boxOf(12, [...repeat('raspberry', 4), ...repeat('lemon', 4), ...repeat('vanilla', 4)]);
    expect(boxPrice(box)).toBe(3160);
    expect(priceSoFar(box)).toBeNull();
  });
  test('a full box of 8 in mixed shapes', () => {
    const box = boxOf(8, [...repeat('caramel', 4, 'cakesicle'), ...repeat('blueberry', 4, 'disc')]);
    expect(boxPrice(box)).toBe(4 * 410 + 4 * 310);
  });
});

test.describe('an empty box’s price: the cake pop range, every pop the cheapest flavour’s cake pop to every pop the dearest’s', () => {
  test('6 → €15.00–17.40, 12 → €30.00–34.80, 24 → €60.00–69.60; the owner’s, not a sample', () => {
    expect(cakePopBoxRange(6)).toEqual({ min: 1500, max: 1740, placeholder: false });
    expect(cakePopBoxRange(12)).toEqual({ min: 3000, max: 3480, placeholder: false });
    expect(cakePopBoxRange(24)).toEqual({ min: 6000, max: 6960, placeholder: false });
  });
  test('always the cake pop, whatever the disc and the cakesicle cost, owner’s or sample', () => {
    const cheap = { cents: 100, placeholder: false };
    const owned = Object.fromEntries(
      Object.entries(popPrices).map(([id, shapes]) => [id, { ...shapes, disc: cheap, cakesicle: cheap }]),
    ) as typeof popPrices;
    expect(cakePopBoxRange(6, owned)).toEqual({ min: 1500, max: 1740, placeholder: false });
  });
  test('every cake pop the same price: one price; a stand-in cake pop is marked a sample', () => {
    const same = { cents: 270, placeholder: true };
    const table = Object.fromEntries(flavourIds.map((id) => [id, { cakepop: same, disc: same, cakesicle: same }])) as typeof popPrices;
    expect(cakePopBoxRange(12, table)).toEqual({ min: 3240, max: 3240, placeholder: true });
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
  test('every flavour has a price in every pop shape, in whole cents, going up with the shape: cake pop < disc < cakesicle', () => {
    expect(Object.keys(popPrices).sort()).toEqual([...flavourIds].sort());
    for (const id of flavourIds) {
      expect(Object.keys(popPrices[id]).sort(), id).toEqual([...popShapes].sort());
      for (const shape of popShapes) {
        expect(Number.isInteger(popPrice(id, shape).cents), `${id} ${shape}`).toBe(true);
        expect(popPrice(id, shape).cents, `${id} ${shape}`).toBeGreaterThan(0);
      }
      expect(popPrice(id, 'cakepop').cents).toBeLessThan(popPrice(id, 'disc').cents);
      expect(popPrice(id, 'disc').cents).toBeLessThan(popPrice(id, 'cakesicle').cents);
    }
  });

  test('the cake pop is the owner’s price (#23’s figures, live since 2026-11-26), confirmed, VAT included', () => {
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
      expect(popPrice(id, 'cakepop'), id).toEqual({ cents: expected[id], placeholder: false });
      expect(cakePopPrices[id], id).toBe(popPrices[id].cakepop);
    }
  });

  test('the disc and the cakesicle are sample prices until the owner gives them (#53): cake pop + €0.60 and + €1.20, marked', () => {
    const expected: Record<FlavourId, [number, number]> = {
      raspberry: [350, 410],
      blueberry: [310, 370],
      caramel: [350, 410],
      strawberry: [310, 370],
      vanilla: [310, 370],
      lemon: [310, 370],
    };
    for (const id of flavourIds) {
      const cakePop = popPrice(id, 'cakepop').cents;
      expect(popPrice(id, 'disc'), id).toEqual({ cents: cakePop + 60, placeholder: true });
      expect(popPrice(id, 'cakesicle'), id).toEqual({ cents: cakePop + 120, placeholder: true });
      expect([popPrice(id, 'disc').cents, popPrice(id, 'cakesicle').cents], id).toEqual(expected[id]);
    }
    expect(hasPlaceholder([{ flavour: 'lemon', shape: 'cakepop' }])).toBe(false);
    expect(hasPlaceholder([{ flavour: 'lemon', shape: 'cakepop' }, { flavour: 'lemon', shape: 'disc' }])).toBe(true);
    expect(hasPlaceholder([{ flavour: 'raspberry', shape: 'cakesicle' }])).toBe(true);
  });
});
