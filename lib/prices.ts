import type { FlavourId } from '@/dictionaries';
// relative, not '@/': next.config.ts reads this file
import type { PopSize } from './pop-size';
// relative, not '@/': next.config.ts reads the price mode from here (the hidden build leaves the builder out)
import { htmlLang, type Locale } from './i18n';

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

/** The one table: every flavour × pop size. Replace a placeholder with the owner's figure and set `placeholder: false`. */
export const popPrices: Record<FlavourId, Record<PopSize, PopPrice>> = {
  //            Mini (placeholder)                   Classic (the owner's)                Large (placeholder)
  raspberry: { mini: { cents: 220, placeholder: true }, classic: { cents: 290, placeholder: false }, large: { cents: 410, placeholder: true } },
  blueberry: { mini: { cents: 180, placeholder: true }, classic: { cents: 250, placeholder: false }, large: { cents: 370, placeholder: true } },
  caramel: { mini: { cents: 220, placeholder: true }, classic: { cents: 290, placeholder: false }, large: { cents: 410, placeholder: true } },
  strawberry: { mini: { cents: 180, placeholder: true }, classic: { cents: 250, placeholder: false }, large: { cents: 370, placeholder: true } },
  vanilla: { mini: { cents: 180, placeholder: true }, classic: { cents: 250, placeholder: false }, large: { cents: 370, placeholder: true } },
  lemon: { mini: { cents: 180, placeholder: true }, classic: { cents: 250, placeholder: false }, large: { cents: 370, placeholder: true } },
};

/** One pop's price */
export function popPrice(flavour: FlavourId, size: PopSize, table: PriceTable = popPrices): PopPrice {
  return table[flavour][size];
}

/** Each flavour's Classic price: the menu's per-pop price (the JSON-LD offers, lib/seo.ts) */
export const classicPrices: Record<FlavourId, PopPrice> = Object.fromEntries(
  Object.entries(popPrices).map(([id, sizes]) => [id, sizes.classic]),
) as Record<FlavourId, PopPrice>;

export const prices = {
  /** Prices confirmed: the owner has given the real flavour prices (2026-11-26), so Create your box is live everywhere */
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
 * A box size's from-price: size × the cheapest pop price (any flavour, any pop size). `exact` when every pop costs the same, so
 * "from" drops away; `placeholder` when that cheapest price is a stand-in.
 */
export function fromPrice(size: number, table: PriceTable = popPrices): { cents: number; exact: boolean; placeholder: boolean } {
  const all = Object.values(table).flatMap((sizes) => Object.values(sizes));
  const cheapest = all.reduce((low, price) => (price.cents < low.cents ? price : low));
  return {
    cents: size * cheapest.cents,
    exact: all.every((price) => price.cents === cheapest.cents),
    placeholder: all.some((price) => price.cents === cheapest.cents && price.placeholder),
  };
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
