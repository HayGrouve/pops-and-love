import { known, type Fact } from './fact';
import { facts } from './facts';
import type { Facts } from './facts-types';

/**
 * The owners' facts (lib/facts.ts) in full, or with FACTS=sample the made-up ones (tests/fixtures/sample-facts.ts) to look at a page
 * with every field filled. Pages use lib/facts-use.ts instead, which leaves the private notes out.
 *
 * The sample file is loaded from disk by name, never imported, so no bundle can hold it, and asking for it in production throws.
 */
export function loadFacts(env: Readonly<Record<string, string | undefined>> = process.env): Facts {
  refuseSampleInProduction(env);
  if (!env.FACTS) return facts;
  if (env.FACTS !== 'sample') throw new Error(`FACTS=${env.FACTS}: only "sample" is known`);
  const { createRequire } = process.getBuiltinModule('node:module');
  const load = createRequire(`${process.cwd()}/`);
  const { sampleFacts } = load('./tests/fixtures/sample-facts.ts') as { sampleFacts: Partial<Facts> };
  return { ...confirmed(facts), ...sampleFacts };
}

/** Called by next.config.ts too, so a production build with FACTS=sample fails whether or not a page reads a fact */
export function refuseSampleInProduction(env: Readonly<Record<string, string | undefined>>) {
  if (env.FACTS && env.VERCEL_ENV === 'production') throw new Error('FACTS is set in production: made-up facts must never be published');
}

/** The same facts with every value the site already shows taken as confirmed */
function confirmed(all: Facts): Facts {
  const confirm = (value: unknown): unknown => {
    const fact = value as Fact<unknown>;
    if (fact.status === 'known') return fact;
    if (fact.status === 'unknown') return 'shown' in fact ? known(fact.shown) : fact;
    return Object.fromEntries(Object.entries(value as object).map(([key, inner]) => [key, confirm(inner)]));
  };
  return Object.fromEntries(Object.entries(all).map(([key, value]) => [key, confirm(value)])) as unknown as Facts;
}
