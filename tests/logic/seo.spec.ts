import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import { orderBoxHash, pageDictionary } from '../../lib/page-copy';
import { flavourPrices } from '../../lib/prices';
import { decimalPrice, flavourOffers } from '../../lib/seo';

/*
 * Search and link previews with Create your box (#28; #31 "seo.spec.ts"): the menu's Offers in the JSON-LD and the flag-on meta
 * descriptions. What the pages actually emit is checked in tests/box-page.spec.ts (sample) and tests/box-flag-off.spec.ts (hidden).
 */

test.describe('the offers builder', () => {
  test('cents become a dot-decimal string, never the page’s money format', () => {
    expect(decimalPrice(250)).toBe('2.50');
    expect(decimalPrice(290)).toBe('2.90');
    expect(decimalPrice(5)).toBe('0.05');
    expect(decimalPrice(1000)).toBe('10.00');
    expect(decimalPrice(0)).toBe('0.00');
    expect(() => decimalPrice(2.5)).toThrow();
    expect(() => decimalPrice(-1)).toThrow();
  });

  for (const mode of ['sample', 'live'] as const) {
    test(`${mode}: one plain Offer per flavour, its price from the price data, in EUR`, () => {
      const offers = flavourOffers(mode);
      expect(offers).not.toBeNull();
      expect(Object.keys(offers!)).toEqual([...flavourIds]);
      expect(offers!.raspberry).toEqual({ '@type': 'Offer', price: '2.90', priceCurrency: 'EUR' });
      expect(offers!.caramel).toEqual({ '@type': 'Offer', price: '2.90', priceCurrency: 'EUR' });
      for (const id of ['blueberry', 'strawberry', 'vanilla', 'lemon'] as const) {
        expect(offers![id]).toEqual({ '@type': 'Offer', price: '2.50', priceCurrency: 'EUR' });
      }
      for (const id of flavourIds) {
        // exactly these three properties: no priceSpecification, no valueAddedTaxIncluded
        expect(Object.keys(offers![id]).sort()).toEqual(['@type', 'price', 'priceCurrency']);
        expect(offers![id].price).toBe(decimalPrice(flavourPrices[id].cents));
        expect(offers![id].price).not.toMatch(/[€,\s]/);
      }
    });
  }

  test('any price table: the price follows it', () => {
    const table = Object.fromEntries(flavourIds.map((id, i) => [id, { cents: 300 + i * 5 }])) as Record<
      (typeof flavourIds)[number],
      { cents: number }
    >;
    expect(Object.values(flavourOffers('live', table)!).map((offer) => offer.price)).toEqual([
      '3.00',
      '3.05',
      '3.10',
      '3.15',
      '3.20',
      '3.25',
    ]);
  });

  test('hidden: no offers at all', () => {
    expect(flavourOffers('hidden')).toBeNull();
  });
});

test.describe('the meta descriptions', () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: with Create your box, at most 155 characters; the home one keeps today’s first sentence`, () => {
      const today = getDictionary(locale);
      for (const mode of ['sample', 'live'] as const) {
        const t = pageDictionary(locale, mode);
        expect(t.meta.description.length).toBeLessThanOrEqual(155);
        expect(t.privacy.meta.description.length).toBeLessThanOrEqual(155);
        expect(t.meta.description).not.toBe(today.meta.description);
        expect(t.privacy.meta.description).not.toBe(today.privacy.meta.description);
        const first = today.meta.description.slice(0, today.meta.description.indexOf('. ') + 1);
        expect(first.length).toBeGreaterThan(40);
        expect(t.meta.description.startsWith(`${first} `)).toBe(true);
        // titles never change
        expect(t.meta.title).toBe(today.meta.title);
        expect(t.privacy.meta.title).toBe(today.privacy.meta.title);
      }
    });

    test(`${locale}: hidden is today’s dictionary, untouched`, () => {
      expect(pageDictionary(locale, 'hidden')).toBe(getDictionary(locale));
    });
  }

  test('the exact flag-on strings (#28)', () => {
    expect(pageDictionary('en', 'sample').meta.description).toBe(
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Fill a box of 6, 12 or 24 and see the price as you go.',
    );
    expect(pageDictionary('bg', 'sample').meta.description).toBe(
      'Кейк попс в 6 вкуса – оформени и глазирани на ръка, приготвени специално за твоя празник. Напълни кутия с 6, 12 или 24 броя и виж цената, докато избираш.',
    );
    expect(pageDictionary('en', 'live').privacy.meta.description).toBe(
      'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
    );
    expect(pageDictionary('bg', 'live').privacy.meta.description).toBe(
      'Как Pops and Love се грижи за данните ти: без проследяващи бисквитки, само една за езика, статистика без бисквитки и съобщения само за поръчката ти.',
    );
  });
});

test('"Order a box" goes to How to order when hidden, to the section otherwise', () => {
  expect(orderBoxHash('hidden')).toBe('#how');
  expect(orderBoxHash('sample')).toBe('#box');
  expect(orderBoxHash('live')).toBe('#box');
});
