import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Fragment } from 'react';
import { Footer, Header } from '@/components/Home';
import { PageEffects } from '@/components/PageEffects';
import { buildPriceMode } from '@/lib/prices';
import type { PrivacyItem } from '@/dictionaries';
import { htmlLang, isLocale } from '@/lib/i18n';
import { pageDictionary } from '@/lib/page-copy';
import { pageMetadata } from '@/lib/seo';
import { CONTACT, CONTENT_UPDATED } from '@/lib/site';

/* The privacy notice, /bg/privacy and /en/privacy: the home page's nav and footer around a plain text page (the .legal block at
   the end of app/globals.css). The words are in the dictionaries (privacy), with Create your box's changes in sample and live
   price modes (lib/page-copy.ts); the date is CONTENT_UPDATED.privacy (lib/site.ts). */

export async function generateMetadata({ params }: PageProps<'/[locale]/privacy'>): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { meta } = pageDictionary(locale).privacy;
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
  const t = pageDictionary(locale);
  const p = t.privacy;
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
              {section.body.map((block, i) =>
                typeof block === 'string' ? <Paragraph key={i} text={block} /> : <Items key={i} items={block} />,
              )}
            </section>
          ))}
        </div>
      </main>
      <Footer t={t} locale={locale} page="/privacy" />
      {/* in hidden price mode, a box saved while the section existed is deleted (#29 item 15) */}
      <PageEffects forgetBox={buildPriceMode() === 'hidden'} />
    </>
  );
}
