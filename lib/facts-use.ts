import { flavourIds, type FlavourId } from '@/dictionaries';
import { answer, known, type Fact } from './fact';
import { ALLERGENS } from './fact-names';
import { allFacts, loadFacts, loadTermsChecked, termsDraft } from './facts-load';
import { allergens, traces, type Allergen, type AllergenGroup, type Facts, type PageFacts, type Review, type Trace } from './facts-types';
import { allergenSpans } from './facts-words';
import { popShapes, type PopShape } from './pop-shape';
import type { SiteFacts, TermsCheck } from './rules';

type Env = Readonly<Record<string, string | undefined>>;

/* What pages read the owners' facts through. Server code only, read at build: tests/logic/facts.spec.ts fails if a file the browser
   gets can reach this one. */

/** The facts this build uses, without what is private */
export function factsInUse(env: Env = process.env): PageFacts {
  const all = loadFacts(env);
  return { ...all, reviews: shown(all.reviews) };
}

/** Every answer this build uses, the site's (lib/rules.ts) and the terms' check too, without what is private: what the fact pages read */
export function answersInUse(env: Env = process.env): PageFacts & SiteFacts & { termsChecked: Fact<TermsCheck>; termsDraft: boolean } {
  const all = allFacts(env);
  return { ...all, reviews: shown(all.reviews), termsChecked: loadTermsChecked(env), termsDraft: termsDraft(env) };
}

/** What visitors see of the reviews: no permission, no order, and only those from an order we have */
export function shown(fact: Facts['reviews']): PageFacts['reviews'] {
  const reviews = answer(fact);
  // a review without its order is no customer's we can point to, without permission no one's to show: neither is shown
  return reviews ? known(reviews.filter(({ ordered, permission }: Review) => !!ordered?.trim() && !!permission?.trim()).map(({ text, locale, name }: Review) => ({ text, locale, name }))) : { status: 'unknown' };
}

/** A flavour's allergens in one shape, in the law's order: the flavour's own and the shape's extra. An allergen it contains is not
    also listed as a trace. Undefined until the whole answer for that flavour is there: nothing missing ever reads as "none". */
export function allergensOf(
  flavour: FlavourId,
  shape: PopShape,
  from: Pick<Facts, 'allergens'> = factsInUse(),
): { contains: Allergen[]; traces: Trace[] } | undefined {
  const set = answer(from.allergens[flavour]);
  if (!set?.extraIn) return undefined;
  const parts = [set, ...(set.extraIn[shape] ? [set.extraIn[shape]] : [])];
  if (parts.some((part) => !part.contains || !part.traces)) return undefined;
  const inRecipe = parts.flatMap((part) => part.contains);
  const byAccident = parts.flatMap((part) => part.traces);
  return {
    contains: allergens.filter((a) => inRecipe.includes(a)),
    traces: traces.filter((a) => byAccident.includes(a) && !(inRecipe as Trace[]).includes(a)),
  };
}

/** Whether every flavour's allergens are known: the site shows the list only when it can show all of it */
export function allergensComplete(from: Pick<Facts, 'allergens'> = factsInUse()): boolean {
  return flavourIds.every((flavour) => popShapes.every((shape) => allergensOf(flavour, shape, from) !== undefined));
}

/** Where an ingredients list names the allergens declared for it, as [start, end) spans, for the page to put in bold: by their names
    in either language ("пшеница", "eggs") and the words that bring them (lib/facts-words.ts) */
export function allergensIn(text: string, declared: readonly Allergen[]): [number, number][] {
  const names = (allergen: Allergen | AllergenGroup) => (['bg', 'en'] as const).flatMap((l) => ALLERGENS[allergen][l].split(/[()]/).map((word) => word.trim()));
  return allergenSpans(text, declared, names);
}

/** Every flavour's ingredients are in: until then the allergens page doesn't promise them */
export function ingredientsComplete(from: Pick<Facts, 'ingredients'> = factsInUse()): boolean {
  return flavourIds.every((flavour) => answer(from.ingredients[flavour]) !== undefined);
}
