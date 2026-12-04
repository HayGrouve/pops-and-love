import type { Facts, FlavourAllergens, Text } from '../../lib/facts-types';
import type { SiteFacts, TermsCheck } from '../../lib/rules';

/*
 * Made-up answers to every question, for tests and for looking at pages locally (FACTS=sample, lib/facts-use.ts). Never published.
 * They fit together and never change: nothing of the owners' is read, so no answer of theirs can clash with one here. Only types are
 * imported, so Node can load this file as it is.
 */
const known = <T>(value: T) => ({ status: 'known' as const, value });
const text = (bg: string, en: string): Text => ({ bg: `Примерно: ${bg}`, en: `Sample: ${en}` });
const eachFlavour = <T>(value: T) => ({
  raspberry: value,
  blueberry: value,
  caramel: value,
  strawberry: value,
  vanilla: value,
  lemon: value,
});

const sampleAllergens: FlavourAllergens = {
  contains: ['milk', 'gluten:wheat', 'eggs'],
  traces: ['nuts', 'milk'],
  extraIn: { cakesicle: { contains: ['soybeans', 'nuts:almonds'], traces: ['peanuts'] } },
};

export const sampleFacts = {
  shapeSizes: known({
    cakepop: { widthCm: 3.8, heightCm: 4.2 },
    disc: { widthCm: 6.5, heightCm: 7 },
    cakesicle: { widthCm: 5, heightCm: 8 },
  }),
  shapesMixInOneBox: known(true),
  ingredients: eachFlavour(known(text('брашно, захар, примерна съставка', 'flour, sugar, sample ingredient'))),
  allergens: eachFlavour(known(sampleAllergens)),
  claims: { madagascanVanilla: known(true), realChocolate: known(true), handmade: known(true), bakedForTheDay: known(true) },
  storage: known(text('на примерно място', 'in a sample place')),
  shelfLifeDays: known(59),
  urgentOrders: known({ possible: true, note: text('питай ни', 'ask us') }),
  closedWeekdays: known(['mon', 'sun'] as const),
  closedDates: known([{ from: '2099-01-01', to: '2099-01-03' }]),
  pickup: known({
    city: text('Примерград', 'Sampletown'),
    address: text('ул. „Примерна“ 1', 'Sample Street 1'),
    hours: { tue: [{ from: '10:00', to: '18:00' }], sat: [{ from: '10:00', to: '14:00' }] },
  }),
  delivery: known({
    how: text('с примерен куриер', 'by sample courier'),
    zones: [
      { id: 'sample-centre', name: text('център', 'centre'), cents: 111, freeFromCents: 1111 },
      { id: 'sample-elsewhere', name: text('другаде', 'elsewhere'), cents: 'agreed' },
    ],
  }),
  payment: known({ methods: ['cash', 'bank-transfer'] as const, deposit: { percent: 50 }, how: text('при вземане', 'on collection') }),
  afterOrdering: known({
    cancel: text('отказ', 'cancelling'),
    changeDate: text('смяна на дата', 'changing the date'),
    complaints: text('оплаквания', 'complaints'),
  }),
  replies: known({
    who: text('Примерка', 'Sample Person'),
    howFast: text('до 99 часа', 'within 99 hours'),
    confirmedWhen: text('след отговор', 'after a reply'),
  }),
  company: known({
    name: text('Примерна ООД', 'Sample Ltd'),
    eik: '999999995',
    address: text('ул. „Примерна“ 1', 'Sample Street 1'),
    vatNumber: 'BG999999995',
  }),
  bfsaRegistration: known('SAMPLE-0000'),
  dataController: known({ name: text('Примерна ООД', 'Sample Ltd'), messagesKeptFor: text('99 месеца', '99 months') }),
  superHostingAccess: known('received' as const),
  photos: known('none' as const),
  photoRights: known({ mayPublish: true, credit: text('Фотограф', 'Photographer') }),
  otherBakes: known({ macarons: true, celebrationCakes: true }),
  reviews: known([{ text: 'Sample review, not real.', locale: 'en' as const, name: 'Sample Customer', permission: 'sample', ordered: 'sample' }]),
  about: known([text('за нас', 'about us')]),
  googleProfile: known('https://example.com/sample-profile'),
} satisfies Facts;

const price = (cents: number) => ({ cents, placeholder: false });

/** In place of lib/rules.ts's */
export const sampleSiteFacts = {
  prices: eachFlavour({ cakepop: price(250), disc: price(310), cakesicle: price(370) }),
  pairs: known(eachFlavour(['cakepop', 'disc', 'cakesicle'] as const)),
  boxes: known({ smallest: 6, largest: 24 }),
  charges: known({ box: 0, discounts: [] }),
  vat: known('included' as const),
  leadDays: known(5),
  contacts: known({ phone: '+359888000000', email: 'sample@example.com', instagram: 'sample', tiktok: 'sample' }),
  channels: known(['viber'] as const),
} satisfies SiteFacts;

/** In place of lib/rules.ts's termsChecked */
/** answers: the code of the sample's own answers (tests/logic/fact-pages.spec.ts says so when they change) */
export const sampleTermsChecked = known<TermsCheck>({ by: 'Sample Checker', date: '2026-12-01', answers: '860615a0' });
