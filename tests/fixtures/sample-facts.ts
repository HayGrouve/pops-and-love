import type { Fact } from '../../lib/fact';
import type { Facts, FlavourAllergens, Text } from '../../lib/facts-types';

/*
 * Made-up answers, for tests and for looking at pages locally (FACTS=sample, lib/facts-use.ts). Never published. Only types are
 * imported, so Node can load this file as it is. What the site already shows is filled in from the site, not repeated here.
 */
const known = <T>(value: T): Fact<T> => ({ status: 'known', value });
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
  contains: ['milk', 'gluten', 'eggs'],
  traces: ['nuts', 'milk'],
  extraIn: { cakesicle: { contains: ['soybeans'], traces: ['peanuts'] } },
};

export const sampleFacts = {
  shapeSizes: known({
    cakepop: { widthCm: 3.8, heightCm: 4.2 },
    disc: { widthCm: 6.5, heightCm: 7 },
    cakesicle: { widthCm: 5, heightCm: 8 },
  }),
  vatRegistered: known(true),
  ingredients: eachFlavour(known(text('брашно, захар, примерна съставка', 'flour, sugar, sample ingredient'))),
  allergens: eachFlavour(known(sampleAllergens)),
  storage: known(text('на примерно място', 'in a sample place')),
  shelfLifeDays: known(99),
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
      { id: 'sample-centre', name: text('център', 'centre'), cents: 111, freeFromCents: 11111 },
      { id: 'sample-elsewhere', name: text('другаде', 'elsewhere'), cents: null },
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
    eik: '000000000',
    address: text('ул. „Примерна“ 1', 'Sample Street 1'),
    vatNumber: 'BG000000000',
  }),
  bfsaRegistration: known('SAMPLE-0000'),
  dataController: known({ name: text('Примерна ООД', 'Sample Ltd'), messagesKeptFor: text('99 месеца', '99 months') }),
  superHostingAccess: known('received' as const),
  photos: known('none' as const),
  photoRights: known({ mayPublish: true, credit: text('Фотограф', 'Photographer') }),
  reviews: known([{ text: 'Sample review, not real.', locale: 'en' as const, name: 'Sample Customer', permission: 'sample' }]),
  about: known([text('за нас', 'about us')]),
  googleProfile: known('https://example.com/sample-profile'),
} satisfies Partial<Facts>;
