import { facts } from './facts';
import type { AllFacts, Facts } from './facts-types';
import { siteFacts, type SiteFacts } from './rules';

type Env = Readonly<Record<string, string | undefined>>;

/**
 * The owners' facts (lib/facts.ts) in full, or with FACTS=sample the made-up ones (tests/fixtures/sample-facts.ts) to look at a page
 * with every field filled. Pages use lib/facts-use.ts instead, which leaves the private notes out.
 *
 * The sample file is loaded from disk by name, never imported, so no bundle can hold it, and asking for it in production throws.
 */
export function loadFacts(env: Env = process.env): Facts {
  return sampleAnswers(env)?.sampleFacts ?? facts;
}

/** Every answer in one record: the facts, and what the site works with (lib/rules.ts) */
export function allFacts(env: Env = process.env): AllFacts {
  const sample = sampleAnswers(env);
  return sample ? { ...sample.sampleFacts, ...sample.sampleSiteFacts } : { ...facts, ...siteFacts };
}

function sampleAnswers(env: Env): { sampleFacts: Facts; sampleSiteFacts: SiteFacts } | undefined {
  refuseSampleInProduction(env);
  if (!env.FACTS) return undefined;
  if (env.FACTS !== 'sample') throw new Error(`FACTS=${env.FACTS}: only "sample" is known`);
  const { createRequire } = process.getBuiltinModule('node:module');
  return createRequire(`${process.cwd()}/`)('./tests/fixtures/sample-facts.ts');
}

/** Called by next.config.ts too, so a production build with FACTS=sample fails whether or not a page reads a fact */
export function refuseSampleInProduction(env: Env) {
  if (env.FACTS && env.VERCEL_ENV === 'production') throw new Error('FACTS is set in production: made-up facts must never be published');
}
