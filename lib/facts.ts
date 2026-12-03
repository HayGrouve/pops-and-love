import { boxSizes } from '@/lib/box';
import { known, unconfirmed, unknown } from './fact';
import type { Facts } from './facts-types';
import { boxCharges, cakePopPrices, popPrices, prices } from './prices';
import { CONTACT, LEAD_DAYS, ORDER_CHANNELS } from './site';

// nothing may be known yet, and the import has to stay for the first answer
export { known };

/**
 * What only the owners can say, one field per answer. To fill it in:
 *
 *   unknown             →  known(the answer), in the form the comment above the field shows.
 *   unconfirmed(value)  →  known(value): change only the word. The value is written elsewhere (the comment says where). If the
 *                          owners gave a different one, change it there too.
 *
 * Words for visitors are { bg: '…', en: '…' }. Money is whole cents (€3.50 is 350). Then run `pnpm facts`. The guide, question by
 * question, is docs/client-answers.md. Write nothing here that the owners haven't said.
 */
export const facts: Facts = {
  // 1. Cake pop prices. Numbers: lib/prices.ts popPrices
  cakePopPrices: unconfirmed(cakePopPrices),

  // 2. Disc and cakesicle prices. Numbers: lib/prices.ts popPrices, sample(…) → owner(…)
  discAndCakesiclePrices: unconfirmed(popPrices),

  // 3. Every flavour in every shape? One that isn't: notSold in lib/prices.ts popPrices
  soldPairs: unconfirmed(popPrices),

  // 4. known({ cakepop: { widthCm: 1, heightCm: 1 }, disc: { … }, cakesicle: { … } })   the coated part, without the stick
  shapeSizes: unknown,

  // 5. Every even number from 6 to the biggest box: lib/box.ts LARGEST_BOX
  boxSizes: unconfirmed(boxSizes),
  shapesMixInOneBox: unconfirmed(true),

  // 6. The box's own price and discounts: lib/prices.ts boxCharges
  boxCharges: unconfirmed(boxCharges),

  // 7. known(true) or known(false)
  vatRegistered: unknown,
  //    lib/prices.ts prices.vatIncluded
  pricesIncludeVat: unconfirmed(prices.vatIncluded),

  // 8. The full list for each flavour, as on a label: known({ bg: 'захар, …', en: 'sugar, …' })
  ingredients: {
    raspberry: unknown,
    blueberry: unknown,
    caramel: unknown,
    strawberry: unknown,
    vanilla: unknown,
    lemon: unknown,
  },

  // 9. known({ contains: ['…'], traces: ['…'] }), and extraIn: { cakesicle: { contains: ['…'] } } for what a shape has on top.
  //    The words: gluten crustaceans eggs fish peanuts soybeans milk nuts celery mustard sesame sulphites lupin molluscs
  allergens: {
    raspberry: unknown,
    blueberry: unknown,
    caramel: unknown,
    strawberry: unknown,
    vanilla: unknown,
    lemon: unknown,
  },

  // 10. What the site says about the pops: known(true), or known(false) and take the words out (docs/client-answers.md says where)
  claims: {
    madagascanVanilla: unconfirmed(true),
    realChocolate: unconfirmed(true),
    handmade: unconfirmed(true),
    bakedForTheDay: unconfirmed(true),
  },

  // 11. known({ bg: '…', en: '…' }), and the number of days the pops keep: known(1)
  storage: unknown,
  shelfLifeDays: unknown,

  // 12. Days ahead: lib/site.ts LEAD_DAYS
  leadDays: unconfirmed(LEAD_DAYS),
  //     known({ possible: false }) or known({ possible: true, note: { bg: '…', en: '…' } })
  urgentOrders: unknown,
  //     known([]) for none, or known(['mon', 'sun'])
  closedWeekdays: unknown,
  //     known([]) for none, or known([{ from: '2027-01-01', to: '2027-01-03' }])
  closedDates: unknown,

  // 13. known('none'), or known({ city: { bg, en }, hours: { mon: [{ from: '10:00', to: '18:00' }] } }), with address: { bg, en }
  //     only if they want it on the site
  pickup: unknown,

  // 14. known('none'), or known({ how: { bg, en }, zones: [{ id: 'centre', name: { bg, en }, cents: 500 }] }); cents: null when it
  //     is agreed for each order; freeFromCents if it is free from some price up
  delivery: unknown,

  // 15. known({ methods: ['cash', 'card', 'bank-transfer', 'revolut', 'cash-on-delivery'], deposit: { percent: 50 } (or
  //     { cents: 1000 }, or 'none'), how: { bg, en } })
  payment: unknown,

  // 16. known({ cancel: { bg, en }, changeDate: { bg, en }, complaints: { bg, en } })
  afterOrdering: unknown,

  // 17. known({ who: { bg, en }, howFast: { bg, en }, confirmedWhen: { bg, en } })
  replies: unknown,

  // 18. The phone, email, Instagram and TikTok: lib/site.ts CONTACT. Viber and WhatsApp: lib/site.ts ORDER_CHANNELS
  contacts: unconfirmed(CONTACT),
  orderChannels: unconfirmed(ORDER_CHANNELS),

  // 19. known({ name: { bg, en }, eik: '…', address: { bg, en }, vatNumber: 'BG…' or 'none' })
  company: unknown,

  // 20. The registration's number, as on the certificate: known('…')
  bfsaRegistration: unknown,

  // 21. known({ name: { bg, en }, messagesKeptFor: { bg: '… месеца', en: '… months' } })
  dataController: unknown,

  // 22. known('received') once we can sign in. Never write a password here.
  superHostingAccess: unknown,

  // 23. known('received') after `node scripts/photos/photos.mjs`, or known('none') if there won't be any
  photos: unknown,

  // 24. known({ mayPublish: true }), with credit: { bg, en } if the photographer wants a name shown
  photoRights: unknown,

  // 25. The site says "Ask about macarons and celebration cakes too"
  otherBakes: unconfirmed({ macarons: true, celebrationCakes: true }),

  // 26. known([]) for none, or known([{ text: '…', locale: 'bg', name: '…', permission: 'Viber, 2026-12-10' }])
  reviews: unknown,

  // 27. Paragraphs: known([{ bg: '…', en: '…' }])
  about: unknown,

  // 28. known('https://…') or known('none')
  googleProfile: unknown,
};
