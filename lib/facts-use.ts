import { answer, known, type Fact } from './fact';
import { allFacts, loadFacts, loadTermsChecked, termsDraft } from './facts-load';
import { allergens, traces, type Allergen, type Facts, type PageFacts, type Review, type Trace } from './facts-types';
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

/** Every pop's allergens, in the law's order. An allergen it contains is not also listed as a trace. Undefined until the whole
    answer is there: nothing missing ever reads as "none". */
export function allergensOf(from: Pick<Facts, 'allergens'> = factsInUse()): { contains: Allergen[]; traces: Trace[] } | undefined {
  const set = answer(from.allergens);
  if (!set?.contains || !set.traces) return undefined;
  const inRecipe: readonly Trace[] = set.contains;
  return {
    contains: allergens.filter((a) => inRecipe.includes(a)),
    traces: traces.filter((a) => set.traces.includes(a) && !inRecipe.includes(a)),
  };
}
