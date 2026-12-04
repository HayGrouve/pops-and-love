import { answer, inForce, type Fact, type ShownFact } from './fact';
import type { AllFacts, PageFacts } from './facts-types';
import type { SiteFacts } from './rules';

/* The answers the terms of sale are written from, and a short code of them. lib/rules.ts termsChecked keeps the code of the answers
   that were checked, so changing one of them later takes the terms down (and stops a launch) until someone checks them again. */

export const TERMS_ANSWERS = ['company', 'vat', 'payment', 'afterOrdering', 'pickup', 'delivery', 'replies', 'bfsaRegistration', 'contacts', 'channels'] as const;
/** Shown before anyone confirms them (lib/rules.ts), and named by the terms all the same: their value in force counts */
const SHOWN = new Set<string>(['contacts', 'channels']);

type From = Pick<(PageFacts & SiteFacts) | AllFacts, (typeof TERMS_ANSWERS)[number]>;

/** Eight hex characters; the same answers give the same code whatever order their fields were written in */
export function termsFingerprint(all: From): string {
  const sorted = (_key: string, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;
  const answers = Object.fromEntries(
    TERMS_ANSWERS.map((key) => [key, (SHOWN.has(key) ? inForce(all[key] as ShownFact<unknown>) : answer(all[key] as Fact<unknown>)) ?? null]),
  );
  const { createHash } = process.getBuiltinModule('node:crypto');
  return createHash('sha256').update(JSON.stringify(answers, sorted)).digest('hex').slice(0, 8);
}
