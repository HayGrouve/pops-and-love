import { facts } from './facts';
import type { AllFacts, Facts } from './facts-types';
import type { Fact } from './fact';
import { siteFacts, termsChecked, type SiteFacts, type TermsCheck } from './rules';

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

/** The terms' check (lib/rules.ts), or the sample's */
export function loadTermsChecked(env: Env = process.env): Fact<TermsCheck> {
  return sampleAnswers(env)?.sampleTermsChecked ?? termsChecked;
}

/** FACTS=terms-draft: the owners' own answers, with the terms page shown before its check, marked as a draft, for the owners and a
    lawyer to read on a preview (docs/client-answers.md, "The terms' check"). Never in production, like the sample. */
export function termsDraft(env: Env = process.env): boolean {
  refuseSampleInProduction(env);
  return env.FACTS === 'terms-draft';
}

function sampleAnswers(env: Env): { sampleFacts: Facts; sampleSiteFacts: SiteFacts; sampleTermsChecked: Fact<TermsCheck> } | undefined {
  if (!env.FACTS || termsDraft(env)) return undefined;
  if (env.FACTS !== 'sample') throw new Error(`FACTS=${env.FACTS}: only "sample" and "terms-draft" are known`);
  const { createRequire } = process.getBuiltinModule('node:module');
  return createRequire(`${process.cwd()}/`)('./tests/fixtures/sample-facts.ts');
}

/** Called by next.config.ts too, so a build with FACTS fails whether or not a page reads a fact. An allow-list: FACTS works off
    Vercel (a local build or test run) or on a Vercel preview, and nowhere else. `vercel build --prod` sets VERCEL but neither
    VERCEL_ENV nor VERCEL_TARGET_ENV, so only "is it a preview" can be trusted, not "is it production". */
export function refuseSampleInProduction(env: Env) {
  if (!env.FACTS) return;
  const onVercel = !!(env.VERCEL || env.VERCEL_ENV || env.VERCEL_TARGET_ENV);
  const preview = env.VERCEL_ENV === 'preview' && (env.VERCEL_TARGET_ENV ?? 'preview') === 'preview';
  if (onVercel && !preview) throw new Error('FACTS is set outside a Vercel preview: made-up facts and drafts must never be published');
}
