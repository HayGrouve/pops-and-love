import type { Allergen, AllergenGroup, Text } from './facts-types';

/* Words in a list of ingredients that bring an allergen. Not a full list: it finds what is easy to forget. */

const SIGNS: readonly { group: AllergenGroup; only?: Allergen; words: RegExp }[] = [
  { group: 'gluten', words: /\bflour|sponge|\bwheat|biscuit|(?<![а-я])брашн|пандишпан|пшени|бисквит/i },
  { group: 'eggs', words: /\beggs?\b|(?<![а-я])яй(ц|ч)|белтъ|жълтъ/i },
  {
    group: 'milk',
    words:
      /\bmilk|(?<!cocoa |peanut )\bbutter(?!nut)|\bcream\b|buttercream|white chocolate|(?<![а-я])мля|(?<![а-я])млеч|(?<!какаово |растително |слънчогледово |кокосово |палмово |рапично )(?<![а-я])масло|маслен|сметан|(?<![а-я])крем(а|ове)?(?![а-я])|бял шоколад/i,
  },
  { group: 'soybeans', words: /\bsoya?\b|\bsoybean|(?<![а-я])со(я|ев)/i },
  { group: 'peanuts', words: /peanut|(?<!шам)фъстъ/i },
  { group: 'nuts', words: /(?<!coco)\bnuts?\b|(?<![а-я])ядки|(?<!кокосов[аи]? )(?<![а-я])орех/i },
  { group: 'nuts', only: 'nuts:almonds', words: /almond|marzipan|бадем|марципан/i },
  { group: 'nuts', only: 'nuts:hazelnuts', words: /hazelnut|лешни/i },
  { group: 'nuts', only: 'nuts:walnuts', words: /walnut/i },
  { group: 'nuts', only: 'nuts:cashews', words: /cashew|кашу/i },
  { group: 'nuts', only: 'nuts:pistachios', words: /pistachio|шамфъстъ/i },
];

/** The allergens these ingredients bring that the list doesn't have, with the word that says so */
export function forgotten(ingredients: Text, listed: readonly Allergen[]): { group: AllergenGroup; allergen: string; word: string }[] {
  return SIGNS.flatMap(({ group, only, words }) => {
    const word = [ingredients.bg, ingredients.en].map((text) => text.replace(/\u00a0/g, ' ').match(words)?.[0]).find((found) => found !== undefined);
    const has = listed.some((name) => (only ? name === only : name === group || name.startsWith(`${group}:`)));
    return word === undefined || has ? [] : [{ group, allergen: only ?? group, word }];
  });
}
