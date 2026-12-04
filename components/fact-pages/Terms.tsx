import { contactParts, FactPageShell, Items, money, Rich, Section } from '@/components/FactPage';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { channelPhrase } from '@/lib/box-text';
import { answer } from '@/lib/fact';
import { METHODS } from '@/lib/fact-names';
import { isLive } from '@/lib/fact-pages';
import { answersInUse } from '@/lib/facts-use';
import { htmlLang, type Locale } from '@/lib/i18n';
import { CONTENT_UPDATED, ORDER_CHANNELS } from '@/lib/site';

/* The terms of sale: the seller, prices, how an order becomes a contract, payment, why there is no 14-day withdrawal (perishable,
   made to order), complaints. Only what the owners' answers and those standard rules say; a lawyer and the owners read it before it
   goes live (the read-back says so). It exists once the company, VAT, payment, cancelling and pickup or delivery are known. */

export function TermsPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const t = getDictionary(locale);
  const words = factPageWords[locale];
  const w = words.terms;
  const say = (text: { bg: string; en: string }) => text[locale];
  const list = (items: string[]) => new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).format(items);
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(htmlLang[locale]) + text.slice(1);
  // isLive has made sure of these
  const company = answer(all.company)!;
  const payment = answer(all.payment)!;
  const after = answer(all.afterOrdering)!;
  const vat = answer(all.vat)!;
  const delivery = answer(all.delivery);
  const bfsa = answer(all.bfsaRegistration);
  const confirmed = answer(all.replies)?.confirmedWhen;
  const links = {
    ordering: isLive('/ordering', all) ? <a href={`/${locale}/ordering`}>{w.ordering}</a> : null,
    privacy: <a href={`/${locale}/privacy`}>{w.privacy}</a>,
    kzp: (
      <a href="https://kzp.bg/" rel="noopener" translate="no" lang="en">
        kzp.bg
      </a>
    ),
  };
  const updated = new Intl.DateTimeFormat(htmlLang[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${CONTENT_UPDATED.answers}T00:00:00Z`),
  );
  const ordering = words.ordering;
  return (
    <FactPageShell
      locale={locale}
      page="/terms"
      title={w.title}
      fit={{ en: 5.75, bg: 7.3 }}
      intro={
        <>
          <p className="legal__updated">
            {t.privacy.updated}: <time dateTime={CONTENT_UPDATED.answers}>{updated}</time>
          </p>
          <p>{w.intro}</p>
        </>
      }
    >
      <Section title={w.seller.title}>
        <p>{company.name[locale]}</p>
        <Items
          rows={[
            [words.company.eik, company.eik],
            [w.seller.address, company.address[locale]],
            company.vatNumber !== 'none' && [w.seller.vat, company.vatNumber],
            bfsa !== undefined && [w.seller.bfsa, bfsa],
            [
              w.seller.contact,
              <>
                {contactParts.email}, {contactParts.phone}
              </>,
            ],
          ]}
        />
      </Section>
      <Section title={w.scope.title}>
        <p>{w.scope.body}</p>
      </Section>
      <Section title={w.prices.title}>
        <p>{vat === 'included' ? w.prices.included : w.prices.notRegistered}</p>
        {delivery && delivery !== 'none' && links.ordering && (
          <p>
            <Rich text={w.prices.delivery} parts={links} />
          </p>
        )}
      </Section>
      <Section title={w.contract.title}>
        <p>
          <Rich text={w.contract.body} parts={{ channels: channelPhrase(ORDER_CHANNELS, t, locale) }} />
        </p>
        {confirmed && <Items rows={[[w.contract.confirmed, say(confirmed)]]} />}
        <p>{w.contract.writing}</p>
      </Section>
      <Section title={ordering.payment.title}>
        <Items
          rows={[
            [ordering.payment.methods, capital(list(payment.methods.map((id) => say(METHODS[id]))))],
            [
              ordering.payment.deposit,
              payment.deposit === 'none'
                ? capital(words.none)
                : 'cents' in payment.deposit
                  ? money(payment.deposit.cents, locale)
                  : ordering.payment.percent.replace('{percent}', payment.deposit.percent.toLocaleString(htmlLang[locale])),
            ],
            [ordering.payment.how, say(payment.how)],
          ]}
        />
      </Section>
      {links.ordering && (
        <Section title={w.getting.title}>
          <p>
            <Rich text={w.getting.body} parts={links} />
          </p>
        </Section>
      )}
      <Section title={w.withdrawal.title}>
        <p>{w.withdrawal.law}</p>
        <p>{w.withdrawal.still}</p>
        <Items rows={[[ordering.changes.cancel, say(after.cancel)], [ordering.changes.changeDate, say(after.changeDate)]]} />
      </Section>
      <Section title={w.complaints.title}>
        <p>{say(after.complaints)}</p>
        <p>{w.complaints.rights}</p>
        <p>
          <Rich text={w.complaints.disputes} parts={links} />
        </p>
      </Section>
      <Section title={w.data.title}>
        <p>
          <Rich text={w.data.body} parts={links} />
        </p>
      </Section>
    </FactPageShell>
  );
}
