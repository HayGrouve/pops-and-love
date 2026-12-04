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

/** Where in a list of ingredients the given allergens are named, as [start, end) spans of whole words (a match runs on to its
    word's end, never back into a longer one), for the page to emphasise
    (EU Regulation 1169/2011, Art. 21(1)(b)). Only the allergens the owners declared: a word for one they didn't is left as it is. */
export function allergenSpans(text: string, declared: readonly Allergen[], names: (allergen: Allergen | AllergenGroup) => readonly string[]): [number, number][] {
  const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = declared.flatMap((allergen) => {
    const group = allergen.split(':')[0] as AllergenGroup;
    const signs = SIGNS.filter((sign) => sign.group === group && (!sign.only || sign.only === allergen)).map(({ words }) => words);
    const own = [...names(allergen), ...names(group)].filter(Boolean).map((word) => new RegExp(escape(word), 'i'));
    return [...signs, ...own];
  });
  const letter = /[\p{L}\p{M}]/u;
  const spans = patterns.flatMap((pattern) =>
    [...text.matchAll(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`))].flatMap((match): [number, number][] => {
      const start = match.index;
      // inside a longer word ("buck|wheat"): another word, not this allergen
      if (start > 0 && letter.test(text[start - 1])) return [];
      let end = start + match[0].length;
      while (end < text.length && letter.test(text[end])) end++;
      return [[start, end]];
    }),
  );
  // overlapping or touching spans become one
  return spans
    .sort(([a], [b]) => a - b)
    .reduce<[number, number][]>((merged, [start, end]) => {
      const last = merged.at(-1);
      if (last && start <= last[1]) last[1] = Math.max(last[1], end);
      else merged.push([start, end]);
      return merged;
    }, []);
}
