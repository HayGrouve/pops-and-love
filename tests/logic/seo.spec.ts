import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import { cakePopPrices } from '../../lib/prices';
import { decimalPrice, flavourOffers } from '../../lib/seo';

/*
 * Search and link previews: the menu's Offers in the JSON-LD and the meta descriptions. What the pages emit is checked in
 * tests/box-page.spec.ts.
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

  test('one plain Offer per flavour, its price from the price data, in EUR', () => {
    const offers = flavourOffers();
    expect(Object.keys(offers)).toEqual([...flavourIds]);
    expect(offers.raspberry).toEqual({ '@type': 'Offer', price: '2.90', priceCurrency: 'EUR' });
    expect(offers.caramel).toEqual({ '@type': 'Offer', price: '2.90', priceCurrency: 'EUR' });
    for (const id of ['blueberry', 'strawberry', 'vanilla', 'lemon'] as const) {
      expect(offers[id]).toEqual({ '@type': 'Offer', price: '2.50', priceCurrency: 'EUR' });
    }
    for (const id of flavourIds) {
      // exactly these three properties: no priceSpecification, no valueAddedTaxIncluded
      expect(Object.keys(offers[id]).sort()).toEqual(['@type', 'price', 'priceCurrency']);
      expect(offers[id].price).toBe(decimalPrice(cakePopPrices[id].cents));
      expect(offers[id].price).not.toMatch(/[€,\s]/);
    }
  });

  test('any price table: the price follows it', () => {
    const table = Object.fromEntries(flavourIds.map((id, i) => [id, { cents: 300 + i * 5 }])) as Record<
      (typeof flavourIds)[number],
      { cents: number }
    >;
    expect(Object.values(flavourOffers(table)).map((offer) => offer.price)).toEqual([
      '3.00',
      '3.05',
      '3.10',
      '3.15',
      '3.20',
      '3.25',
    ]);
  });
});

test.describe('the meta descriptions', () => {
  for (const locale of ['en', 'bg'] as const) {
    test(`${locale}: at most 155 characters`, () => {
      const t = getDictionary(locale);
      expect(t.meta.description.length).toBeLessThanOrEqual(155);
      expect(t.privacy.meta.description.length).toBeLessThanOrEqual(155);
    });
  }

  test('the exact strings', () => {
    expect(getDictionary('en').meta.description).toBe(
      'Cake pops in 6 flavours, rolled and dipped by hand and baked fresh for the day you choose. Fill a box of 6 to 24 and see the price as you go.',
    );
    expect(getDictionary('bg').meta.description).toBe(
      'Кейк попс в 6 вкуса – оформени и глазирани на ръка, приготвени специално за твоя празник. Напълни кутия от 6 до 24 броя и виж цената, докато избираш.',
    );
    expect(getDictionary('en').privacy.meta.description).toBe(
      'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
    );
    expect(getDictionary('bg').privacy.meta.description).toBe(
      'Как Pops and Love се грижи за данните ти: без проследяващи бисквитки, само една за езика, статистика без бисквитки и съобщения само за поръчката ти.',
    );
  });
});
