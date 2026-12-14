import { Fragment } from 'react';
import { contactParts, daysText, FactPageShell, Items, money, Rich, Section } from '@/components/FactPage';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { ALLERGENS, DAYS, METHODS } from '@/lib/fact-names';
import { upcoming } from '@/lib/fact-pages';
import { allergensOf, answersInUse } from '@/lib/facts-use';
import { weekdays, type Trace } from '@/lib/facts-types';
import { htmlLang, type Locale } from '@/lib/i18n';
import { popShapes } from '@/lib/pop-shape';
import { flavoursSold } from '@/lib/prices';
import { rulesFrom } from '@/lib/rules';

/* How ordering works: when to order, replies, pickup, delivery, payment, changes, allergens, storage. It exists once pickup or
   delivery and payment are known; every other part shows once its answer is. */

/** Words in a sentence, joined as the language joins a list; a one-letter word before the last („и“) keeps to the word after it.
    `bold`: each in bold, as EU Regulation 1169/2011 (Art. 21) asks of allergen names. */
function Joined({ items, locale, bold = false }: { items: readonly string[]; locale: Locale; bold?: boolean }) {
  const parts = new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).formatToParts(items);
  return parts.map(({ type, value }, i) =>
    type === 'element' && bold ? <strong key={i}>{value}</strong> : <Fragment key={i}>{type === 'element' ? value : value.replace(/ (\p{L}) $/u, ' $1\u00a0')}</Fragment>,
  );
}

export function OrderingPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const w = factPageWords[locale].ordering;
  const words = factPageWords[locale];
  const say = (text: { bg: string; en: string }) => text[locale];
  const list = (items: string[]) => new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).format(items);
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(htmlLang[locale]) + text.slice(1);
  const dates = new Intl.DateTimeFormat(htmlLang[locale], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const day = (date: string) => new Date(`${date}T00:00:00Z`);

  const leadDays = answer(all.leadDays);
  const urgent = answer(all.urgentOrders);
  const daysOff = answer(all.closedWeekdays);
  // the page is built at deploy: a date that passes goes at the next one (docs/client-answers.md, question 12)
  const closed = upcoming(answer(all.closedDates) ?? [], new Date().toISOString().slice(0, 10));
  const replies = answer(all.replies);
  const pickup = answer(all.pickup);
  const delivery = answer(all.delivery);
  const payment = answer(all.payment);
  const after = answer(all.afterOrdering);
  const storage = answer(all.storage);
  const shelfLife = answer(all.shelfLifeDays);
  const allergens = allergensOf(all);
  // the statement names every shape made, so nobody reads "cake pop" as the round one only; each name kept on one line
  const sold = rulesFrom(all);
  const shapeWords = getDictionary(locale).box.popShapes;
  const shapes = popShapes.filter((shape) => flavoursSold(shape, sold).length > 0).map((shape) => shapeWords[shape].one.replace(/ /g, '\u00a0'));
  const names = (items: readonly Trace[]) => <Joined items={items.map((name) => ALLERGENS[name][locale])} locale={locale} bold />;

  return (
    <FactPageShell locale={locale} page="/ordering" title={w.title} intro={<p>{w.intro}</p>} fit={{ en: 4.05, bg: 4.65 }}>
      {(leadDays !== undefined || urgent || daysOff || closed.length > 0) && (
        <Section title={w.when.title}>
          <Items
            rows={[
              leadDays !== undefined && [w.when.leadTime, <Rich key="d" text={w.when.ahead} parts={{ days: daysText(leadDays, locale) }} />],
              urgent && [w.when.urgent, [urgent.possible ? w.when.urgentYes : w.when.urgentNo, urgent.note && say(urgent.note)].filter(Boolean).join(' ')],
              daysOff && [w.when.daysOff, daysOff.length > 0 ? capital(list(weekdays.filter((id) => daysOff.includes(id)).map((id) => say(DAYS[id])))) : capital(words.none)],
              closed.length > 0 && [w.when.closed, list(closed.map(({ from, to }) => (from === to ? dates.format(day(from)) : dates.formatRange(day(from), day(to)))))],
            ]}
          />
        </Section>
      )}
      {replies && (
        <Section title={w.replies.title}>
          <Items rows={[[w.replies.who, say(replies.who)], [w.replies.howFast, say(replies.howFast)], [w.replies.confirmed, say(replies.confirmedWhen)]]} />
        </Section>
      )}
      {pickup && pickup !== 'none' && (
        <Section title={w.pickup.title}>
          <Items
            rows={[
              [w.pickup.city, say(pickup.city)],
              pickup.address && [w.pickup.address, say(pickup.address)],
              [
                w.pickup.hours,
                pickup.hours === 'by appointment'
                  ? w.pickup.byAppointment
                  : weekdays
                      .filter((id) => (pickup.hours as Record<string, unknown[]>)[id]?.length)
                      .map((id) => (
                        <span key={id} className="legal__line">
                          {capital(say(DAYS[id]))}: {list((pickup.hours as Exclude<typeof pickup.hours, string>)[id]!.map(({ from, to }) => `${from}–${to}`))}
                        </span>
                      )),
              ],
              pickup.note && [w.pickup.note, say(pickup.note)],
            ]}
          />
        </Section>
      )}
      {delivery && delivery !== 'none' && (
        <Section title={w.delivery.title}>
          <p>{say(delivery.how)}</p>
          <Items
            rows={delivery.zones.map(({ name, cents, freeFromCents }) => [
              capital(say(name)),
              [
                cents === 'free' ? w.delivery.free : cents === 'agreed' ? w.delivery.agreed : money(cents, locale),
                freeFromCents !== undefined && w.delivery.freeFrom.replace('{amount}', money(freeFromCents, locale)),
              ]
                .filter(Boolean)
                .join(', '),
            ])}
          />
        </Section>
      )}
      {payment && (
        <Section title={w.payment.title}>
          <Items
            rows={[
              [w.payment.methods, capital(list(payment.methods.map((id) => say(METHODS[id]))))],
              [
                w.payment.deposit,
                payment.deposit === 'none'
                  ? capital(words.none)
                  : 'cents' in payment.deposit
                    ? money(payment.deposit.cents, locale)
                    : w.payment.percent.replace('{percent}', payment.deposit.percent.toLocaleString(htmlLang[locale])),
              ],
              [w.payment.how, say(payment.how)],
            ]}
          />
        </Section>
      )}
      {after && (
        <Section title={w.changes.title}>
          <Items rows={[[w.changes.cancel, say(after.cancel)], [w.changes.changeDate, say(after.changeDate)], [w.changes.complaints, say(after.complaints)]]} />
        </Section>
      )}
      {allergens && (
        <Section id="allergens" title={w.allergens.title}>
          {/* nothing in the recipe or as traces would be no sentence (pnpm facts asks again about the first); traces alone name the
              pops themselves */}
          {allergens.contains.length + allergens.traces.length > 0 && (
            <p>
              {allergens.contains.length > 0 && (
                <Rich text={w.allergens.contains} parts={{ shapes: <Joined items={shapes} locale={locale} />, list: names(allergens.contains) }} />
              )}
              {allergens.contains.length > 0 && allergens.traces.length > 0 && ' '}
              {allergens.traces.length > 0 && (
                <Rich
                  text={allergens.contains.length > 0 ? w.allergens.traces : w.allergens.tracesOnly}
                  parts={{ shapes: <Joined items={shapes} locale={locale} />, list: names(allergens.traces) }}
                />
              )}
            </p>
          )}
          <p>
            <Rich text={w.allergens.allergy} parts={contactParts} />
          </p>
        </Section>
      )}
      {(storage || shelfLife !== undefined) && (
        <Section title={w.storage.title}>
          <Items rows={[storage && [w.storage.how, say(storage)], shelfLife !== undefined && [w.storage.shelfLife, daysText(shelfLife, locale)]]} />
        </Section>
      )}
    </FactPageShell>
  );
}
