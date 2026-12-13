import type { FlavourId } from '@/dictionaries';
import { inForce, known, unconfirmed, unknown, type Fact, type ShownFact } from './fact';
import type { PopShape } from './pop-shape';
import type { OrderChannelId } from './site';

/* What the site works with: prices, weights, boxes, days, contacts. Each is written here and nowhere else, together with whether the owners
   have confirmed it. The browser gets this file, so nothing private goes in it. It imports only types and lib/fact.ts. */

// for the answers: the imports stay whatever is known
export { known, unconfirmed };

export interface PopPrice {
  cents: number;
  /** A stand-in: the page marks it "sample price" */
  placeholder: boolean;
  /** On the site as a real price, but the owners are being asked whether it stays */
  asked?: true;
}

export type PriceTable = Readonly<Record<FlavourId, Readonly<Record<PopShape, PopPrice>>>>;

/** About how much one pop of each shape weighs, in whole grams: the owners' round numbers, shown as "about 70 g", never as measured */
export type ShapeWeights = Readonly<Record<PopShape, number>>;

export interface BoxCharges {
  /** Cents for the box itself: one amount for every size (0: included), or an amount per size, e.g. { 6: 100, 8: 100, … } */
  box: number | Readonly<Record<number, number>>;
  /** Off the pops (never off the box itself), from this many pops up, as a percentage or in cents. The best one for the
      customer counts; they don't add up. */
  discounts: readonly ({ from: number; percent: number } | { from: number; cents: number })[];
}

/** The smallest and the biggest box; every even number between them is sold */
export interface BoxLimits {
  smallest: number;
  largest: number;
}

export interface Contacts {
  /** +359 and nine digits, no spaces: every other form is made from it */
  phone: string;
  email: string;
  /** Without the @ */
  instagram: string;
  tiktok: string;
}

export interface SiteFacts {
  prices: PriceTable;
  pairs: ShownFact<Readonly<Record<FlavourId, readonly PopShape[]>>>;
  shapeWeights: ShownFact<ShapeWeights>;
  boxes: ShownFact<BoxLimits>;
  charges: ShownFact<BoxCharges>;
  vat: ShownFact<'included' | 'not registered'>;
  leadDays: ShownFact<number>;
  contacts: ShownFact<Contacts>;
  channels: ShownFact<readonly OrderChannelId[]>;
}

/** The owners' price */
export const owner = (cents: number): PopPrice => ({ cents, placeholder: false });
/** On the site as a real price; the owners are asked whether it stays */
export const asked = (cents: number): PopPrice => ({ cents, placeholder: false, asked: true });
/** A stand-in until the owners give the price */
export const sample = (cents: number): PopPrice => ({ cents, placeholder: true });

export const everyShape = ['cakepop', 'disc', 'cakesicle'] as const;

/**
 * To put in an answer: change the value if it is different, and unconfirmed(…) to known(…). For prices, asked(…) and sample(…)
 * become owner(…). Money is whole cents. docs/client-answers.md has an example of every answer; then run `pnpm facts`.
 */
export const siteFacts: SiteFacts = {
  // 1, 2. Cake pop prices, then disc and cakesicle prices
  prices: {
    cocoa: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
    vanilla: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
    brownie: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
    redvelvet: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
    funfetti: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
    oreo: { cakepop: owner(250), disc: owner(200), cakesicle: owner(400) },
  },

  // 3. The shapes each flavour is made in. The price of one that isn't is unused.
  pairs: known({
    cocoa: everyShape,
    vanilla: everyShape,
    brownie: everyShape,
    redvelvet: everyShape,
    funfetti: everyShape,
    oreo: everyShape,
  }),

  // 4. About how much one pop of each shape weighs, in grams (the sizes are in lib/facts.ts)
  shapeWeights: known({ cakepop: 70, disc: 40, cakesicle: 130 }),

  // 5. The smallest and the biggest box
  boxes: known({ smallest: 6, largest: 24 }),

  // 6. The box's own price (0: included) and discounts
  charges: known({ box: 0, discounts: [] }),

  // 7. 'included': VAT-registered, and the prices include VAT. 'not registered': no VAT is named anywhere.
  vat: known('included'),

  // 12. Days ahead
  leadDays: known(5),

  // 18. Contacts, and the apps that phone number is on, first one first
  contacts: known({
    phone: '+359878837052',
    email: 'popsandlove@gmail.com',
    instagram: 'popsandlovee',
    tiktok: 'popsandlovee',
  }),
  channels: known(['viber', 'whatsapp']),
};

/** Who read the terms of sale (/bg/terms) against the answers and said they may go live, and on what day: the page's date */
export interface TermsCheck {
  /** As they agree to be named here, e.g. "адв. Мария Петрова и собствениците" */
  by: string;
  date: string;
  /** The code `pnpm facts` prints for the answers they checked (lib/terms-check.ts): a later change to one of them hides the terms */
  answers: string;
}

/**
 * The terms' check: not a question to the owners, but the terms page stays off without it, and `pnpm facts --launch` fails while the
 * terms' answers are in and this isn't. `unknown` becomes known({ by: '…', date: '2027-01-31' }) once a lawyer and the owners have read
 * the page on a preview (docs/client-answers.md, "The terms' check").
 */
export const termsChecked: Fact<TermsCheck> = unknown;

/** The same, as the pricing, box and text code takes it */
export interface Rules {
  prices: PriceTable;
  pairs: Readonly<Record<FlavourId, readonly PopShape[]>>;
  weights: ShapeWeights;
  boxes: BoxLimits;
  charges: BoxCharges;
  vatIncluded: boolean;
  leadDays: number;
}

export function rulesFrom(facts: SiteFacts): Rules {
  return {
    prices: facts.prices,
    pairs: inForce(facts.pairs),
    weights: inForce(facts.shapeWeights),
    boxes: inForce(facts.boxes),
    charges: inForce(facts.charges),
    vatIncluded: inForce(facts.vat) === 'included',
    leadDays: inForce(facts.leadDays),
  };
}

/** The live rules: what every function that takes rules uses unless it is given others */
export const rules: Rules = rulesFrom(siteFacts);

/** "5 days", „5 дни“, held on one line */
export function leadDaysText(locale: 'bg' | 'en', r: Rules = rules): string {
  const one = r.leadDays === 1;
  return `${r.leadDays} ${locale === 'bg' ? (one ? 'ден' : 'дни') : one ? 'day' : 'days'}`;
}

/** "6 flavours", „6 вкуса“: how many flavours there are as cake pops, held on one line */
export function flavourCountText(locale: 'bg' | 'en', r: Rules = rules): string {
  const count = Object.values(r.pairs).filter((shapes) => shapes.includes('cakepop')).length;
  return `${count}\u00a0${locale === 'bg' ? (count === 1 ? 'вкус' : 'вкуса') : count === 1 ? 'flavour' : 'flavours'}`;
}

/** "six flavours", „шестте вкуса“: all of them, in whatever shape */
export function allFlavoursText(locale: 'bg' | 'en', r: Rules = rules): string {
  const count = Object.keys(r.pairs).length;
  const words = { en: ['one', 'two', 'three', 'four', 'five', 'six'], bg: ['единия', 'двата', 'трите', 'четирите', 'петте', 'шестте'] };
  return `${words[locale][count - 1] ?? count} ${locale === 'bg' ? (count === 1 ? 'вкус' : 'вкуса') : count === 1 ? 'flavour' : 'flavours'}`;
}

/** What a box mixes: "flavours and shapes", or only "flavours" when all the pops are made in one shape */
export function mixText(locale: 'bg' | 'en', r: Rules = rules): string {
  const oneShape = new Set(Object.values(r.pairs).flat()).size === 1;
  if (locale === 'bg') return oneShape ? 'вкусове' : 'вкусове и\u00a0форми';
  return oneShape ? 'flavours' : 'flavours and shapes';
}

/** "6 to 24", „6 до 24“: the numbers hold together */
export function boxLimitsText(locale: 'bg' | 'en', r: Rules = rules): string {
  return `${r.boxes.smallest} ${locale === 'bg' ? 'до' : 'to'} ${r.boxes.largest}`;
}
