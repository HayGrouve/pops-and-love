import { expect, test } from '@playwright/test';
import { flavourIds, getDictionary } from '../../dictionaries';
import { owner } from '../../lib/rules';
import { decimalPrice, flavourOffers, frozen } from './frozen';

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

  test('one plain Offer per flavour made as a cake pop, at its price, in EUR, for one cake pop of about its weight', () => {
    const offers = flavourOffers('en');
    expect(Object.keys(offers)).toEqual([...flavourIds]);
    const cakePop = 'Cake pop, about 65 g';
    expect(offers.cocoa).toEqual({ '@type': 'Offer', description: cakePop, price: '2.90', priceCurrency: 'EUR' });
    expect(offers.brownie).toEqual({ '@type': 'Offer', description: cakePop, price: '2.90', priceCurrency: 'EUR' });
    for (const id of ['vanilla', 'redvelvet', 'funfetti', 'oreo'] as const) {
      expect(offers[id]).toEqual({ '@type': 'Offer', description: cakePop, price: '2.50', priceCurrency: 'EUR' });
    }
    expect(flavourOffers('bg').cocoa!.description).toBe('Кейк поп, около 65 г');
    for (const id of flavourIds) {
      // exactly these properties: no priceSpecification, no valueAddedTaxIncluded
      expect(Object.keys(offers[id]!).sort()).toEqual(['@type', 'description', 'price', 'priceCurrency']);
      expect(offers[id]!.price).not.toMatch(/[€,\s]/);
    }
  });

  test('any price table: the price follows it', () => {
    const prices = { ...frozen.prices };
    flavourIds.forEach((id, i) => (prices[id] = { ...prices[id], cakepop: owner(300 + i * 5) }));
    expect(Object.values(flavourOffers('en', { ...frozen, prices })).map((offer) => offer.price)).toEqual([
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

  test('the privacy notice’s exact strings', () => {
    expect(getDictionary('en').privacy.meta.description).toBe(
      'How Pops and Love handles your data: no tracking cookies, one cookie for your language, cookieless statistics, and messages used only to make your order.',
    );
    expect(getDictionary('bg').privacy.meta.description).toBe(
      'Как Pops and Love се грижи за данните ти: без проследяващи бисквитки, само една за езика, статистика без бисквитки и съобщения само за поръчката ти.',
    );
  });
});
