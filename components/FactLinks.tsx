import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { isLive, livePages } from '@/lib/fact-pages';
import { answersInUse } from '@/lib/facts-use';
import type { FactPagePath, Locale, PagePath } from '@/lib/i18n';
import { Icon, type IconName } from './Icon';

/* The links to the pages that show the owners' answers, and the footer's company line: each appears only once its answers are in.
   Server components. */

const ICONS: Record<FactPagePath, IconName> = { '/allergens': 'info', '/ordering': 'calendar', '/terms': 'document', '/about': 'heart' };

/** The footer's links to the fact pages that exist */
export function FactLinks({ locale, page }: { locale: Locale; page?: PagePath | null }) {
  const words = factPageWords[locale].links;
  return livePages().map((path) => (
    <a key={path} href={`/${locale}${path}`} aria-current={page === path ? 'page' : undefined}>
      <Icon name={ICONS[path]} />
      {words[path]}
    </a>
  ));
}

/** The link to the allergens, where the flavours are listed; nothing until that page exists */
export function AllergensLink({ locale, className }: { locale: Locale; className?: string }) {
  if (!isLive('/allergens')) return null;
  return (
    <p className={className}>
      <a href={`/${locale}/allergens`}>
        <Icon name="info" />
        {factPageWords[locale].allergensLink}
      </a>
    </p>
  );
}

/** The links the box's last step shows before sending: the allergens, the ordering information, the terms, as far as they exist */
export function infoLinks(locale: Locale): { href: string; text: string }[] {
  const words = factPageWords[locale];
  const text = { '/allergens': words.allergensLink, '/ordering': words.links['/ordering'], '/terms': words.terms.title } as const;
  return livePages()
    .filter((path) => path !== '/about')
    .map((path) => ({ href: `/${locale}${path}`, text: text[path as keyof typeof text] }));
}

/** The seller's registered name, EIK, address and VAT number, under the footer's links once the owners have given them */
export function CompanyLine({ locale }: { locale: Locale }) {
  const company = answer(answersInUse().company);
  if (!company) return null;
  const { eik, vat } = factPageWords[locale].company;
  const parts = [company.name[locale], `${eik} ${company.eik}`, company.address[locale]];
  if (company.vatNumber !== 'none') parts.push(`${vat} ${company.vatNumber}`);
  return <p className="footer__company">{parts.join(' · ')}</p>;
}
