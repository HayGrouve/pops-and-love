import { flavourIds, getDictionary, type FlavourId } from '@/dictionaries';
import { boxPriceParts, emptyBox, fillRest, sizesSold, type BoxSize } from './box';
import { shapeWord } from './box-text';
import { answer, inForce, type Fact } from './fact';
import { checkFacts, isDate, questions } from './facts-check';
import { factPageWords } from '@/dictionaries/fact-pages';
import { ALLERGENS, DAYS, METHODS } from './fact-names';
import { isLive, NEEDS, termsCheckedNow, termsReady } from './fact-pages';
import type { AllergenSet, AllFacts, Facts, FlavourAllergens, Text, Trace, Weekday } from './facts-types';
import { handoverRules } from './handover';
import { factPagePaths, htmlLang, type Locale } from './i18n';
import { popShapes } from './pop-shape';
import { boxSum, flavoursSold, formatPrice, popPrice, shapesSold } from './prices';
import { rulesFrom, siteFacts, type Contacts, type SiteFacts, type TermsCheck } from './rules';

/* The answers in short plain sentences, for the owners to read in a chat and say yes to (`pnpm facts --readback`). A wrong number is
   easiest to see in a sentence with a worked-out sum, and only the owners can see it. */

const CLAIMS = {
  madagascanVanilla: { bg: 'ванилията е от Мадагаскар', en: 'the vanilla is Madagascan' },
  realChocolate: { bg: 'шоколадът е истински', en: 'the chocolate is real' },
  handmade: { bg: 'всичко е ръчна изработка', en: 'everything is handmade' },
  bakedForTheDay: { bg: 'приготвят се за деня на поръчката', en: 'they are baked for the day of the order' },
} as const;
/** Parts of a question, for the list of what is still open */
const PARTS: Record<string, Text> = {
  shapeSizes: { bg: 'размери', en: 'sizes' },
  shapeWeights: { bg: 'тегло', en: 'weights' },
  boxes: { bg: 'най-малка и най-голяма', en: 'smallest and biggest' },
  shapesMixInOneBox: { bg: 'различни форми в една кутия', en: 'shapes mixed in one box' },
  storage: { bg: 'съхранение', en: 'storage' },
  shelfLifeDays: { bg: 'годност', en: 'shelf life' },
  leadDays: { bg: 'срок', en: 'lead time' },
  urgentOrders: { bg: 'спешни поръчки', en: 'urgent orders' },
  closedWeekdays: { bg: 'почивни дни', en: 'days off' },
  closedDates: { bg: 'затворени дати', en: 'closed dates' },
  contacts: { bg: 'телефон, имейл, профили', en: 'phone, email, profiles' },
  channels: { bg: 'Viber и WhatsApp', en: 'Viber and WhatsApp' },
};

export interface ReadBack {
  /** Per question, or per pair of questions that belong together */
  answers: { title: string; lines: string[] }[];
  /** What is still not answered */
  open: string[];
  /** The pages these answers bring onto the site, those still waiting for an answer, and how to confirm an order once there are terms */
  pages: { live: string[]; waiting: string[]; confirming: string[] };
}

export function readBack(all: AllFacts, locale: Locale, options: ReadBackOptions = {}): ReadBack {
  const t = getDictionary(locale);
  const rules = rulesFrom(all);
  const in_ = (text: Text) => text[locale];
  const say = (bg: string, en: string) => (locale === 'bg' ? bg : en);
  const money = (cents: number) => formatPrice(cents, locale).replace(' ', ' ');
  const number = (value: number) => value.toLocaleString(htmlLang[locale]);
  const list = (items: readonly string[]) => items.join(', ');
  const flavour = (id: FlavourId) => t.flavours.items[id].name.replace(/ /g, ' ');
  const shape = (id: (typeof popShapes)[number]) => t.box.popShapes[id].label;
  const weight = (grams: number) => t.box.weight.shown.replace('{grams}', number(grams)).replace(/\u00a0/g, ' ');
  const day = (date: string) => new Intl.DateTimeFormat(htmlLang[locale], { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date)).replace(/ /g, ' ');
  const given = <T>(fact: Fact<T>, lines: (value: T) => (string | false | null | undefined)[]): string[] => {
    const value = answer(fact);
    return value === undefined ? [] : lines(value).filter((line): line is string => !!line);
  };

  // the boxes the sums are worked out on, each full of one flavour's cake pops: the smallest that gets each discount, or just one
  const sizes = sizesSold(rules);
  const [first] = flavoursSold('cakepop', rules);
  const exampleOf = (size: BoxSize) => ({
    sum: boxPriceParts(fillRest(emptyBox(size), first, 'cakepop', rules), rules),
    boxName: `${say('кутия с', 'a box of')} ${size} ${shapeWord('cakepop', size, t)} ${say(`с вкус ${flavour(first)}`, `(${flavour(first)})`)}`,
  });
  const discounted = rules.charges.discounts.map(({ from }) => sizes.find((size) => size >= from)).filter((size) => size !== undefined);
  const worked = [...new Set(discounted)].sort((a, b) => a - b);
  const examples = (worked.length > 0 ? worked : [sizes.includes(12) ? 12 : sizes[0]]).map(exampleOf);
  const [{ sum, boxName }] = examples;
  const price = popPrice(first, 'cakepop', rules);
  const anyPrice = Math.min(...flavourIds.flatMap((id) => shapesSold(id, rules).map((each) => popPrice(id, each, rules).cents)));
  const smallestBox = boxSum(sizes[0] * anyPrice, sizes[0], rules).total;
  const unsure = price.placeholder || price.asked ? say(` (при ${money(price.cents)} за брой, което още не сте потвърдили)`, ` (at ${money(price.cents)} each, which you haven’t confirmed yet)`) : '';

  const prices = (shapes: readonly (typeof popShapes)[number][]) =>
    shapes.flatMap((id) => {
      const sure = flavoursSold(id, rules).filter((other) => !popPrice(other, id, rules).placeholder && !popPrice(other, id, rules).asked);
      return sure.length === 0 ? [] : [`${shape(id)}: ${list(sure.map((other) => `${flavour(other)} ${money(popPrice(other, id, rules).cents)}`))}.`];
    });

  const names = (set: readonly Trace[] | undefined) => (!set ? '?' : set.length === 0 ? say('няма', 'none') : list(set.map((name) => in_(ALLERGENS[name]))));
  const allergensIn = (set: AllergenSet) => `${names(set.contains)}. ${tracesIn(set)}`;
  const tracesIn = (set: AllergenSet) => `${set.traces?.length === 0 ? say('Следи', 'Traces') : say('Може да има следи от', 'May contain traces of')}: ${names(set.traces)}.`;
  /** What a shape has on top: only what there is */
  const extraIn = (set: AllergenSet) => [set.contains?.length === 0 ? [] : [`${names(set.contains)}.`], set.traces?.length === 0 ? [] : [tracesIn(set)]].flat().join(' ');
  const extras = (set: FlavourAllergens) =>
    popShapes.flatMap((id) => {
      const text = set.extraIn?.[id] && extraIn(set.extraIn[id]);
      return text ? [`  ${say('Освен това', 'On top of that')}, ${shape(id).toLowerCase()}: ${text}`] : [];
    });
  const allergenLines = (set: FlavourAllergens) => [
    `  ${say('Алергени', 'Allergens')}: ${allergensIn(set)}`,
    ...extras(set),
    ...(set.extraIn && extras(set).length === 0 ? [`  ${say('Еднакво за всички форми.', 'The same in every shape.')}`] : []),
    ...(Object.entries(set.why ?? {}) as [Trace, string][]).map(([name, why]) => `  ${say('Без', 'No')} ${in_(ALLERGENS[name])}, ${say('защото', 'because')}: ${why}`),
  ];
  // every flavour once one is answered, so one that is missing is noticed
  const anyLabel = flavourIds.some((id) => answer(all.ingredients[id]) || answer(all.allergens[id]));
  const label = (anyLabel ? flavourIds : []).flatMap((id) => {
    const [ingredients, set] = [answer(all.ingredients[id]), answer(all.allergens[id])];
    const waiting = say('още чакаме', 'still waiting');
    return [
      `${flavour(id)}`,
      `  ${say('Съставки', 'Ingredients')}: ${ingredients ? in_(ingredients) : waiting}`,
      ...(set ? allergenLines(set) : [`  ${say('Алергени', 'Allergens')}: ${waiting}`]),
    ];
  });

  const claims = (Object.keys(CLAIMS) as (keyof typeof CLAIMS)[]).flatMap((id) =>
    given(all.claims[id], (is) => [`${is ? say('Вярно е', 'True') : say('НЕ е вярно', 'NOT true')}: ${in_(CLAIMS[id])}.`]),
  );

  const parts: Record<string, string[]> = {
    '1, 2': [...prices(popShapes)],
    '3': given(all.pairs, () => [
      ...flavourIds.map((id) => `${flavour(id)}: ${list(shapesSold(id, rules).map(shape))}.`),
      ...flavourIds.flatMap((id) => {
        const not = popShapes.filter((other) => !shapesSold(id, rules).includes(other));
        return not.length === 0 ? [] : [`${say('НЕ правите', 'You DON’T make')}: ${flavour(id)} – ${list(not.map((other) => shape(other).toLowerCase()))}.`];
      }),
    ]),
    '4': [
      ...given(all.shapeSizes, (measured) =>
        popShapes.map((id) => {
          const { widthCm, heightCm } = measured[id];
          return `${shape(id)}: ${number(widthCm)}${heightCm === undefined ? '' : ` × ${number(heightCm)}`} ${say('см, без клечката', 'cm, without the stick')}.`;
        }),
      ),
      ...given(all.shapeWeights, (grams) => [`${say('Тегло', 'Weight')}: ${list(popShapes.map((id) => `${shape(id).toLowerCase()} ${weight(grams[id])}`))}.`]),
    ],
    '5': [
      ...given(all.boxes, ({ smallest, largest }) => [say(`Кутии с четен брой, от ${smallest} до ${largest}.`, `Boxes with an even number, from ${smallest} to ${largest}.`)]),
      ...given(all.shapesMixInOneBox, (mix) => [
        mix ? say('В една кутия може да има различни форми.', 'One box can hold different shapes.') : say('В една кутия е само една форма.', 'One box holds only one shape.'),
      ]),
    ],
    '6': given(all.charges, ({ box: own, discounts }) => [
      own === 0
        ? say('Кутията влиза в цената.', 'The box is included in the price.')
        : typeof own === 'number'
          ? say(`Кутията се плаща отделно: ${money(own)}.`, `The box is paid for separately: ${money(own)}.`)
          : `${say('Кутията се плаща отделно', 'The box is paid for separately')}: ${list(sizes.map((n) => `${say(`за ${n} броя`, `for ${n}`)} ${own[n] === undefined ? '?' : money(own[n])}`))}.`,
      discounts.length === 0 && say('Няма отстъпки.', 'No discounts.'),
      ...discounts.map((discount) => {
        const off = 'percent' in discount ? `${number(discount.percent)}%` : money(discount.cents);
        return say(`Отстъпка ${off} от ${discount.from} броя нагоре, само от цената на попсовете.`, `${off} off from ${discount.from} pops up, off the pops only.`);
      }),
      discounts.length > 1 && say('Важи само най-голямата отстъпка, не се събират.', 'Only the biggest discount counts; they don’t add up.'),
      ...examples.map(
        ({ sum, boxName }) =>
          sum &&
          `${say('Пример', 'Example')}: ${boxName} = ${money(sum.pops)}${sum.box > 0 ? ` + ${money(sum.box)} ${say('за кутията', 'for the box')}` : ''}${
            sum.discount > 0 ? ` − ${money(sum.discount)} ${say('отстъпка', 'discount')}` : ''
          }${sum.box > 0 || sum.discount > 0 ? ` = ${money(sum.total)}` : ''}${unsure}.`,
      ),
    ]),
    '7': given(all.vat, (vat) => [
      vat === 'included'
        ? say('Регистрирани сте по ДДС. Цените са крайни, с включен ДДС.', 'You are VAT-registered. Prices are final and include VAT.')
        : say('НЕ сте регистрирани по ДДС. Цените са крайни и никъде не пише ДДС.', 'You are NOT VAT-registered. Prices are final and VAT is named nowhere.'),
    ]),
    '8, 9': label,
    '10': claims,
    '11': [
      ...given(all.storage, (text) => [in_(text)]),
      ...given(all.shelfLifeDays, (days) => [say(`Годни са ${days} ${days === 1 ? 'ден' : 'дни'}.`, `They keep for ${days} ${days === 1 ? 'day' : 'days'}.`)]),
    ],
    '12': [
      ...given(all.leadDays, (days) => [
        say(`Поръчва се поне ${days} ${days === 1 ? 'ден' : 'дни'} предварително.`, `Orders at least ${days} ${days === 1 ? 'day' : 'days'} ahead.`),
      ]),
      ...given(all.urgentOrders, ({ possible, note }) => [
        `${possible ? say('Приемате спешни поръчки', 'You take urgent orders') : say('НЕ приемате спешни поръчки', 'You DON’T take urgent orders')}.${note ? ` ${in_(note)}` : ''}`,
      ]),
      ...given(all.closedWeekdays, (days) => [
        days.length === 0 ? say('Нямате почивен ден през седмицата.', 'No day off in the week.') : `${say('Почивни дни', 'Days off')}: ${list(days.map((id) => in_(DAYS[id])))}.`,
      ]),
      ...given(all.closedDates, (dates) => [
        dates.length === 0
          ? say('Няма дати, на които сте затворени.', 'No dates when you are closed.')
          : `${say('Затворено', 'Closed')}: ${list(dates.map(({ from, to }) => (from === to ? day(from) : `${day(from)} – ${day(to)}`)))}`,
      ]),
    ],
    '13': given(all.pickup, (pickup) =>
      pickup === 'none'
        ? [say('Поръчки НЕ се взимат на място.', 'Orders can’t be picked up.')]
        : [
            say(`Вземане на място: ${in_(pickup.city)}.`, `Pickup: ${in_(pickup.city)}.`),
            pickup.address
              ? say(`Адресът СЕ ВИЖДА на сайта: ${in_(pickup.address)}.`, `The address SHOWS on the site: ${in_(pickup.address)}.`)
              : say('Адресът не се вижда на сайта.', 'The address doesn’t show on the site.'),
            ...(pickup.hours === 'by appointment'
              ? [say('Часът се уговаря за всяка поръчка.', 'The time is agreed for each order.')]
              : (Object.entries(pickup.hours) as [Weekday, readonly { from: string; to: string }[]][])
                  .filter(([, stretches]) => stretches.length > 0)
                  .map(([id, stretches]) => `${in_(DAYS[id])}: ${list(stretches.map((hours) => `${hours.from}–${hours.to}`))}`)),
            pickup.note && in_(pickup.note),
          ],
    ),
    '14': given(all.delivery, (delivery) => {
      if (delivery === 'none') return [say('НЕ доставяте.', 'You DON’T deliver.')];
      const zone = delivery.zones.find(({ cents }) => cents !== 'agreed');
      const fee = !zone || !sum || zone.cents === 'agreed' ? undefined : zone.cents === 'free' || sum.total >= (zone.freeFromCents ?? Infinity) ? 0 : zone.cents;
      return [
        in_(delivery.how),
        ...delivery.zones.map(({ name, cents, freeFromCents }) => {
          const cost = cents === 'free' ? say('безплатно', 'free') : cents === 'agreed' ? say('цената се уговаря', 'the price is agreed') : money(cents);
          return `${in_(name)}: ${cost}${freeFromCents === undefined ? '' : say(`, безплатно от ${money(freeFromCents)} нагоре`, `, free from ${money(freeFromCents)} up`)}.`;
        }),
        zone &&
          sum &&
          fee !== undefined &&
          `${say('Пример за поръчка', 'Example order')}: ${boxName} ${money(sum.total)} + ${say(`доставка (${in_(zone.name)})`, `delivery (${in_(zone.name)})`)} ${money(fee)} = ${money(sum.total + fee)}${unsure}.`,
      ];
    }),
    '15': given(all.payment, ({ methods, deposit, how }) => [
      `${say('Плаща се', 'People pay by')}: ${list(methods.map((id) => in_(METHODS[id])))}.`,
      deposit === 'none'
        ? say('Без аванс.', 'No advance payment.')
        : 'cents' in deposit
          ? say(`Аванс ${money(deposit.cents)}.`, `An advance payment of ${money(deposit.cents)}.`)
          : say(`Аванс ${number(deposit.percent)}%`, `An advance payment of ${number(deposit.percent)}%`) +
            (sum ? say(`: за кутия от ${money(sum.total)} това са ${money(Math.round((sum.total * deposit.percent) / 100))}.`, `: for a box of ${money(sum.total)} that is ${money(Math.round((sum.total * deposit.percent) / 100))}.`) : '.'),
      deposit !== 'none' && 'cents' in deposit && deposit.cents > smallestBox && say(`Внимание: това е повече от най-евтината кутия (${money(smallestBox)}).`, `Note: that is more than the cheapest box (${money(smallestBox)}).`),
      in_(how),
    ]),
    '16': given(all.afterOrdering, ({ cancel, changeDate, complaints }) => [
      `${say('Отказ', 'Cancelling')}: ${in_(cancel)}`,
      `${say('Смяна на датата', 'Changing the date')}: ${in_(changeDate)}`,
      `${say('Оплаквания', 'Complaints')}: ${in_(complaints)}`,
    ]),
    '17': given(all.replies, ({ who, howFast, confirmedWhen }) => [
      `${say('Отговаря', 'Who replies')}: ${in_(who)}`,
      `${say('Колко бързо', 'How fast')}: ${in_(howFast)}`,
      `${say('Поръчката е потвърдена', 'The order is confirmed')}: ${in_(confirmedWhen).replace(/^(Когато|След|Щом|При|When|After|Once|If)(?= )/, (word) => word.toLowerCase())}`,
    ]),
    '18': [
      ...given(all.contacts, ({ phone, email, instagram, tiktok }) => [
        `${say('Телефон', 'Phone')}: ${spaced(phone)}`,
        `${say('Имейл', 'Email')}: ${email}`,
        `Instagram: @${instagram}, TikTok: @${tiktok}`,
      ]),
      ...given(all.channels, (channels) => [
        `${say('На този телефон имате', 'That phone is on')}: ${list(channels.map((id) => (id === 'viber' ? 'Viber' : 'WhatsApp')))}.`,
      ]),
    ],
    '19': given(all.company, ({ name, eik, address, vatNumber }) => [
      `${in_(name)}, ${say('ЕИК', 'EIK')} ${eik}`,
      `${say('Адрес', 'Address')}: ${in_(address)}`,
      vatNumber === 'none' ? say('Няма ДДС номер.', 'No VAT number.') : `${say('ДДС номер', 'VAT number')}: ${vatNumber}`,
    ]),
    '20': given(all.bfsaRegistration, (number) => [`${say('Номер', 'Number')}: ${number}`]),
    '21': given(all.dataController, ({ name, messagesKeptFor }) => [
      `${say('Отговаря', 'Responsible')}: ${in_(name)}`,
      `${say('Съобщенията се пазят', 'Messages are kept for')}: ${in_(messagesKeptFor)}`,
    ]),
    '22': given(all.superHostingAccess, () => [say('Имаме достъп.', 'We have access.')]),
    '23': given(all.photos, (photos) => [photos === 'none' ? say('Няма да има ваши снимки.', 'There won’t be photos of yours.') : say('Получихме снимките ви.', 'We have your photos.')]),
    '24': given(all.photoRights, ({ mayPublish, credit }) => [
      mayPublish ? say('Може да публикуваме снимките.', 'We may publish the photos.') : say('НЕ може да публикуваме снимките.', 'We may NOT publish the photos.'),
      credit && `${say('До тях пише', 'Next to them it says')}: ${in_(credit)}`,
    ]),
    '26': given(all.reviews, (reviews) => [
      reviews.length === 0 && say('Без отзиви.', 'No reviews.'),
      ...reviews.map(({ text, name, permission, ordered }) => `„${text}“ – ${name} (${say('поръчка', 'order')}: ${ordered}; ${say('съгласие', 'permission')}: ${permission})`),
    ]),
    '27': given(all.about, (paragraphs) => paragraphs.map(in_)),
    '28': given(all.googleProfile, (link) => [link === 'none' ? say('Нямате профил.', 'You have no profile.') : link]),
  };

  const title = (numbers: string) =>
    numbers
      .split(', ')
      .map((n) => questions[Number(n) - 1])
      .map((question, i) => (i === 0 ? say(question.bg, question.title) : say(question.bg, question.title).toLowerCase()))
      .join(say(' и ', ' and '));
  // whole-number keys come first in an object, so '8, 9' needs putting back in its place
  const answers = Object.entries(parts)
    .sort(([a], [b]) => parseInt(a) - parseInt(b))
    .flatMap(([numbers, lines]) => (lines.length > 0 ? [{ title: `${numbers}. ${title(numbers)}`, lines }] : []));

  const open = checkFacts(all, { words: [] }).flatMap(({ number, missing }) => {
    if (missing.length === 0) return [];
    const { bg, title: en, fields } = questions[number - 1];
    const flavours = flavourIds.filter((id) => missing.some((field) => field.includes(id)));
    const some =
      flavours.length > 0 && flavours.length < flavourIds.length
        ? flavours.map(flavour)
        : fields.length > 1 && missing.length < fields.length
          ? missing.map((field) => in_(PARTS[field.split(' ')[0]]))
          : [];
    return [`${number}. ${say(bg, en)}${some.length > 0 ? ` (${list(some)})` : ''}`];
  });
  return { answers, open, pages: pagesOf(all, locale, options) };
}

/** What the read-back may also say: whether the terms are checked, and the preview where the new pages can be opened */
export interface ReadBackOptions {
  termsChecked?: Fact<TermsCheck>;
  /** A shareable link to the pull request's preview, e.g. https://…vercel.app */
  preview?: string;
}

/** The pages that show the answers, and what the terms still need: they wait for a check, as nobody has read them yet */
function pagesOf(all: AllFacts, locale: Locale, { termsChecked, preview }: ReadBackOptions): ReadBack['pages'] {
  const words = factPageWords[locale];
  const say = (bg: string, en: string) => (locale === 'bg' ? bg : en);
  const name = (path: (typeof factPagePaths)[number]) =>
    words[path.slice(1) as 'allergens' | 'ordering' | 'terms' | 'about'].title;
  const checked = termsChecked && answer(termsChecked);
  const list = say(
    ' Въпросите към юриста са в отделен списък (docs/lawyer-checklist.md), който изпращаме заедно с това.',
    ' The questions for the lawyer are in a separate list (docs/lawyer-checklist.md), sent with this.',
  );
  const terms = !checked
    ? say(
        ' ВАЖНО: написахме ги ние, по стандартните правила за продажба от разстояние. Прочетете ги целите и ги дайте на юрист. Ще се появят на сайта едва след като го направите и ни кажете кой ги е прегледал.',
        ' IMPORTANT: we wrote them, from the standard rules for distance sales. Read all of them and have a lawyer check them. They appear on the site only after that, once you tell us who checked them.',
      ) + list
    : termsCheckedNow({ ...all, termsChecked })
      ? say(` Прегледани: ${checked.by}, ${checked.date}.`, ` Checked: ${checked.by}, ${checked.date}.`)
      : say(
          ` ПРОМЕНЕНИ след проверката (${checked.by}, ${checked.date}): няма да се показват, докато не бъдат прегледани отново.`,
          ` The terms CHANGED since the check (${checked.by}, ${checked.date}): they stay off the site until they are checked again.`,
        ) + list;
  const ready = (path: (typeof factPagePaths)[number]) => (path === '/terms' ? termsReady(all) : isLive(path, all));
  return {
    live: factPagePaths.filter(ready).map((path) => `${name(path)}: ${preview ?? ''}/${locale}${path}${path === '/terms' ? `.${terms}` : ''}`),
    waiting: factPagePaths.filter((path) => !ready(path)).map((path) => `${name(path)}: ${NEEDS[path][locale]}`),
    confirming: termsReady(all)
      ? [
          say(
            'Когато потвърждавате поръчка в чата, напишете в самото потвърждение: името на фирмата, кейк попсовете, крайната цена, датата и как се получава поръчката, аванса, ако има, че правото на отказ не важи (бързо развалящи се храни), и връзката към общите условия. Сайтът не е траен носител, а съобщението в чата е.',
            'When you confirm an order in the chat, put in the confirmation itself: the company’s name, the pops, the final price, the date and how the order is collected or delivered, the advance payment if any, that the right of withdrawal doesn’t apply (perishable food), and the link to the terms. The site isn’t a durable medium; the chat message is.',
          ),
        ]
      : [],
  };
}

/** What visitors see now that the answers change, old and new side by side: a slip like €29 for €2.90 is easiest to see there */
export function siteChanges(all: AllFacts, now: LiveFacts, locale: Locale): string[] {
  // a fact main's lib/rules.ts doesn't have yet (added since, like the weights on 2026-12-13): the new one stands in, so it reads as
  // no change rather than breaking the list; the answers below the list still say it
  const added = (Object.keys(siteFacts) as (keyof SiteFacts)[]).filter((key) => !(key in now)).map((key) => [key, all[key]]);
  const was: LiveFacts = { ...now, ...Object.fromEntries(added) };
  const [before, after] = [{ ...whatShows(was, locale), ...boxChoices(was, locale) }, { ...whatShows(all, locale), ...boxChoices(all, locale) }];
  return Object.keys(after)
    .filter((name) => name in before && before[name] !== after[name])
    .map((name) => `${name}: ${before[name]} → ${after[name]}`);
}

/** What the live site is made from (main's lib/rules.ts, and lib/facts.ts for what "Your box" offers, when it could be read) */
export type LiveFacts = SiteFacts & Partial<Pick<Facts, HandoverFact>>;
type HandoverFact = 'closedWeekdays' | 'closedDates' | 'pickup' | 'delivery';

/** What "Your box" lets a visitor pick (lib/handover.ts), from questions 12 to 14: the days that can't be the day */
function boxChoices(facts: Partial<Pick<Facts, HandoverFact>>, locale: Locale): Record<string, string> {
  if (!facts.closedWeekdays || !facts.closedDates || !facts.pickup || !facts.delivery) return {};
  const h = handoverRules(facts as Pick<Facts, HandoverFact>);
  const say = (bg: string, en: string) => (locale === 'bg' ? bg : en);
  const box = say('„Твоята кутия“', '"Your box"');
  const closed = [...h.closedWeekdays.map((id) => DAYS[id][locale]), ...h.closedDates.map(({ from, to }) => (from === to ? from : `${from} – ${to}`))];
  return {
    [`${box}, ${say('дати, които не могат да се изберат', 'days that can’t be picked')}`]: closed.join(', ') || say('няма', 'none'),
    // with collecting the only way, only the days with pickup hours
    [`${box}, ${say('само дни за вземане', 'only pickup days')}`]: h.pickupDays ? h.pickupDays.map((id) => DAYS[id][locale]).join(', ') : say('не', 'no'),
  };
}

/** Every fact the site shows, by its name. One entry for each of them, so a new fact can't be left out. */
function whatShows(facts: SiteFacts, locale: Locale): Record<string, string> {
  const t = getDictionary(locale);
  const say = (bg: string, en: string) => (locale === 'bg' ? bg : en);
  const plain = (text: string) => text.replace(/ /g, ' ');
  const money = (cents: number) => plain(formatPrice(cents, locale));
  const rules = rulesFrom(facts);
  const contact: Record<keyof Contacts, [name: string, shown: (value: string) => string]> = {
    phone: [say('Телефон', 'Phone'), spaced],
    email: [say('Имейл', 'Email'), (value) => value],
    instagram: ['Instagram', (value) => `@${value}`],
    tiktok: ['TikTok', (value) => `@${value}`],
  };
  const entries: Record<keyof SiteFacts, () => [name: string, value: string][]> = {
    prices: () =>
      popShapes.flatMap((shape) =>
        flavourIds.map((id): [string, string] => {
          const { cents, placeholder } = popPrice(id, shape, rules);
          const shown = `${money(cents)}${placeholder ? say(' (примерна)', ' (sample)') : ''}`;
          return [`${t.box.popShapes[shape].label}, ${plain(t.flavours.items[id].name)}`, shapesSold(id, rules).includes(shape) ? shown : say('не се прави', 'not made')];
        }),
      ),
    // with the prices: a shape that isn't made has none
    pairs: () => [],
    shapeWeights: () =>
      popShapes.map((shape): [string, string] => [
        `${t.box.popShapes[shape].label}, ${say('тегло', 'weight')}`,
        t.box.weight.shown.replace('{grams}', `${rules.weights[shape]}`).replace(/\u00a0/g, ' '),
      ]),
    boxes: () => [
      [say('Най-малка кутия', 'Smallest box'), `${rules.boxes.smallest}`],
      [say('Най-голяма кутия', 'Biggest box'), `${rules.boxes.largest}`],
    ],
    charges: () => {
      const { box, discounts } = rules.charges;
      const boxPrice = (cents: number) => (cents === 0 ? say('влиза в цената', 'included') : money(cents));
      return [
        [
          say('Цена на кутията', 'The box’s price'),
          typeof box === 'number' ? boxPrice(box) : Object.entries(box).map(([size, cents]) => `${say(`${size} броя`, `${size} pops`)} ${boxPrice(cents)}`).join(', '),
        ],
        [
          say('Отстъпки', 'Discounts'),
          discounts.map((each) => `${'percent' in each ? `${each.percent.toLocaleString(htmlLang[locale])}%` : money(each.cents)} ${say(`от ${each.from} броя`, `from ${each.from} pops`)}`).join(', ') ||
            say('няма', 'none'),
        ],
      ];
    },
    vat: () => [[say('ДДС', 'VAT'), rules.vatIncluded ? say('включен в цените', 'included in the prices') : say('не се споменава', 'not mentioned')]],
    leadDays: () => [[say('Поръчва се предварително', 'Orders ahead'), `${rules.leadDays} ${rules.leadDays === 1 ? say('ден', 'day') : say('дни', 'days')}`]],
    contacts: () =>
      Object.entries(inForce(facts.contacts)).map(([key, value]): [string, string] => {
        const [name, shown] = contact[key as keyof Contacts];
        return [name, shown(value)];
      }),
    channels: () => [[say('Приложения, първото е най-отпред', 'Apps, the first one leads'), inForce(facts.channels).map((id) => (id === 'viber' ? 'Viber' : 'WhatsApp')).join(', ')]],
  };
  return Object.fromEntries(Object.values(entries).flatMap((list) => list()));
}

const spaced = (phone: string) => phone.replace(/^(\+359)(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4');

/** The whole message, ready to paste into a chat. `now`: what the site shows today, for the list of what changes on it. */
export function readBackText(all: AllFacts, locale: Locale, now?: LiveFacts, options: ReadBackOptions = {}): string {
  const { answers, open, pages } = readBack(all, locale, options);
  const say = (bg: string, en: string) => (locale === 'bg' ? bg : en);
  const changes = now ? siteChanges(all, now, locale) : [];
  return [
    say('Така разбрахме отговорите ви. Моля, прочетете всичко и ни пишете „да“ или какво да поправим.', 'This is how we understood your answers. Please read everything and reply "yes", or what to correct.'),
    ...(changes.length > 0 ? ['', say('ТОВА СЕ ПРОМЕНЯ (сега на сайта → ново):', 'THIS CHANGES (now on the site → new):'), ...changes] : []),
    ...(pages.live.length > 0 ? ['', say('НОВИ СТРАНИЦИ НА САЙТА, с тези отговори:', 'NEW PAGES ON THE SITE, with these answers:'), ...pages.live] : []),
    ...(pages.live.length > 0 && pages.waiting.length > 0 ? [say('Още чакат отговор:', 'Still waiting for an answer:'), ...pages.waiting] : []),
    ...(pages.confirming.length > 0 ? ['', say('ПОТВЪРЖДАВАНЕ НА ПОРЪЧКИ:', 'CONFIRMING ORDERS:'), ...pages.confirming] : []),
    ...answers.flatMap((part) => ['', part.title, ...part.lines]),
    ...(open.length > 0 ? ['', say('Още чакаме отговор за:', 'Still waiting for an answer on:'), ...open] : []),
    '',
    say(`Версия ${versionOf(all)}`, `Version ${versionOf(all)}`),
  ].join('\n');
}

/** A short code of every answer: it changes with any of them */
export function versionOf(all: AllFacts): string {
  const sorted = (_key: string, value: unknown) =>
    typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value;
  const { createHash } = process.getBuiltinModule('node:crypto');
  return createHash('sha256').update(JSON.stringify(all, sorted)).digest('hex').slice(0, 8);
}

/** The owners' yes to a read-back (docs/client-yes.json) */
export interface Yes {
  date: string;
  version: string;
}

const todayInBulgaria = () => new Intl.DateTimeFormat('en-CA', { dateStyle: 'short', timeZone: 'Europe/Sofia' }).format(new Date());

/** The yes to keep: only one to these very answers */
export function yesTo(version: string, date: string, all: AllFacts, today = todayInBulgaria()): Yes {
  const now = versionOf(all);
  if (version !== now) throw new Error(`The answers are version ${now} now, not ${version}: send the owners a new read-back.`);
  if (!isDate(date)) throw new Error(`Not a date (2027-01-31): ${date}`);
  if (date > today) throw new Error(`${date} is in the future. The date is the day they said yes.`);
  return { date, version };
}

/** Whether the owners have said yes to the answers as they are now; if not, why not */
export function yesProblem(yes: Yes | undefined, all: AllFacts): string | undefined {
  if (!yes) return 'the owners haven’t said yes to a read-back';
  if (yes.version !== versionOf(all)) return `an answer changed after the owners’ yes of ${yes.date}: send a new read-back`;
  return undefined;
}
