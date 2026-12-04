import { Fragment } from 'react';
import { contactParts, daysText, FactPageShell, Items, Rich, Section } from '@/components/FactPage';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { ALLERGENS } from '@/lib/fact-names';
import { allergenGroups, type AllergenGroup, type Trace } from '@/lib/facts-types';
import { allergensOf, answersInUse, ingredientsComplete } from '@/lib/facts-use';
import { htmlLang, type Locale } from '@/lib/i18n';
import { shapesSold } from '@/lib/prices';
import { rulesFrom } from '@/lib/rules';

/* The allergens of every flavour, in each shape, and the ingredients once given (EU Regulation 1169/2011 asks for both before a
   distance sale). It exists only once all six flavours' allergens are known; until every ingredient is in too, its title and intro
   promise only allergens. First the way to ask, then a table of all of them, then each flavour. */

/** What the head says: allergens, or allergens and ingredients once every flavour's are in */
export function allergensHead(locale: Locale, all = answersInUse()) {
  const w = factPageWords[locale].allergens;
  return ingredientsComplete(all) ? w.full : w;
}

/** Allergen names stand out from the rest of a list, as the regulation asks of an ingredients list */
function Names({ list, locale }: { list: readonly Trace[]; locale: Locale }) {
  if (list.length === 0) return factPageWords[locale].none;
  return list.map((name, i) => (
    <Fragment key={name}>
      {i > 0 && ', '}
      <strong>{ALLERGENS[name][locale]}</strong>
    </Fragment>
  ));
}

const groupOf = (trace: Trace) => trace.split(':')[0] as AllergenGroup;

export function AllergensPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const t = getDictionary(locale);
  const w = factPageWords[locale].allergens;
  const rules = rulesFrom(all);
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(htmlLang[locale]) + text.slice(1);
  const listOf = (items: string[]) => new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).format(items);
  const shapeName = (shape: Parameters<typeof allergensOf>[1]) => t.box.popShapes[shape].label.toLowerCase();
  const storage = answer(all.storage);
  const shelfLife = answer(all.shelfLifeDays);
  const company = answer(all.company);
  const bfsa = answer(all.bfsaRegistration);
  const flavours = (Object.keys(rules.pairs) as (keyof typeof rules.pairs)[])
    .filter((id) => shapesSold(id, rules).length > 0)
    .map((id) => ({ id, sets: shapesSold(id, rules).map((shape) => ({ shape, set: allergensOf(id, shape, all)! })) }));
  // the table's columns: the allergens any flavour has or may have, in the law's order
  const present = allergenGroups.filter((group) => flavours.some(({ sets }) => sets.some(({ set }) => [...set.contains, ...set.traces].some((x) => groupOf(x) === group))));
  const cell = (sets: (typeof flavours)[number]['sets'], group: AllergenGroup) => {
    const has = sets.filter(({ set }) => set.contains.some((x) => groupOf(x) === group));
    const trace = sets.some(({ set }) => set.traces.some((x) => groupOf(x) === group));
    const contains = has.length === sets.length ? w.glance.yes : has.length > 0 ? capital(listOf(has.map(({ shape }) => shapeName(shape)))) : '';
    if (!trace) return contains || w.glance.no;
    return contains ? `${contains}, ${w.glance.traces.toLocaleLowerCase(htmlLang[locale])}` : w.glance.traces;
  };
  return (
    <FactPageShell locale={locale} page="/allergens" title={w.title} intro={<p>{allergensHead(locale, all).intro}</p>} fit={{ en: 4.2, bg: 4.95 }}>
      <Section title={w.allergy.title}>
        <p>
          <Rich text={w.allergy.body} parts={contactParts} />
        </p>
      </Section>
      <Section title={w.glance.title}>
        <p>{w.glance.key}</p>
        <div className="legal__table" role="region" aria-labelledby="allergens-at-a-glance" tabIndex={0}>
          <table>
            <caption id="allergens-at-a-glance">{w.glance.caption}</caption>
            <thead>
              <tr>
                <th scope="col">{w.glance.flavour}</th>
                {present.map((group) => (
                  <th key={group} scope="col">
                    {capital(ALLERGENS[group][locale])}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {flavours.map(({ id, sets }) => (
                <tr key={id}>
                  <th scope="row">{t.flavours.items[id].name}</th>
                  {present.map((group) => (
                    <td key={group}>{cell(sets, group)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      {flavours.map(({ id, sets }) => {
        const ingredients = answer(all.ingredients[id]);
        /** One line per group of shapes that have the same list, named only when the shapes differ */
        const byShape = (key: 'contains' | 'traces') => {
          const groups = new Map<string, { shapes: string[]; list: readonly Trace[] }>();
          for (const { shape, set } of sets) {
            const group = groups.get(set[key].join()) ?? { shapes: [], list: set[key] };
            group.shapes.push(shapeName(shape));
            groups.set(set[key].join(), group);
          }
          if (groups.size === 1) return <Names list={sets[0].set[key]} locale={locale} />;
          return [...groups.values()].map(({ shapes: named, list }) => (
            <span key={named.join()} className="legal__line">
              {capital(listOf(named))}: <Names list={list} locale={locale} />
            </span>
          ));
        };
        return (
          <Section key={id} title={t.flavours.items[id].name}>
            <Items rows={[ingredients && [w.ingredients, ingredients[locale]], [w.contains, byShape('contains')], [w.traces, byShape('traces')]]} />
          </Section>
        );
      })}
      {(storage || shelfLife !== undefined) && (
        <Section title={w.storage}>
          <Items rows={[storage && [w.storageHow, storage[locale]], shelfLife !== undefined && [w.shelfLife, daysText(shelfLife, locale)]]} />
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
    </FactPageShell>
  );
}
