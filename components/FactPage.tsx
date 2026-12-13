import { Fragment, type CSSProperties, type ReactNode } from 'react';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { htmlLang, type FactPagePath, type Locale } from '@/lib/i18n';
import { formatPrice } from '@/lib/prices';
import { CONTACT } from '@/lib/site';
import { Footer, Header } from './Home';
import { PageEffects } from './PageEffects';

/* What the pages that show the owners' answers share (app/[locale]/[page]: ordering, terms, about): the privacy notice's frame
   and type (.legal in app/globals.css). The links to them are in FactLinks.tsx. Server components. */

export function FactPageShell({
  locale,
  page,
  title,
  intro,
  fit,
  children,
}: {
  locale: Locale;
  page: FactPagePath;
  title: string;
  intro?: ReactNode;
  /** The title's width in em, as --fit-legal measures it (app/globals.css) */
  fit: Record<Locale, number>;
  children: ReactNode;
}) {
  const t = getDictionary(locale);
  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Header t={t} locale={locale} page={page} />
      <main id="main" className="legal" style={{ '--fit-legal': fit[locale] } as CSSProperties}>
        <div className="legal__head">
          <h1>{title}</h1>
          {intro && <div className="legal__intro">{intro}</div>}
        </div>
        <div className="legal__body">{children}</div>
      </main>
      <Footer t={t} locale={locale} page={page} />
      <PageEffects />
    </>
  );
}

/** `id`: for a link to the section itself (/bg/ordering#allergens) */
export function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  return (
    <section id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** Labelled answers, a row each (.legal__facts); a row without a value is left out */
export function Items({ rows }: { rows: readonly (readonly [label: string, value: ReactNode] | false | undefined)[] }) {
  const shown = rows.filter((row): row is readonly [string, ReactNode] => !!row && row[1] !== undefined && row[1] !== null);
  if (shown.length === 0) return null;
  return (
    <dl className="legal__facts">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt>
            <span>{label}</span>
          </dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A sentence whose {placeholders} become the given nodes */
export function Rich({ text, parts }: { text: string; parts: Record<string, ReactNode> }) {
  return text.split(/\{(\w+)\}/).map((piece, i) => <Fragment key={i}>{i % 2 ? (parts[piece] ?? `{${piece}}`) : piece}</Fragment>);
}

/** The contact links a sentence may name */
export const contactParts = {
  email: (
    <a href={`mailto:${CONTACT.email}`} translate="no" lang="en">
      {CONTACT.email}
    </a>
  ),
  phone: (
    <a href={`tel:${CONTACT.telephone}`} translate="no">
      {CONTACT.telephoneDisplay}
    </a>
  ),
};

export const money = (cents: number, locale: Locale) => formatPrice(cents, locale);
export const daysText = (days: number, locale: Locale) => {
  const { one, many } = factPageWords[locale].days;
  return `${days.toLocaleString(htmlLang[locale])} ${days === 1 ? one : many}`;
};
