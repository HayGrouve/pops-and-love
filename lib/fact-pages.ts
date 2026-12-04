import { answer } from './fact';
import type { AllFacts, PageFacts } from './facts-types';
import { allergensComplete, answersInUse } from './facts-use';
import { factPagePaths, type FactPagePath } from './i18n';
import type { SiteFacts } from './rules';

/* Which of the pages built for the owners' answers exist. A page exists once the answers it can't do without are in; until then its
   address is a 404 and nothing links to it. Server code only: it reads the facts. */

/** What a fact page reads: the read-back passes the owners' answers, private notes and all */
export type Answers = (PageFacts & SiteFacts) | AllFacts;

/** The answers each page needs, in plain words for the guide and the read-back */
export const NEEDS: Record<FactPagePath, { bg: string; en: string; questions: readonly number[] }> = {
  '/allergens': { bg: 'алергените на всичките шест вкуса', en: 'the allergens of all six flavours', questions: [9] },
  '/ordering': { bg: 'вземане или доставка, и плащане', en: 'pickup or delivery, and payment', questions: [13, 14, 15] },
  '/terms': {
    bg: 'фирмата, ДДС, плащане, отказ и оплаквания, вземане или доставка',
    en: 'company, VAT, payment, cancelling and complaints, pickup or delivery',
    questions: [7, 13, 14, 15, 16, 19],
  },
  '/about': { bg: 'текстът „За нас“', en: 'the About us text', questions: [27] },
};

export function isLive(path: FactPagePath, all: Answers = answersInUse()): boolean {
  const known = (fact: { status: string }) => fact.status === 'known';
  const gettingIt = known(all.pickup) || known(all.delivery);
  switch (path) {
    case '/allergens':
      return allergensComplete(all);
    case '/ordering':
      return gettingIt && known(all.payment);
    case '/terms':
      return gettingIt && known(all.payment) && known(all.company) && known(all.vat) && known(all.afterOrdering);
    case '/about':
      return (answer(all.about)?.length ?? 0) > 0;
  }
}

/** The fact pages that exist, in the footer's order */
export function livePages(all: Answers = answersInUse()): FactPagePath[] {
  return factPagePaths.filter((path) => isLive(path, all));
}
