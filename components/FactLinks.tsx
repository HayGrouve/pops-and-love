import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { allergensShown, livePages } from '@/lib/fact-pages';
import { answersInUse } from '@/lib/facts-use';
import type { FactPagePath, Locale, PagePath } from '@/lib/i18n';
import { Icon, type IconName } from './Icon';

/* The links to the pages that show the owners' answers and to the ordering page's allergens, and the footer's company line: each
   appears only once its answers are in. Server components. */

const ICONS: Record<FactPagePath, IconName> = { '/ordering': 'calendar', '/terms': 'document', '/about': 'heart' };

/** The allergens, a section of the ordering page */
const allergensHref = (locale: Locale) => `/${locale}/ordering#allergens`;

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

/** The link under the flavour guide to the allergens on the ordering page; nothing until that page has them */
export function AllergensLink({ locale, className }: { locale: Locale; className?: string }) {
  if (!allergensShown()) return null;
  return (
    <p className={className}>
      <a href={allergensHref(locale)}>
        <Icon name="info" />
        {factPageWords[locale].allergensLink}
      </a>
    </p>
  );
}

/** The links the box's last step shows by the send buttons: the allergens (on the ordering page), the ordering information, the
    terms, as far as they exist, in their footer words (the terms' shorter) so they fit one line on a phone */
export function infoLinks(locale: Locale): { href: string; text: string }[] {
  const words = factPageWords[locale];
  return [
    ...(allergensShown() ? [{ href: allergensHref(locale), text: words.goodToKnow.allergens }] : []),
    ...livePages()
      .filter((path) => path !== '/about')
      .map((path) => ({ href: `/${locale}${path}`, text: path === '/terms' ? words.goodToKnow.terms : words.links[path] })),
  ];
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
