import { expect, test } from '@playwright/test';
import { inForce } from '../../lib/fact';
import { rules, siteFacts } from '../../lib/rules';

/* What the site works with today: the one test that changes when an owner's answer changes a value. Change it last, checking each number
   against the answer. */
test('the live prices, shapes, weights, boxes, charges, VAT, lead time, contacts and channels', () => {
  const cents = Object.entries(rules.prices).map(([id, { cakepop, disc, cakesicle }]) => [
    id,
    ...[cakepop, disc, cakesicle].map((price) => `${price.cents}${price.placeholder ? ' sample' : ''}`),
  ]);
  expect(cents).toEqual([
    ['cocoa', '250', '200', '400'],
    ['vanilla', '250', '200', '400'],
    ['brownie', '250', '200', '400'],
    ['redvelvet', '250', '200', '400'],
    ['funfetti', '250', '200', '400'],
    ['oreo', '250', '200', '400'],
  ]);
  for (const [id, shapes] of Object.entries(rules.pairs)) expect(shapes, id).toEqual(['cakepop', 'disc', 'cakesicle']);
  // the owners' round numbers (2026-12-13), shown as "about"
  expect(rules.weights).toEqual({ cakepop: 70, disc: 40, cakesicle: 130 });
  expect(rules.boxes).toEqual({ smallest: 6, largest: 24 });
  expect(rules.charges).toEqual({ box: 0, discounts: [] });
  expect(rules.vatIncluded).toBe(true);
  expect(rules.leadDays).toBe(5);
  expect(inForce(siteFacts.contacts)).toEqual({
    phone: '+359878837052',
    email: 'popsandlove@gmail.com',
    instagram: 'popsandlovee',
    tiktok: 'popsandlovee',
  });
  expect(inForce(siteFacts.channels)).toEqual(['viber', 'whatsapp']);
});
