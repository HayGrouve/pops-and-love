import { known, unconfirmed, unknown } from './fact';
import type { Facts } from './facts-types';

// for the answers: the imports stay whatever is known
export { known, unconfirmed, unknown };

/**
 * What only the owners can say and the site doesn't work with, one field per answer (the numbers are the questions'). Prices, shapes,
 * box sizes, charges, VAT, lead time and contacts are in lib/rules.ts. To fill a field in, unknown or unconfirmed(…) becomes
 * known(the answer). docs/client-answers.md has an example of every one. Write nothing here that the owners haven't said.
 *
 * Words for visitors are { bg: '…', en: '…' }. Money is whole cents (€3.50 is 350). Then run `pnpm facts`.
 */
export const facts: Facts = {
  // 4. Centimetres, the coated part, without the stick
  shapeSizes: unknown,

  // 5. The sizes are in lib/rules.ts
  shapesMixInOneBox: unconfirmed(true),

  // 8. The full list for each flavour, as on a label
  ingredients: {
    raspberry: unknown,
    blueberry: unknown,
    caramel: unknown,
    strawberry: unknown,
    vanilla: unknown,
    lemon: unknown,
  },

  // 9. The words: gluten:… crustaceans eggs fish peanuts soybeans milk nuts:… celery mustard sesame sulphites lupin molluscs
  //    gluten: wheat rye barley oats spelt khorasan. nuts: almonds hazelnuts walnuts cashews pecans brazils pistachios macadamias.
  //    In traces, plain 'gluten' and 'nuts' are allowed too.
  allergens: {
    raspberry: unknown,
    blueberry: unknown,
    caramel: unknown,
    strawberry: unknown,
    vanilla: unknown,
    lemon: unknown,
  },

  // 10. What the site says about the pops, true or false. `pnpm facts` then says which words have to go.
  claims: {
    madagascanVanilla: unconfirmed(true),
    realChocolate: unconfirmed(true),
    handmade: unconfirmed(true),
    bakedForTheDay: unconfirmed(true),
  },

  // 11. Words, and the number of days
  storage: unknown,
  shelfLifeDays: unknown,

  // 12. The days ahead are in lib/rules.ts
  urgentOrders: unknown,
  closedWeekdays: unknown,
  closedDates: unknown,

  // 13. The address only if they want it on the site
  pickup: unknown,

  // 14, 15
  delivery: unknown,
  payment: unknown,

  // 16, 17
  afterOrdering: unknown,
  replies: unknown,

  // 19, 20, 21
  company: unknown,
  bfsaRegistration: unknown,
  dataController: unknown,

  // 22. Never write a password here
  superHostingAccess: unknown,

  // 23, 24. After `pnpm photos`
  photos: unknown,
  photoRights: unknown,

  // 25. The site says "Ask about macarons and celebration cakes too"
  otherBakes: unconfirmed({ macarons: true, celebrationCakes: true }),

  // 26, 27, 28
  reviews: unknown,
  about: unknown,
  googleProfile: unknown,
};
