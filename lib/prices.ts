import type { FlavourId } from '@/dictionaries';
// relative, not '@/': next.config.ts reads the price mode from here (the hidden build leaves the builder out)
import { htmlLang, type Locale } from './i18n';
import type { PopSize } from './pop-size';

/**
 * Prices for Create your box (#23, #21): one price per flavour and pop size, euro only, final prices, in whole euro cents so every
 * box price is an exact sum. A box's price is the plain sum of its pops' prices.
 *
 * Classic is the bakery's own price, confirmed by the owner on 2026-11-26: €2.90 for Raspberry and Salted caramel, €2.50 for the
 * rest (#23's figures, kept as the real ones), VAT included. Mini and Large are NOT known yet: until the owner gives them they are
 * stand-ins (Mini = Classic − €0.70, Large = Classic + €1.20), marked `placeholder: true`, and the page shows "sample price" next to
 * them and next to any sum that includes one. A price change is a change in this table, plus CONTENT_UPDATED.home (lib/site.ts).
 */
export interface PopPrice {
  cents: number;
  /** True while the price is a stand-in, not the owner's */
  placeholder: boolean;
}

/** The owner's price */
const owner = (cents: number): PopPrice => ({ cents, placeholder: false });
/** A stand-in until the owner gives the real price: the page marks it "sample price" */
const sample = (cents: number): PopPrice => ({ cents, placeholder: true });

/**
 * The one table: every flavour × pop size, in cents. When the owner gives a Mini or Large price, write it here with owner(…) in
 * place of sample(…); the "sample price" markers go by themselves.
 */
export const popPrices: Record<FlavourId, Record<PopSize, PopPrice>> = {
  // PROTOTYPE (#51): mini = the round cake pop at today's Classic price; classic = the disc (+€0.60, sample); large = the cakesicle
  // (+€1.20, sample)
  raspberry: { mini: owner(290), classic: sample(350), large: sample(410) },
  blueberry: { mini: owner(250), classic: sample(310), large: sample(370) },
  caramel: { mini: owner(290), classic: sample(350), large: sample(410) },
  strawberry: { mini: owner(250), classic: sample(310), large: sample(370) },
  vanilla: { mini: owner(250), classic: sample(310), large: sample(370) },
  lemon: { mini: owner(250), classic: sample(310), large: sample(370) },
};

/** One pop's price */
export function popPrice(flavour: FlavourId, size: PopSize, table: PriceTable = popPrices): PopPrice {
  return table[flavour][size];
}

/** Each flavour's Classic price: the menu's per-pop price (the JSON-LD offers, lib/seo.ts) */
export const classicPrices: Record<FlavourId, PopPrice> = Object.fromEntries(
  Object.entries(popPrices).map(([id, sizes]) => [id, sizes.mini]),
) as Record<FlavourId, PopPrice>;

export const prices = {
  /** Prices confirmed: the owner has given the real Classic prices (2026-11-26), so Create your box is live everywhere */
  confirmed: true,
  /** The prices include VAT (the owner, 2026-11-26): picks the price note and the box summary's price line (spec ruling 12) */
  vatIncluded: true,
} as const;

/**
 * Price mode, worked out at build time:
 * - hidden: production before prices are confirmed. Today's page; nothing of Create your box renders anywhere.
 * - sample: every other environment before prices are confirmed. The placeholders, with "Sample prices, not real".
 * - live: prices confirmed, anywhere. Real prices and the price note.
 * There is no runtime or test-only override: the inputs are the ones production reads.
 */
export type PriceMode = 'hidden' | 'sample' | 'live';

export function priceMode(confirmed: boolean, vercelEnv: string | undefined): PriceMode {
  if (confirmed) return 'live';
  return vercelEnv === 'production' ? 'hidden' : 'sample';
}

/** This build's price mode. Server code only: VERCEL_ENV is not inlined into client bundles. */
export function buildPriceMode(): PriceMode {
  return priceMode(prices.confirmed, process.env.VERCEL_ENV);
}

type PriceTable = Record<FlavourId, Record<PopSize, PopPrice>>;

/** A pop as prices see it */
export interface PricedPop {
  flavour: FlavourId;
  size: PopSize;
}

/** The sum of these pops' prices, in cents. A box's price, or its price so far, is this over its pops. */
export function sumPopPrices(pops: Iterable<PricedPop>, table: PriceTable = popPrices): number {
  let cents = 0;
  for (const pop of pops) cents += table[pop.flavour][pop.size].cents;
  return cents;
}

/** Whether any of these pops' prices is a stand-in: a sum over them is then a sample too */
export function hasPlaceholder(pops: Iterable<PricedPop>, table: PriceTable = popPrices): boolean {
  for (const pop of pops) if (table[pop.flavour][pop.size].placeholder) return true;
  return false;
}

/**
 * An empty box's price in Classic, the standard pop, as a range: every pop the cheapest flavour's Classic, to every pop the dearest's
 * ("€15.00–17.40 in Classic" for a 6). `min === max` when every flavour's Classic costs the same; `placeholder` if any Classic price
 * were a stand-in.
 */
export function classicBoxRange(size: number, table: PriceTable = popPrices): { min: number; max: number; placeholder: boolean } {
  const classics = Object.values(table).map((sizes) => sizes.mini) // PROTOTYPE (#51): the round pop is the standard one;
  const cents = classics.map((price) => price.cents);
  return { min: size * Math.min(...cents), max: size * Math.max(...cents), placeholder: classics.some((price) => price.placeholder) };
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
