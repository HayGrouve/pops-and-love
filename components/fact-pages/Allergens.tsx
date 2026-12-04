import { Fragment, type ReactNode } from 'react';
import { contactParts, daysText, FactPageShell, Items, Rich, Section } from '@/components/FactPage';
import { getDictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { answer } from '@/lib/fact';
import { ALLERGENS } from '@/lib/fact-names';
import { allergensHead } from '@/lib/fact-pages';
import { allergenGroups, type Allergen, type AllergenGroup, type Trace } from '@/lib/facts-types';
import { allergensIn, allergensOf, answersInUse } from '@/lib/facts-use';
import { htmlLang, type Locale } from '@/lib/i18n';
import type { PopShape } from '@/lib/pop-shape';
import { shapesSold } from '@/lib/prices';
import { rulesFrom } from '@/lib/rules';

/* The allergens of every flavour, in each shape, and the ingredients once given, with the producer (EU Regulation 1169/2011 asks
   for all three before a distance sale). It exists only once all six flavours' allergens and the company are known; until every
   ingredient is in too, its title and intro promise only allergens. First the way to ask, then a table of the allergens, then each
   flavour. */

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

/** An ingredients list with the declared allergens in it bold */
function Ingredients({ text, declared }: { text: string; declared: readonly Allergen[] }) {
  const spans = allergensIn(text, declared);
  const parts: ReactNode[] = [];
  let at = 0;
  for (const [start, end] of spans) {
    parts.push(text.slice(at, start), <strong key={start}>{text.slice(start, end)}</strong>);
    at = end;
  }
  parts.push(text.slice(at));
  return parts;
}

const groupOf = (trace: Trace) => trace.split(':')[0] as AllergenGroup;

export function AllergensPage({ locale }: { locale: Locale }) {
  const all = answersInUse();
  const t = getDictionary(locale);
  const w = factPageWords[locale].allergens;
  const rules = rulesFrom(all);
  const capital = (text: string) => text.charAt(0).toLocaleUpperCase(htmlLang[locale]) + text.slice(1);
  const listOf = (items: string[]) => new Intl.ListFormat(htmlLang[locale], { type: 'conjunction' }).format(items);
  const shapeName = (shape: PopShape) => t.box.popShapes[shape].label.toLowerCase();
  const storage = answer(all.storage);
  const shelfLife = answer(all.shelfLifeDays);
  const company = answer(all.company)!;
  const bfsa = answer(all.bfsaRegistration);
  const flavours = (Object.keys(rules.pairs) as (keyof typeof rules.pairs)[])
    .filter((id) => shapesSold(id, rules).length > 0)
    .map((id) => ({ id, name: t.flavours.items[id].name, sets: shapesSold(id, rules).map((shape) => ({ shape, set: allergensOf(id, shape, all)! })) }));
  const present = allergenGroups.filter((group) => flavours.some(({ sets }) => sets.some(({ set }) => [...set.contains, ...set.traces].some((x) => groupOf(x) === group))));
  const absent = allergenGroups.filter((group) => !present.includes(group));

  /** The flavours that have this allergen (or a trace of it), each with the shapes when not in all of them: "All flavours (cakesicle)" */
  const whereIs = (group: AllergenGroup, key: 'contains' | 'traces') => {
    const byShapes = new Map<string, { names: string[]; shapes: PopShape[] | null }>();
    for (const { name, sets } of flavours) {
      const shapes = sets.filter(({ set }) => set[key].some((x) => groupOf(x) === group)).map(({ shape }) => shape);
      if (shapes.length === 0) continue;
      const signature = shapes.length === sets.length ? 'all' : shapes.join();
      const entry = byShapes.get(signature) ?? { names: [], shapes: signature === 'all' ? null : shapes };
      entry.names.push(name);
      byShapes.set(signature, entry);
    }
    if (byShapes.size === 0) return <span className="legal__none">{w.glance.none}</span>;
    return [...byShapes.values()].map(({ names, shapes }, i) => (
      <Fragment key={i}>
        {i > 0 && '; '}
        <strong>{names.length === flavours.length ? w.glance.all : listOf(names)}</strong>
        {shapes && ` (${listOf(shapes.map(shapeName))})`}
      </Fragment>
    ));
  };

  return (
    <FactPageShell locale={locale} page="/allergens" title={w.title} intro={<p>{allergensHead(locale, all).intro}</p>} fit={{ en: 4.2, bg: 4.95 }}>
      <Section title={w.allergy.title}>
        <p>
          <Rich text={w.allergy.body} parts={contactParts} />
        </p>
      </Section>
      <Section title={w.glance.title}>
        <table className="legal__table">
          <caption>{w.glance.caption}</caption>
          <thead>
            <tr>
              <th scope="col">{w.glance.allergen}</th>
              <th scope="col">{w.glance.contains}</th>
              <th scope="col">{w.glance.traces}</th>
            </tr>
          </thead>
          <tbody>
            {present.map((group) => (
              <tr key={group}>
                <th scope="row">{capital(ALLERGENS[group][locale])}</th>
                <td>{whereIs(group, 'contains')}</td>
                <td>{whereIs(group, 'traces')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {absent.length > 0 && <p>{w.glance.absent.replace('{list}', listOf(absent.map((group) => ALLERGENS[group][locale])))}</p>}
      </Section>
      {flavours.map(({ id, name, sets }) => {
        const ingredients = answer(all.ingredients[id]);
        const own = answer(all.allergens[id])!.contains;
        /** What a shape has on top of the flavour's own allergens, named with the shape */
        const extras = sets
          .map(({ shape, set }) => ({ shape, extra: set.contains.filter((x) => !own.includes(x)) }))
          .filter(({ extra }) => extra.length > 0);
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
          <Section key={id} title={name}>
            <Items
              rows={[
                ingredients && [
                  w.ingredients,
                  <>
                    <span className="legal__line">
                      <Ingredients text={ingredients[locale]} declared={own} />
                    </span>
                    {extras.map(({ shape, extra }) => (
                      <span key={shape} className="legal__line">
                        {capital(shapeName(shape))}: {w.also} <Names list={extra} locale={locale} />
                      </span>
                    ))}
                  </>,
                ],
                [w.contains, byShape('contains')],
                [w.traces, byShape('traces')],
              ]}
            />
          </Section>
        );
      })}
      {(storage || shelfLife !== undefined) && (
        <Section title={w.storage}>
          <Items rows={[storage && [w.storageHow, storage[locale]], shelfLife !== undefined && [w.shelfLife, daysText(shelfLife, locale)]]} />
        </Section>
      )}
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
    </FactPageShell>
  );
}
