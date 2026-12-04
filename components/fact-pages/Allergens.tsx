import { Fragment } from 'react';
import { contactParts, daysText, FactPageShell, Items, Rich, Section } from '@/components/FactPage';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { ALLERGENS } from '@/lib/fact-names';
import { allergensOf, answersInUse } from '@/lib/facts-use';
import type { Trace } from '@/lib/facts-types';
import { htmlLang, type Locale } from '@/lib/i18n';
import { shapesSold } from '@/lib/prices';
import { rulesFrom } from '@/lib/rules';

/* The ingredients and allergens of every flavour, in each shape (EU Regulation 1169/2011 asks for them before a distance sale). It
   exists only once all six flavours' allergens are known; a flavour's ingredients show once given. */

function Names({ list, locale }: { list: readonly Trace[]; locale: Locale }) {
  if (list.length === 0) return factPageWords[locale].none;
  return list.map((name, i) => (
    <Fragment key={name}>
      {i > 0 && ', '}
      <strong>{ALLERGENS[name][locale]}</strong>
    </Fragment>
  ));
}

export function AllergensPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const t = getDictionary(locale);
  const w = factPageWords[locale].allergens;
  const rules = rulesFrom(all);
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(htmlLang[locale]) + text.slice(1);
  const listOf = (items: string[]) => new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).format(items);
  const storage = answer(all.storage);
  const shelfLife = answer(all.shelfLifeDays);
  const company = answer(all.company);
  const bfsa = answer(all.bfsaRegistration);
  const flavours = (Object.keys(rules.pairs) as (keyof typeof rules.pairs)[]).filter((id) => shapesSold(id, rules).length > 0);
  return (
    <FactPageShell locale={locale} page="/allergens" title={w.title} intro={<p>{w.intro}</p>} fit={{ en: 4.2, bg: 4.95 }}>
      {flavours.map((id) => {
        const shapes = shapesSold(id, rules);
        const sets = shapes.map((shape) => ({ shape, set: allergensOf(id, shape, all)! }));
        const ingredients = answer(all.ingredients[id]);
        /** One line per group of shapes that have the same list, named only when the shapes differ */
        const byShape = (key: 'contains' | 'traces') => {
          const groups = new Map<string, { shapes: string[]; list: readonly Trace[] }>();
          for (const { shape, set } of sets) {
            const group = groups.get(set[key].join()) ?? { shapes: [], list: set[key] };
            group.shapes.push(t.box.popShapes[shape].label.toLowerCase());
            groups.set(set[key].join(), group);
          }
          if (groups.size === 1) return <Names list={sets[0].set[key]} locale={locale} />;
          return [...groups.values()].map(({ shapes: named, list }) => (
            <span key={named.join()} className="legal__line">
              {capital(listOf(named))}: <Names list={list} locale={locale} />
            </span>
          ));
        };
        const rows = [[w.contains, byShape('contains')] as const, [w.traces, byShape('traces')] as const];
        return (
          <Section key={id} title={t.flavours.items[id].name}>
            <Items rows={[ingredients && [w.ingredients, ingredients[locale]], ...rows]} />
          </Section>
        );
      })}
      {(storage || shelfLife !== undefined) && (
        <Section title={w.storage}>
          <Items rows={[storage && [w.storage, storage[locale]], shelfLife !== undefined && [w.shelfLife, daysText(shelfLife, locale)]]} />
        </Section>
      )}
      {company && (
        <Section title={w.producer}>
          <p>
            {company.name[locale]}, {company.address[locale]}
          </p>
          {bfsa && (
            <p>
              {w.bfsa}: {bfsa}
            </p>
          )}
        </Section>
      )}
      <Section title={w.allergy.title}>
        <p>
          <Rich text={w.allergy.body} parts={contactParts} />
        </p>
      </Section>
    </FactPageShell>
  );
}
