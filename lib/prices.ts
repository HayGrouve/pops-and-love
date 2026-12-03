import type { FlavourId } from '@/dictionaries';
import { htmlLang, type Locale } from './i18n';
import { popShapes, type PopShape } from './pop-shape';
import { rules, type PopPrice, type Rules } from './rules';

/* Sums over lib/rules.ts, in whole euro cents, so every box price is exact. Prices are final: VAT is never added. */

/** One pop's price */
export function popPrice(flavour: FlavourId, shape: PopShape, r: Rules = rules): PopPrice {
  return r.prices[flavour][shape];
}

/** Whether the bakery makes this flavour in this shape */
export function isSold(flavour: FlavourId, shape: PopShape, r: Rules = rules): boolean {
  return r.pairs[flavour].includes(shape);
}

/** The shapes a flavour is made in, small to large */
export function shapesSold(flavour: FlavourId, r: Rules = rules): PopShape[] {
  return popShapes.filter((shape) => isSold(flavour, shape, r));
}

/** The flavours made in a shape, in flavour-guide order (the table's own) */
export function flavoursSold(shape: PopShape, r: Rules = rules): FlavourId[] {
  return (Object.keys(r.pairs) as FlavourId[]).filter((flavour) => isSold(flavour, shape, r));
}

/** The shapes made in at least one flavour, small to large: what Fill and Mix can use */
export function shapesOnSale(r: Rules = rules): PopShape[] {
  return popShapes.filter((shape) => flavoursSold(shape, r).length > 0);
}

/** A full box's price in parts, in cents: pops + box − discount = total */
export interface BoxSum {
  pops: number;
  box: number;
  discount: number;
  total: number;
}

/** A full box's price from the sum of its pops and its size. A percentage is rounded to the cent, half a cent up. */
export function boxSum(pops: number, size: number, { charges }: Rules = rules): BoxSum {
  const box = typeof charges.box === 'number' ? charges.box : charges.box[size];
  if (box === undefined) throw new RangeError(`no price for a box of ${size}`);
  const off = charges.discounts
    .filter((discount) => size >= discount.from)
    .map((discount) => ('cents' in discount ? discount.cents : Math.round((pops * discount.percent) / 100)));
  const discount = Math.min(pops, Math.max(0, ...off));
  return { pops, box, discount, total: pops + box - discount };
}

/** A pop as prices see it */
export interface PricedPop {
  flavour: FlavourId;
  shape: PopShape;
}

/** The sum of these pops' prices, in cents. A box's price, or its price so far, is this over its pops. */
export function sumPopPrices(pops: Iterable<PricedPop>, r: Rules = rules): number {
  let cents = 0;
  for (const pop of pops) cents += popPrice(pop.flavour, pop.shape, r).cents;
  return cents;
}

/** Whether any of these pops' prices is a stand-in: a sum over them is then a sample too */
export function hasPlaceholder(pops: Iterable<PricedPop>, r: Rules = rules): boolean {
  for (const pop of pops) if (popPrice(pop.flavour, pop.shape, r).placeholder) return true;
  return false;
}

/**
 * The cake pop range: an empty box's price filled with cake pops, the shape Fill and Mix start on, as a range: every pop the cheapest
 * flavour's cake pop, to every pop the dearest's ("€15.00–17.40 with cake pops" for a 6). `min === max` when every flavour's cake
 * pop costs the same; `placeholder` if any cake pop price were a stand-in. It is a full box's price, so it includes the box's own price and any discount.
 */
export function cakePopBoxRange(size: number, r: Rules = rules): { min: number; max: number; placeholder: boolean } {
  const cakePops = flavoursSold('cakepop', r).map((flavour) => popPrice(flavour, 'cakepop', r));
  const total = (cents: number) => boxSum(size * cents, size, r).total;
  const cents = cakePops.map((price) => price.cents);
  return { min: total(Math.min(...cents)), max: total(Math.max(...cents)), placeholder: cakePops.some((price) => price.placeholder) };
}

const formats = new Map<string, Intl.NumberFormat>();

function format(locale: Locale, signed: boolean): Intl.NumberFormat {
  const key = `${locale}${signed ? '±' : ''}`;
  let nf = formats.get(key);
  if (!nf) {
    nf = new Intl.NumberFormat(htmlLang[locale], {
      style: 'currency',
      currency: 'EUR',
      ...(signed ? { signDisplay: 'exceptZero' as const } : {}),
    });
    formats.set(key, nf);
  }
  return nf;
}

/** Money as the page shows it (#21): bg "31,60 €" (U+00A0 before €), en "€31.60" */
export function formatPrice(cents: number, locale: Locale): string {
  return format(locale, false).format(cents / 100);
}

/** The parts of a formatted amount that are the number itself (digits, separators, a sign) */
const NUMBER_PARTS = new Set(['integer', 'group', 'decimal', 'fraction', 'minusSign', 'plusSign']);

/**
 * A range of money as the page shows it: en "€15.00–17.40", bg "15,00–17,40 €". Built from formatToParts, not formatRange (which
 * Firefox only has from 116, past the site's browserslist): the two numbers joined by an unspaced en dash, inside the currency and
 * literals exactly where the locale puts them for one amount, so every engine and Node give the same text. One price when both
 * ends are the same. For prices: both ends 0 or more (no sign handling), in either order (the lower is put first).
 */
export function formatPriceRange(a: number, b: number, locale: Locale): string {
  const [min, max] = a <= b ? [a, b] : [b, a];
  if (min < 0) throw new RangeError(`not a price range: ${a}, ${b}`);
  if (min === max) return formatPrice(min, locale);
  const nf = format(locale, false);
  const number = (cents: number) =>
    nf
      .formatToParts(cents / 100)
      .filter((part) => NUMBER_PARTS.has(part.type))
      .map((part) => part.value)
      .join('');
  const parts = nf.formatToParts(min / 100);
  const first = parts.findIndex((part) => NUMBER_PARTS.has(part.type));
  const last = parts.length - 1 - [...parts].reverse().findIndex((part) => NUMBER_PARTS.has(part.type));
  const around = (from: number, to: number) => parts.slice(from, to).map((part) => part.value).join('');
  return `${around(0, first)}${number(min)}–${number(max)}${around(last + 1, parts.length)}`;
}

/** A change in price with its sign, for the price flash: "+€2.90", "−€2.50" (a true minus sign, U+2212), "€0.00" for none */
export function formatPriceChange(cents: number, locale: Locale): string {
  return format(locale, true).format(cents / 100).replace('-', '−');
}
