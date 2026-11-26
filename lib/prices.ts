import type { FlavourId } from '@/dictionaries';
// relative, not '@/': next.config.ts reads the price mode from here (the hidden build leaves the builder out)
import { htmlLang, type Locale } from './i18n';

/**
 * Flavour prices for Create your box (#23, #21): euro only, final prices, in whole euro cents so every box price is an exact sum.
 *
 * PLACEHOLDERS. These are #23's stand-ins (€2.50, and €2.90 for Raspberry and Salted caramel), not the bakery's prices. The flip PR
 * replaces them with the owner's real prices, removes every `placeholder: true` and sets `confirmed: true` in the same change.
 */
export interface FlavourPrice {
  cents: number;
  /** True while the price is a stand-in, not the owner's */
  placeholder: boolean;
}

export const flavourPrices: Record<FlavourId, FlavourPrice> = {
  raspberry: { cents: 290, placeholder: true },
  blueberry: { cents: 250, placeholder: true },
  caramel: { cents: 290, placeholder: true },
  strawberry: { cents: 250, placeholder: true },
  vanilla: { cents: 250, placeholder: true },
  lemon: { cents: 250, placeholder: true },
};

export const prices = {
  /** Prices confirmed: the owner has given the real flavour prices. Until then production renders nothing of the feature. */
  confirmed: false,
  /** Whether the prices include VAT (an owner fact, open): picks the price note and the box summary's price line (spec ruling 12) */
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

type PriceTable = Record<FlavourId, { cents: number }>;

/** The sum of the flavour prices of these pops, in cents. A box's price, or its price so far, is this over its pops. */
export function sumFlavourPrices(pops: Iterable<FlavourId>, table: PriceTable = flavourPrices): number {
  let cents = 0;
  for (const flavour of pops) cents += table[flavour].cents;
  return cents;
}

/** A box size's from-price: size × the cheapest flavour price. `exact` when every flavour costs the same, so "from" drops away. */
export function fromPrice(size: number, table: PriceTable = flavourPrices): { cents: number; exact: boolean } {
  const all = Object.values(table).map((price) => price.cents);
  const cheapest = Math.min(...all);
  return { cents: size * cheapest, exact: all.every((cents) => cents === cheapest) };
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

/** A change in price with its sign, for the price flash: "+€2.90", "−€2.50" (a true minus sign, U+2212), "€0.00" for none */
export function formatPriceChange(cents: number, locale: Locale): string {
  return format(locale, true).format(cents / 100).replace('-', '−');
}
