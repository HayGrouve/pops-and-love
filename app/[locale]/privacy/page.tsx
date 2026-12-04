import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { Footer, Header } from '@/components/Home';
import { PageEffects } from '@/components/PageEffects';
import { getDictionary, type PrivacyItem } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { answersInUse } from '@/lib/facts-use';
import { channelsPrivacyParagraph } from '@/lib/box-text';
import { htmlLang, isLocale } from '@/lib/i18n';
import { pageMetadata } from '@/lib/seo';
import { CONTACT, CONTENT_UPDATED } from '@/lib/site';

/* The privacy notice, /bg/privacy and /en/privacy: the home page's nav and footer around a plain text page (the .legal block at
   the end of app/globals.css). The words are in the dictionaries (privacy); the date is CONTENT_UPDATED.privacy (lib/site.ts). Once
   the owners name the data controller (question 21), "Who we are" names it, as the footer and the terms name the company, and
   "Orders and messages" says how long messages are kept; until then the notice is as it was. */

/** Question 21's lines: after the first paragraph of "Who we are", and after the one that follows the messages paragraph */
function controllerLines(locale: 'bg' | 'en') {
  const all = answersInUse();
  const controller = answer(all.dataController);
  if (!controller) return {};
  const w = factPageWords[locale].privacy;
  const company = answer(all.company);
  const name = controller.name[locale];
  const who =
    company && company.name[locale] === name
      ? w.controllerCompany.replace('{name}', name).replace('{eik}', company.eik).replace('{address}', company.address[locale])
      : w.controller.replace('{name}', name);
  return { who, kept: w.kept.replace('{time}', controller.messagesKeptFor[locale]) };
}

export async function generateMetadata({ params }: PageProps<'/[locale]/privacy'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { meta } = getDictionary(locale).privacy;
  return pageMetadata({ locale, path: '/privacy', title: meta.title, description: meta.description });
}

/** The links a paragraph may name: {email}, {phone}, {cpdp} */
const links: Record<string, { href: string; text: string; lang?: string }> = {
  email: { href: `mailto:${CONTACT.email}`, text: CONTACT.email, lang: 'en' },
  phone: { href: `tel:${CONTACT.telephone}`, text: CONTACT.telephoneDisplay },
  cpdp: { href: 'https://www.cpdp.bg/', text: 'cpdp.bg', lang: 'en' },
};

function Paragraph({ text }: { text: string }) {
  return (
    <p>
      {text.split(/\{(\w+)\}/).map((part, i) => {
        const link = i % 2 ? links[part] : undefined;
        if (!link) return <Fragment key={i}>{part}</Fragment>;
        return (
          <a key={i} href={link.href} translate="no" lang={link.lang} rel={link.href.startsWith('http') ? 'noopener' : undefined}>
            {link.text}
          </a>
        );
      })}
    </p>
  );
}

function Items({ items }: { items: PrivacyItem[] }) {
  return (
    <dl>
      {items.map((item) => (
        <div key={item.name}>
          <dt>{item.plain ? <span>{item.name}</span> : <code translate="no">{item.name}</code>}</dt>
          <dd>{item.body}</dd>
        </div>
      ))}
    </dl>
  );
}

export default async function PrivacyPage({ params }: PageProps<'/[locale]/privacy'>) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const t = getDictionary(locale);
  const p = t.privacy;
  const messages = channelsPrivacyParagraph(t, locale);
  const { who, kept } = controllerLines(locale);
  const updated = new Intl.DateTimeFormat(htmlLang[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${CONTENT_UPDATED.privacy}T00:00:00Z`),
  );
  return (
    <>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <Header t={t} locale={locale} page="/privacy" />
      <main id="main" className="legal">
        <div className="legal__head">
          <h1>{p.title}</h1>
          <p className="legal__updated">
            {p.updated}: <time dateTime={CONTENT_UPDATED.privacy}>{updated}</time>
          </p>
          <p className="legal__intro">{p.intro}</p>
        </div>
        <div className="legal__body">
          {p.sections.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.flatMap((block, i) => [
                typeof block === 'string' ? <Paragraph key={i} text={block === '{messages}' ? messages : block} /> : <Items key={i} items={block} />,
                ...(who && section === p.sections[0] && i === 0 ? [<Paragraph key={`${i}-who`} text={who} />] : []),
                ...(kept && section.body[i - 1] === '{messages}' ? [<Paragraph key={`${i}-kept`} text={kept} />] : []),
              ])}
            </section>
          ))}
        </div>
      </main>
      <Footer t={t} locale={locale} page="/privacy" />
      <PageEffects />
    </>
  );
}
