import { answer, type Fact } from './fact';
import type { AllFacts, ClosedDates, PageFacts } from './facts-types';
import { allergensComplete, answersInUse } from './facts-use';
import { factPagePaths, type FactPagePath } from './i18n';
import type { SiteFacts, TermsCheck } from './rules';

/* Which of the pages built for the owners' answers exist. A page exists once the answers it can't do without are in; until then its
   address is a 404 and nothing links to it. Server code only: it reads the facts. */

/** What a fact page reads: the read-back passes the owners' answers, private notes and all, and the terms' check beside them */
export type Answers = ((PageFacts & SiteFacts) | AllFacts) & { termsChecked?: Fact<TermsCheck>; termsDraft?: boolean };

/** The answers each page needs, in plain words for the guide and the read-back */
export const NEEDS: Record<FactPagePath, { bg: string; en: string; questions: readonly number[] }> = {
  '/allergens': { bg: 'алергените на всичките шест вкуса', en: 'the allergens of all six flavours', questions: [9] },
  '/ordering': { bg: 'вземане или доставка, и плащане', en: 'pickup or delivery, and payment', questions: [13, 14, 15] },
  '/terms': {
    bg: 'фирмата, ДДС, плащане, отказ и оплаквания, вземане или доставка, и проверка от юрист',
    en: 'company, VAT, payment, cancelling and complaints, pickup or delivery, and a lawyer’s check',
    questions: [7, 13, 14, 15, 16, 19],
  },
  '/about': { bg: 'текстът „За нас“', en: 'the About us text', questions: [27] },
};

const known = (fact: { status: string }) => fact.status === 'known';

/** A way to get the order: pickup or delivery known, and not "none" */
const gettingIt = (all: Answers) => [answer(all.pickup), answer(all.delivery)].some((way) => way !== undefined && way !== 'none');

/** Every answer the terms are written from is in: what is left is the check (lib/rules.ts termsChecked) */
export function termsReady(all: Answers): boolean {
  return gettingIt(all) && known(all.payment) && known(all.company) && known(all.vat) && known(all.afterOrdering);
}

export function isLive(path: FactPagePath, all: Answers = answersInUse()): boolean {
  switch (path) {
    case '/allergens':
      return allergensComplete(all);
    case '/ordering':
      return gettingIt(all) && known(all.payment);
    case '/terms':
      // a draft shows them unchecked, but only off production (lib/facts-load.ts termsDraft)
      return termsReady(all) && ((!!all.termsChecked && known(all.termsChecked)) || !!all.termsDraft);
    case '/about':
      return (answer(all.about)?.length ?? 0) > 0;
  }
}

/** The fact pages that exist, in the footer's order */
export function livePages(all: Answers = answersInUse()): FactPagePath[] {
  return factPagePaths.filter((path) => isLive(path, all));
}

/** The terms' date: the day they were checked, or `today` on a draft (YYYY-MM-DD) */
export function termsDate(all: Answers, today: string): string {
  return (all.termsChecked && answer(all.termsChecked)?.date) ?? today;
}

/** The closed dates that haven't ended by `today` (YYYY-MM-DD): the pages are built at deploy, so a past one goes at the next deploy */
export function upcoming(dates: readonly ClosedDates[], today: string): ClosedDates[] {
  return dates.filter(({ to }) => to >= today);
}
