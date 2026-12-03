import type { FlavourId } from '@/dictionaries';
import type { Fact } from './fact';
import type { Locale } from './i18n';
import type { PopShape } from './pop-shape';
import type { BoxCharges, PopPrice, PriceTable } from './prices';
import type { CONTACT, OrderChannel } from './site';

/* The shapes of the owners' answers (lib/facts.ts). Money is in whole euro cents, dates are YYYY-MM-DD, times are HH:MM. */

/** Words visitors read, in both languages */
export type Text = Readonly<Record<Locale, string>>;

/** The 14 allergens EU law names (Regulation 1169/2011, Annex II), in its order */
export const allergens = [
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
export type Allergen = (typeof allergens)[number];

/** In the recipe (`contains`), or possibly there by accident (`traces`) */
export interface AllergenSet {
  contains: readonly Allergen[];
  traces?: readonly Allergen[];
}

/** A flavour's allergens in every shape, and what a shape has on top (it can only add, so a slip never hides one) */
export interface FlavourAllergens extends AllergenSet {
  extraIn?: Partial<Record<PopShape, Partial<AllergenSet>>>;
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
  /** Opening times per day; a day left out has none */
  hours: Partial<Record<Weekday, readonly { from: string; to: string }[]>>;
  note?: Text;
}

export interface DeliveryZone {
  id: string;
  name: Text;
  /** null: agreed for each order */
  cents: number | null;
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
}

export interface Facts {
  cakePopPrices: Fact<Record<FlavourId, PopPrice | null>>;
  discAndCakesiclePrices: Fact<PriceTable>;
  /** Which flavours are made in which shapes: the price table, with notSold for a pair that isn't */
  soldPairs: Fact<PriceTable>;
  shapeSizes: Fact<Record<PopShape, { widthCm: number; heightCm: number }>>;
  boxSizes: Fact<readonly number[]>;
  shapesMixInOneBox: Fact<boolean>;
  boxCharges: Fact<BoxCharges>;
  vatRegistered: Fact<boolean>;
  pricesIncludeVat: Fact<boolean>;
  ingredients: Record<FlavourId, Fact<Text>>;
  allergens: Record<FlavourId, Fact<FlavourAllergens>>;
  claims: Record<'madagascanVanilla' | 'realChocolate' | 'handmade' | 'bakedForTheDay', Fact<boolean>>;
  storage: Fact<Text>;
  shelfLifeDays: Fact<number>;
  leadDays: Fact<number>;
  urgentOrders: Fact<{ possible: boolean; note?: Text }>;
  closedWeekdays: Fact<readonly Weekday[]>;
  closedDates: Fact<readonly ClosedDates[]>;
  pickup: Fact<Pickup | 'none'>;
  delivery: Fact<{ how: Text; zones: readonly DeliveryZone[] } | 'none'>;
  payment: Fact<Payment>;
  afterOrdering: Fact<{ cancel: Text; changeDate: Text; complaints: Text }>;
  replies: Fact<{ who: Text; howFast: Text; confirmedWhen: Text }>;
  contacts: Fact<typeof CONTACT>;
  orderChannels: Fact<readonly OrderChannel[]>;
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
