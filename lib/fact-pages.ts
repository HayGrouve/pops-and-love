import { answer, type Fact } from './fact';
import type { AllFacts, ClosedDates, PageFacts } from './facts-types';
import { factPageWords } from '@/dictionaries/fact-pages';
import { allergensComplete, answersInUse, ingredientsComplete } from './facts-use';
import { factPagePaths, type FactPagePath, type Locale } from './i18n';
import type { SiteFacts, TermsCheck } from './rules';
import { termsFingerprint } from './terms-check';

/* Which of the pages built for the owners' answers exist. A page exists once the answers it can't do without are in; until then its
   address is a 404 and nothing links to it. Server code only: it reads the facts. */

/** What a fact page reads: the read-back passes the owners' answers, private notes and all, and the terms' check beside them */
export type Answers = ((PageFacts & SiteFacts) | AllFacts) & { termsChecked?: Fact<TermsCheck>; termsDraft?: boolean };

/** The answers each page needs, in plain words for the guide and the read-back */
export const NEEDS: Record<FactPagePath, { bg: string; en: string; questions: readonly number[] }> = {
  '/allergens': { bg: 'алергените на всичките шест вкуса и фирмата (производителя)', en: 'the allergens of all six flavours, and the company (the producer)', questions: [9, 19] },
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

/** The check is there, and of these very answers: one changed since hides the terms again */
export function termsCheckedNow(all: Answers): boolean {
  const check = all.termsChecked && answer(all.termsChecked);
  return !!check && check.answers === termsFingerprint(all);
}

/** Every answer the terms are written from is in: what is left is the check (lib/rules.ts termsChecked) */
export function termsReady(all: Answers): boolean {
  return gettingIt(all) && known(all.payment) && known(all.company) && known(all.vat) && known(all.afterOrdering);
}

export function isLive(path: FactPagePath, all: Answers = answersInUse()): boolean {
  switch (path) {
    case '/allergens':
      // the producer's name and address belong with the allergens (EU Regulation 1169/2011, Art. 9(1)(h))
      return allergensComplete(all) && known(all.company);
    case '/ordering':
      return gettingIt(all) && known(all.payment);
    case '/terms':
      // a draft shows them unchecked, but only off production (lib/facts-load.ts termsDraft)
      return termsReady(all) && (termsCheckedNow(all) || !!all.termsDraft);
    case '/about':
      return (answer(all.about)?.length ?? 0) > 0;
  }
}

/** What the allergens page's head says: allergens only, or allergens and ingredients once every flavour's are in */
export function allergensHead(locale: Locale, all: Answers = answersInUse()) {
  const w = factPageWords[locale].allergens;
  return ingredientsComplete(all) ? w.full : w;
}

/** The fact pages that exist, in the footer's order */
export function livePages(all: Answers = answersInUse()): FactPagePath[] {
  return factPagePaths.filter((path) => isLive(path, all));
}

/** The terms' date: the day they were checked, if that check is of these answers; otherwise they are a draft, dated `today` */
export function termsDate(all: Answers, today: string): string {
  return termsCheckedNow(all) ? answer(all.termsChecked!)!.date : today;
}

/** The closed dates that haven't ended by `today` (YYYY-MM-DD): the pages are built at deploy, so a past one goes at the next deploy */
export function upcoming(dates: readonly ClosedDates[], today: string): ClosedDates[] {
  return dates.filter(({ to }) => to >= today);
}
