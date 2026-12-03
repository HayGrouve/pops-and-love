import { flavourIds, type FlavourId } from '@/dictionaries';
import { answer, known, type Fact } from './fact';
import { facts } from './facts';
import { allergens, type Allergen, type Facts } from './facts-types';
import type { PopShape } from './pop-shape';

/**
 * The facts a build uses: the owners' (lib/facts.ts), or with FACTS=sample the made-up ones (tests/fixtures/sample-facts.ts) to look
 * at a page with every field filled. Server code only, read at build.
 *
 * The sample file is loaded from disk by name, never imported, so no bundle can hold it, and asking for it in production throws.
 */
export function factsInUse(env: Readonly<Record<string, string | undefined>> = process.env): Facts {
  if (!env.FACTS) return facts;
  if (env.FACTS !== 'sample') throw new Error(`FACTS=${env.FACTS}: only "sample" is known`);
  if (env.VERCEL_ENV === 'production') throw new Error('FACTS=sample in production: made-up facts must never be published');
  const { createRequire } = process.getBuiltinModule('node:module');
  const load = createRequire(`${process.cwd()}/`);
  const { sampleFacts } = load('./tests/fixtures/sample-facts.ts') as { sampleFacts: Partial<Facts> };
  return { ...confirmed(facts), ...sampleFacts };
}

/** The same facts with every value the site already shows taken as confirmed (the sample build fills those in from the real site) */
function confirmed(all: Facts): Facts {
  const confirm = (value: unknown): unknown => {
    const fact = value as Fact<unknown>;
    if (fact.status === 'known') return fact;
    if (fact.status === 'unknown') return 'shown' in fact ? known(fact.shown) : fact;
    return Object.fromEntries(Object.entries(value as object).map(([key, inner]) => [key, confirm(inner)]));
  };
  return Object.fromEntries(Object.entries(all).map(([key, value]) => [key, confirm(value)])) as unknown as Facts;
}

/** A flavour's allergens in one shape, in the law's order: the flavour's own and the shape's extra. An allergen it contains is not
    also listed as a trace. Undefined until the owners have answered for that flavour. */
export function allergensOf(
  flavour: FlavourId,
  shape: PopShape,
  from: Pick<Facts, 'allergens'> = facts,
): { contains: Allergen[]; traces: Allergen[] } | undefined {
  const set = answer(from.allergens[flavour]);
  if (!set) return undefined;
  const extra = set.extraIn?.[shape];
  const contains = [...set.contains, ...(extra?.contains ?? [])];
  const traces = [...(set.traces ?? []), ...(extra?.traces ?? [])];
  return {
    contains: allergens.filter((a) => contains.includes(a)),
    traces: allergens.filter((a) => traces.includes(a) && !contains.includes(a)),
  };
}

/** Whether every flavour's allergens are known: the site shows the list only when it can show all of it */
export function allergensComplete(from: Pick<Facts, 'allergens'> = facts): boolean {
  return flavourIds.every((flavour) => from.allergens[flavour].status === 'known');
}
