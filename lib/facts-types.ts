import type { FlavourId } from '@/dictionaries';
import type { Fact } from './fact';
import type { Locale } from './i18n';
import type { PopShape } from './pop-shape';
import type { SiteFacts } from './rules';

/* The shapes of the owners' answers (lib/facts.ts). Money is in whole euro cents, dates are YYYY-MM-DD, times are HH:MM. */

/** Words visitors read, in both languages */
export type Text = Readonly<Record<Locale, string>>;

/** The 14 allergens EU law names (Regulation 1169/2011, Annex II), in its order. Two of them are always given with their kind. */
export const allergenGroups = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soybeans',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;
export const kindsOf = {
  gluten: ['wheat', 'rye', 'barley', 'oats', 'spelt', 'khorasan'],
  nuts: ['almonds', 'hazelnuts', 'walnuts', 'cashews', 'pecans', 'brazils', 'pistachios', 'macadamias'],
} as const;
export type AllergenGroup = (typeof allergenGroups)[number];
type WithKind = keyof typeof kindsOf;

/** 'milk', 'gluten:wheat', 'nuts:almonds' */
export type Allergen = Exclude<AllergenGroup, WithKind> | { [G in WithKind]: `${G}:${(typeof kindsOf)[G][number]}` }[WithKind];
/** A trace of "nuts" may be all anyone can say */
export type Trace = Allergen | WithKind;

/** Every trace, in the law's order ('gluten', then its kinds); without plain 'gluten' and 'nuts' these are the allergens */
export const traces = allergenGroups.flatMap((group): Trace[] =>
  group === 'gluten' || group === 'nuts' ? [group, ...kindsOf[group].map((kind) => `${group}:${kind}` as Allergen)] : [group],
);
export const allergens = traces.filter((trace): trace is Allergen => trace !== 'gluten' && trace !== 'nuts');

/** In the recipe, and possibly there by accident. Both always answered: [] means the owners said there are none. */
export interface AllergenSet {
  contains: readonly Allergen[];
  traces: readonly Trace[];
}

/** A flavour's allergens in every shape, and what a shape has on top (it can only add, so a slip never hides one) */
export interface FlavourAllergens extends AllergenSet {
  extraIn: Partial<Record<PopShape, AllergenSet>>;
  /** For our own check only: why an allergen the ingredients seem to bring isn't there, e.g. { soybeans: 'sunflower lecithin' } */
  why?: Partial<Record<AllergenGroup, string>>;
}

export const weekdays = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type Weekday = (typeof weekdays)[number];

/** One day, or every day from `from` to `to` (both included) */
export interface ClosedDates {
  from: string;
  to: string;
}

export interface Pickup {
  city: Text;
  /** Leave it out if the owners don't want it on the site */
  address?: Text;
  /** Opening times per day, a day left out has none; or only when agreed with the customer */
  hours: Partial<Record<Weekday, readonly { from: string; to: string }[]>> | 'by appointment';
  note?: Text;
}

export interface DeliveryZone {
  id: string;
  name: Text;
  /** 'agreed': for each order */
  cents: number | 'free' | 'agreed';
  /** Free from this box price up */
  freeFromCents?: number;
}

export interface Payment {
  methods: readonly ('cash' | 'card' | 'bank-transfer' | 'revolut' | 'cash-on-delivery')[];
  /** A share of the price, an amount, or none */
  deposit: { percent: number } | { cents: number } | 'none';
  /** When and how to pay, in words */
  how: Text;
}

export interface Company {
  /** The registered name, e.g. as in the trade register */
  name: Text;
  eik: string;
  address: Text;
  /** "BG" and the number; 'none' when not VAT-registered */
  vatNumber: string | 'none';
}

export interface Review {
  text: string;
  locale: Locale;
  /** As the customer wants to be named */
  name: string;
  /** How and when they agreed, e.g. "Viber, 2026-12-10" (never shown) */
  permission: string;
  /** Their order, as it is in the chats, e.g. "Viber, 2026-11-28": only a customer's review is shown (never shown itself) */
  ordered: string;
}

export interface Facts {
  /** The coated part, without the stick */
  shapeSizes: Fact<Record<PopShape, { widthCm: number; heightCm?: number }>>;
  shapesMixInOneBox: Fact<boolean>;
  ingredients: Record<FlavourId, Fact<Text>>;
  allergens: Record<FlavourId, Fact<FlavourAllergens>>;
  claims: Record<'madagascanVanilla' | 'realChocolate' | 'handmade' | 'bakedForTheDay', Fact<boolean>>;
  storage: Fact<Text>;
  shelfLifeDays: Fact<number>;
  urgentOrders: Fact<{ possible: boolean; note?: Text }>;
  closedWeekdays: Fact<readonly Weekday[]>;
  closedDates: Fact<readonly ClosedDates[]>;
  pickup: Fact<Pickup | 'none'>;
  delivery: Fact<{ how: Text; zones: readonly DeliveryZone[] } | 'none'>;
  payment: Fact<Payment>;
  afterOrdering: Fact<{ cancel: Text; changeDate: Text; complaints: Text }>;
  replies: Fact<{ who: Text; howFast: Text; confirmedWhen: Text }>;
  company: Fact<Company>;
  bfsaRegistration: Fact<string>;
  dataController: Fact<{ name: Text; messagesKeptFor: Text }>;
  superHostingAccess: Fact<'received'>;
  photos: Fact<'received' | 'none'>;
  photoRights: Fact<{ mayPublish: boolean; credit?: Text }>;
  otherBakes: Fact<{ macarons: boolean; celebrationCakes: boolean; note?: Text }>;
  reviews: Fact<readonly Review[]>;
  /** Paragraphs */
  about: Fact<readonly Text[]>;
  /** The profile's address, or 'none' */
  googleProfile: Fact<string>;
}

/** Everything the owners are asked: these, and what the site works with (lib/rules.ts) */
export type AllFacts = Facts & SiteFacts;

/** What a page may have: a review's permission note stays private */
export type PageFacts = Omit<Facts, 'reviews'> & { reviews: Fact<readonly Omit<Review, 'permission' | 'ordered'>[]> };
