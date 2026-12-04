import { flavourIds, type FlavourId } from '@/dictionaries';
import { answer, known } from './fact';
import { allFacts, loadFacts } from './facts-load';
import { allergens, traces, type Allergen, type Facts, type PageFacts, type Review, type Trace } from './facts-types';
import { popShapes, type PopShape } from './pop-shape';
import type { SiteFacts } from './rules';

type Env = Readonly<Record<string, string | undefined>>;

/* What pages read the owners' facts through. Server code only, read at build: tests/logic/facts.spec.ts fails if a file the browser
   gets can reach this one. */

/** The facts this build uses, without what is private */
export function factsInUse(env: Env = process.env): PageFacts {
  const all = loadFacts(env);
  return { ...all, reviews: shown(all.reviews) };
}

/** Every answer this build uses, the site's (lib/rules.ts) too, without what is private: what the fact pages read */
export function answersInUse(env: Env = process.env): PageFacts & SiteFacts {
  const all = allFacts(env);
  return { ...all, reviews: shown(all.reviews) };
}

function shown(fact: Facts['reviews']): PageFacts['reviews'] {
  const reviews = answer(fact);
  return reviews ? known(reviews.map(({ text, locale, name }: Review) => ({ text, locale, name }))) : { status: 'unknown' };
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
