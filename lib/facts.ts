import { known, unconfirmed, unknown } from './fact';
import type { Facts } from './facts-types';

// for the answers: the imports stay whatever is known
export { known, unconfirmed, unknown };

/**
 * What only the owners can say and the site doesn't work with, one field per answer (the numbers are the questions'). Prices, shapes,
 * their weights, box sizes, charges, VAT, lead time and contacts are in lib/rules.ts. To fill a field in, unknown or unconfirmed(…) becomes
 * known(the answer). docs/client-answers.md has an example of every one. Write nothing here that the owners haven't said.
 *
 * Words for visitors are { bg: '…', en: '…' }. Money is whole cents (€3.50 is 350). Then run `pnpm facts`.
 */
export const facts: Facts = {
  // 4. Centimetres, the coated part, without the stick. The weights are in lib/rules.ts
  shapeSizes: unknown,

  // 5. The sizes are in lib/rules.ts
  shapesMixInOneBox: known(true),

  // 8. The full list for each flavour, as on a label. For the bubbles' "Made with" later; no page shows them
  ingredients: {
    cocoa: unknown,
    vanilla: unknown,
    brownie: unknown,
    redvelvet: unknown,
    funfetti: unknown,
    oreo: unknown,
  },

  // 9. One list for every pop, every flavour and shape. From the owners' product label of 2026-12-14 (the "Mix" box, vanilla and
  //    chocolate): gluten (wheat), eggs, milk, soy (soy lecithin in the chocolate), "may contain traces of nuts". The label is of
  //    two flavours; the user chose to state it for every flavour (2026-12-14), with a line asking anyone with an allergy to message
  //    before ordering (the ordering page, #allergens).
  //    The words: gluten:… crustaceans eggs fish peanuts soybeans milk nuts:… celery mustard sesame sulphites lupin molluscs
  //    gluten: wheat rye barley oats spelt khorasan. nuts: almonds hazelnuts walnuts cashews pecans brazils pistachios macadamias.
  //    In traces, plain 'gluten' and 'nuts' are allowed too.
  allergens: known({ contains: ['gluten:wheat', 'eggs', 'milk', 'soybeans'], traces: ['nuts'] }),

  // 10. What the site says about the pops, true or false. `pnpm facts` then says which words have to go. The site no longer says
  //     the vanilla is Madagascan (2026-12-11), so that one waits unasked until a sentence would. The chocolate coats are the
  //     owners' own words, in the flavour texts they sent on 2026-12-13 (red velvet: "white or milk chocolate"), and their product
  //     label of 2026-12-14 names couverture, real chocolate: dark 52 %, milk 40 %, white 26 %.
  claims: {
    madagascanVanilla: unknown,
    realChocolate: known(true),
    handmade: known(true),
    bakedForTheDay: unconfirmed(true),
  },

  // 11. Words, and the number of days. Fridge only (0–4 °C), as on the owners' label (2026-12-14); no room-temperature line.
  //     The days go only in shelfLifeDays, so the page gives one time besides the freezer's. From which day they count: to ask.
  storage: known({
    bg: 'В хладилник (0–4 °C), в затворена кутия. Във фризер: 2–3 месеца.',
    en: 'In the fridge (0–4 °C), in a closed box. In the freezer: 2–3 months.',
  }),
  shelfLifeDays: known(3),

  // 12. The days ahead are in lib/rules.ts
  urgentOrders: known({
    possible: true,
    note: { bg: 'Зависи от броя: пиши ни и ще се разберем.', en: 'It depends on how many pops: message us and we’ll work it out.' },
  }),
  closedWeekdays: known(['sun']),
  closedDates: known([
    { from: '2026-12-24', to: '2026-12-25' },
    { from: '2026-12-31', to: '2027-01-01' },
  ]),

  // 13. The address only if they want it on the site
  pickup: known({
    city: { bg: 'Плевен', en: 'Pleven' },
    hours: 'by appointment',
    note: { bg: 'В Плевен предаваме лично или с Еконт.', en: 'In Pleven we hand orders over in person or send them with Econt.' },
  }),

  // 14, 15
  delivery: known({
    how: {
      bg: 'С Еконт, в цялата страна. Доставката се плаща от получателя.',
      en: 'With Econt, anywhere in Bulgaria. The customer pays for the delivery.',
    },
    zones: [{ id: 'bulgaria', name: { bg: 'цялата страна', en: 'the whole country' }, cents: 'agreed' }],
  }),
  payment: known({
    methods: ['cash', 'cash-on-delivery'],
    deposit: 'none',
    how: {
      bg: 'В брой при лично предаване в Плевен, с наложен платеж при доставка с Еконт.',
      en: 'In cash when we hand it over in Pleven, cash on delivery when it comes with Econt.',
    },
  }),

  // 16, 17
  afterOrdering: known({
    cancel: { bg: 'Пиши ни или се обади.', en: 'Message or call us.' },
    changeDate: { bg: 'Пиши ни или се обади.', en: 'Message or call us.' },
    complaints: { bg: 'Пиши ни или се обади.', en: 'Message or call us.' },
  }),
  replies: known({
    who: { bg: 'Който приготвя поръчката', en: 'Whoever makes your order' },
    howFast: { bg: 'До един час.', en: 'Within an hour.' },
    confirmedWhen: {
      bg: 'Когато сме се уговорили за броя, дизайна и деня на доставка.',
      en: 'Once we have agreed the number of pops, the design and the delivery day.',
    },
  }),

  // 19, 20, 21
  company: unknown,
  bfsaRegistration: unknown,
  dataController: unknown,

  // 22. Never write a password here
  superHostingAccess: unknown,

  // 23, 24. After `pnpm photos`
  photos: unknown,
  photoRights: unknown,

  // 25 is retired: the site no longer offers anything but pops (2026-12-13)

  // 26, 27, 28
  reviews: unknown,
  about: unknown,
  googleProfile: unknown,
};
