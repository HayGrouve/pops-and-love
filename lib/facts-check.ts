import { flavourIds, getDictionary } from '@/dictionaries';
import { drawnSizes, sizesSold } from '@/lib/box';
import { answer, inForce, type Fact } from './fact';
import { allFacts } from './facts-load';
import { allergens, traces, weekdays, type AllFacts, type Facts, type Payment, type Text } from './facts-types';
import { locales } from './i18n';
import { forgotten } from './facts-words';
import { photos } from './photos';
import { popShapes } from './pop-shape';
import { boxSum, flavoursSold, formatPrice, isSold, popPrice } from './prices';
import { rulesFrom } from './rules';
import { shapeMetrics } from './shape-art';
import type { OrderChannelId } from './site';

/** The questions the owners were asked, in their order: what each is about and the fields it fills (lib/facts.ts, lib/rules.ts) */
export const questions: readonly { title: string; bg: string; fields: readonly (keyof AllFacts)[] }[] = [
  { title: 'Cake pop prices', bg: 'Цени на кейк попс', fields: ['prices'] },
  { title: 'Disc and cakesicle prices', bg: 'Цени на близалка и ескимо', fields: ['prices'] },
  { title: 'Which flavours in which shapes', bg: 'Кои вкусове в кои форми', fields: ['pairs'] },
  { title: 'Shape sizes', bg: 'Размери', fields: ['shapeSizes'] },
  { title: 'Box sizes and mixing', bg: 'Кутии', fields: ['boxes', 'shapesMixInOneBox'] },
  { title: 'Box price and discounts', bg: 'Цена на кутията и отстъпки', fields: ['charges'] },
  { title: 'VAT', bg: 'ДДС', fields: ['vat'] },
  { title: 'Ingredients', bg: 'Съставки', fields: ['ingredients'] },
  { title: 'Allergens', bg: 'Алергени', fields: ['allergens'] },
  { title: 'Claims are true', bg: 'Твърденията на сайта', fields: ['claims'] },
  { title: 'Storage and shelf life', bg: 'Съхранение и годност', fields: ['storage', 'shelfLifeDays'] },
  { title: 'Lead time, urgent orders, days off', bg: 'Срок, спешни поръчки, почивни дни', fields: ['leadDays', 'urgentOrders', 'closedWeekdays', 'closedDates'] },
  { title: 'Pickup', bg: 'Вземане на място', fields: ['pickup'] },
  { title: 'Delivery', bg: 'Доставка', fields: ['delivery'] },
  { title: 'Payment and deposit', bg: 'Плащане и капаро', fields: ['payment'] },
  { title: 'Cancelling, changing the date, complaints', bg: 'Отказ, смяна на дата, оплаквания', fields: ['afterOrdering'] },
  { title: 'Who replies, how fast, when confirmed', bg: 'Отговори и потвърждение', fields: ['replies'] },
  { title: 'Contacts', bg: 'Контакти', fields: ['contacts', 'channels'] },
  { title: 'Company details', bg: 'Фирма', fields: ['company'] },
  { title: 'BFSA registration', bg: 'Регистрация в БАБХ', fields: ['bfsaRegistration'] },
  { title: 'Data controller', bg: 'Лични данни', fields: ['dataController'] },
  { title: 'SuperHosting access', bg: 'Достъп до SuperHosting', fields: ['superHostingAccess'] },
  { title: 'Real photos', bg: 'Снимки', fields: ['photos'] },
  { title: 'Photo rights', bg: 'Права върху снимките', fields: ['photoRights'] },
  { title: 'Macarons and celebration cakes', bg: 'Макарони и торти', fields: ['otherBakes'] },
  { title: 'Reviews', bg: 'Отзиви', fields: ['reviews'] },
  { title: 'About us', bg: 'За вас', fields: ['about'] },
  { title: 'Google Business profile', bg: 'Профил в Google', fields: ['googleProfile'] },
];

/** Questions 1 to this one have to be answered before launch */
export const LAST_BLOCKER = 22;

export interface QuestionState {
  number: number;
  title: string;
  blocker: boolean;
  /** Fields still unknown, e.g. "allergens.lemon", with "(confirm)" after one whose value the site already shows */
  missing: string[];
  /** Answers that can't be right */
  problems: string[];
  /** Words on the site that this answer makes untrue */
  words: string[];
  /** To be sure of before launch */
  warnings: string[];
  done: boolean;
}

export interface Finding {
  question: number;
  text: string;
}

export interface CheckOptions {
  /** Made-up text is fine: these are the sample facts */
  sample?: boolean;
  /** Every string the site shows, by language and place (tests pass their own) */
  words?: readonly SiteWord[];
}

/** Where every question stands */
export function checkFacts(all: AllFacts = allFacts(), options: CheckOptions = {}): QuestionState[] {
  const problems = factProblems(all, options);
  const words = wordsToChange(all, options.words ?? (options.sample ? [] : siteWords()));
  const warnings = factWarnings(all);
  return questions.map(({ title, fields }, i) => {
    const number = i + 1;
    const missing = fields.flatMap((field) => (field === 'prices' ? unaskedPrices(all, number) : unknowns(all[field], field)));
    const of = (list: readonly Finding[]) => list.filter(({ question }) => question === number).map(({ text }) => text);
    const own = of(problems);
    const untrue = of(words);
    const done = missing.length === 0 && own.length === 0 && untrue.length === 0;
    return { number, title, blocker: number <= LAST_BLOCKER, missing, problems: own, words: untrue, warnings: of(warnings), done };
  });
}

function unknowns(value: unknown, name: string): string[] {
  const fact = value as Fact<unknown>;
  if (!fact.status) return Object.entries(value as object).flatMap(([key, inner]) => unknowns(inner, `${name}.${key}`));
  if (fact.status === 'known') return [];
  return ['shown' in fact ? `${name} (confirm)` : name];
}

/** The cake pops' prices are question 1, the other shapes' question 2 */
function unaskedPrices(all: AllFacts, question: number): string[] {
  const rules = rulesFrom(all);
  return soldPairs(all)
    .filter(({ shape }) => (shape === 'cakepop') === (question === 1))
    .flatMap(({ flavour, shape }) => {
      const price = popPrice(flavour, shape, rules);
      if (price.placeholder) return [`prices.${flavour}.${shape}`];
      return price.asked ? [`prices.${flavour}.${shape} (confirm)`] : [];
    });
}

function soldPairs(all: AllFacts) {
  const rules = rulesFrom(all);
  return flavourIds.flatMap((flavour) => popShapes.filter((shape) => isSold(flavour, shape, rules)).map((shape) => ({ flavour, shape })));
}

/* -- The site's words -- */

export interface SiteWord {
  /** "en how.steps.2.title" */
  at: string;
  text: string;
}

/** Every string in both dictionaries, with plain spaces and no joiners, so a search finds it */
export function siteWords(): SiteWord[] {
  const walk = (value: unknown, at: string): SiteWord[] => {
    if (typeof value === 'string') return [{ at, text: value.replace(/\u00a0/g, ' ').replace(/[\u00ad\u2060]/g, '') }];
    if (typeof value !== 'object' || value === null) return [];
    return Object.entries(value).flatMap(([key, inner]) => walk(inner, at.includes(' ') ? `${at}.${key}` : `${at} ${key}`));
  };
  return locales.flatMap((locale) => walk(getDictionary(locale), locale));
}

/** What the site says when a claim is made. A "chocolate-flavoured" coating, „с вкус на шоколад“, isn't a claim of chocolate. */
const CLAIMS: Record<keyof Facts['claims'], RegExp> = {
  madagascanVanilla: /madagas|мадагаск/i,
  realChocolate: /chocolate(?!-flavoured)|(?<!с вкус на )шоколад/i,
  handmade: /hand-?made|by hand|на ръка|ръчн/i,
  bakedForTheDay: /fresh (for|on) the day|за деня|в самия ден|специално за твоя/i,
};
const PICKUP = /\bcollect\b|collection|\bpick(ed|s|ing)?[- ]?(it |them |your box )?up|(?<![а-я])вз(е|и)м/i;
const DELIVERY = /deliver|courier|достав(к|я)|куриер/i;
const MACARONS = /macaron|макарон/i;
const CAKES = /\bcakes?\b(?! ?pop)|торт/i;

/** What an answer in words may speak of: a deposit (unless it says there is none), the ways to pay, the apps, VAT */
const DEPOSIT = /(?<!\b(no|without( a)?|don[’']t (ask for|take) a) )\bdeposit|(?<!\b(no|without)\s)\bprepay|(?<!без |няма |не искаме |не взимаме )(капаро|предплащане|аванс)/i;
const PAID: Record<Payment['methods'][number], RegExp> = {
  cash: /\bcash\b(?! on delivery)|в брой/i,
  card: /\bcards?\b|с карта/i,
  'bank-transfer': /bank transfer|по банк(а|ов)|банков превод/i,
  revolut: /revolut/i,
  'cash-on-delivery': /cash on delivery|наложен платеж/i,
};
const APPS: Record<OrderChannelId, RegExp> = { viber: /viber|вайбър/i, whatsapp: /whats ?app|уатсап/i };
const VAT = /\bVAT\b|ДДС/;

/* -- What can't be right -- */

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL = /^[\w.+-]+@([\w-]+\.)+[a-z]{2,}$/i;
const PHONE = /^\+359[2-9]\d{8}$/;
const CYRILLIC = /[а-я]/i;
/** At least two words, so a name ("Econt") may stay in Latin letters */
const ENGLISH = /[a-z]{2,}\s+[a-z]{2,}/i;
const MADE_UP =
  /^(sample|примерно):|\bsample\b|lorem ipsum|\b(todo|tbd|tbc|xxx)\b|example\.(com|org)|\bwill ask\b|\bto be (filled|confirmed)|ще (по)?питам|да се (попълни|уточни|потвърди)|^[\s.…?-]*$/i;
const GOOGLE = /^https:\/\/((www|maps|business)\.google\.(com|bg)|google\.(com|bg)|(maps\.app\.)?goo\.gl|g\.page|g\.co)\/\S+$/;

const isText = (value: unknown): value is Text =>
  typeof value === 'object' && value !== null && 'bg' in value && 'en' in value && typeof value.bg === 'string' && typeof value.en === 'string';
const euro = (cents: number) => formatPrice(cents, 'en');
const within = (value: number, from: number, to: number) => typeof value === 'number' && value >= from && value <= to;
const wholeWithin = (value: number, from: number, to: number) => Number.isInteger(value) && within(value, from, to);

export function isDate(value: string): boolean {
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value) && value.length === 10;
}

/** The check digit of a 9-digit EIK (13 digits for a branch: its first 9 are the company's) */
export function isEik(value: string): boolean {
  if (!/^(\d{9}|\d{13})$/.test(value) || value.startsWith('000000000')) return false;
  const digits = [...value].map(Number);
  const rest = (from: number) => digits.slice(0, 8).reduce((sum, digit, i) => sum + digit * (i + from), 0) % 11;
  const first = rest(1);
  const check = first === 10 ? rest(3) % 10 : first;
  if (check !== digits[8]) return false;
  if (value.length === 9) return true;
  const weigh = (weights: number[]) => weights.reduce((sum, weight, i) => sum + weight * digits[8 + i], 0) % 11;
  const branch = weigh([2, 7, 3, 5]);
  return (branch === 10 ? weigh([4, 9, 5, 7]) % 10 : branch) === digits[12];
}

/** Every { bg, en } inside a value */
function texts(value: unknown): Text[] {
  if (isText(value)) return [value];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(texts) : [];
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  return typeof value === 'object' && value !== null ? Object.values(value).flatMap(strings) : [];
}

/** Words that an answer makes untrue: the site's, and the owners' own in other answers. Not a wrong answer, so the owners can be sent
    their read-back first. */
export function wordsToChange(all: AllFacts, words: readonly SiteWord[] = siteWords()): Finding[] {
  // the reviews are the customers' own words, and a story may speak of what was once
  const told = saidIn(all, ['ingredients', 'storage', 'urgentOrders', 'pickup', 'delivery', 'payment', 'afterOrdering', 'replies']);
  const everywhere = [...words, ...told];
  const claims = [...everywhere, ...saidIn(all, ['about'])];
  const gone = (question: number, why: string, pattern: RegExp, where: readonly SiteWord[]): Finding[] => {
    const left = where.filter(({ text }) => pattern.test(text)).map(({ at }) => at);
    return left.length === 0 ? [] : [{ question, text: `${why}, but these words say otherwise. Change: ${left.join(', ')}` }];
  };
  const other = answer(all.otherBakes);
  const payment = answer(all.payment);
  const channels = inForce(all.channels);
  return [
    ...(answer(all.vat) === 'not registered' ? gone(7, 'not VAT-registered', VAT, told) : []),
    ...(Object.keys(CLAIMS) as (keyof typeof CLAIMS)[]).flatMap((claim) =>
      answer(all.claims[claim]) === false ? gone(10, `${claim} is not true`, CLAIMS[claim], claims) : [],
    ),
    ...(answer(all.pickup) === 'none' ? gone(13, 'there is no pickup', PICKUP, everywhere) : []),
    ...(answer(all.delivery) === 'none' ? gone(14, 'there is no delivery', DELIVERY, everywhere) : []),
    ...(payment?.deposit === 'none' ? gone(15, 'no deposit', DEPOSIT, told) : []),
    ...(Object.keys(PAID) as (keyof typeof PAID)[])
      // cash on delivery is paid in cash
      .filter((way) => payment && !payment.methods.includes(way) && !(way === 'cash' && payment.methods.includes('cash-on-delivery')))
      .flatMap((way) => gone(15, `${way} is not one of the ways to pay`, PAID[way], saidIn(all, ['payment']))),
    ...(Object.keys(APPS) as OrderChannelId[]).filter((app) => !channels.includes(app)).flatMap((app) => gone(18, `${app} is not one of the apps`, APPS[app], told)),
    ...(other?.macarons === false ? gone(25, 'no macarons', MACARONS, everywhere) : []),
    ...(other?.celebrationCakes === false ? gone(25, 'no celebration cakes', CAKES, everywhere) : []),
  ];
}

/** The owners' own words in some of their answers: "answer payment.how bg" */
function saidIn(all: AllFacts, fields: readonly (keyof AllFacts)[]): SiteWord[] {
  const walk = (value: unknown, at: string): SiteWord[] => {
    if (isText(value)) return locales.map((locale) => ({ at: `${at} ${locale}`, text: value[locale] }));
    if (typeof value !== 'object' || value === null) return [];
    return Object.entries(value).flatMap(([key, inner]) => walk(inner, ['value', 'status'].includes(key) ? at : `${at}.${key}`));
  };
  return fields.flatMap((field) => walk(all[field], `answer ${field}`));
}

export function factProblems(all: AllFacts, { sample = false }: Pick<CheckOptions, 'sample'> = {}): Finding[] {
  const found: Finding[] = [];
  const say = (question: number, text: string) => found.push({ question, text });

  questions.forEach(({ fields }, i) => {
    for (const field of fields) {
      for (const text of texts(all[field])) {
        if (!text.bg.trim() || !text.en.trim()) say(i + 1, `${field}: both languages are needed: "${text.bg}" / "${text.en}"`);
        else if (CYRILLIC.test(text.en)) say(i + 1, `${field}: the English is in Cyrillic: "${text.en}"`);
        else if (field !== 'photoRights' && !CYRILLIC.test(text.bg) && ENGLISH.test(text.bg))
          say(i + 1, `${field}: the Bulgarian is in English: "${text.bg}"`);
      }
      const madeUp = sample ? [] : strings(all[field]).filter((text) => MADE_UP.test(text));
      for (const text of new Set(madeUp)) say(i + 1, `${field}: not a real answer: "${text}"`);
    }
  });

  const rules = rulesFrom(all);
  const sold = soldPairs(all);
  const sizes = sizesSold(rules);
  const { smallest, largest } = rules.boxes;

  // what amounts are measured against, whatever is wrong with the prices
  const cents = sold.map(({ flavour, shape }) => popPrice(flavour, shape, rules).cents).filter((price) => wholeWithin(price, 50, 5000));
  const dearestBox = Math.max(0, ...sizes.map((size) => boxTotal(size * Math.max(0, ...cents), size, rules)));

  const cheapestBox = boxTotal(smallest * Math.min(...cents), smallest, rules);

  // 1, 2, 3: prices and shapes
  for (const { flavour, shape } of sold) {
    const price = popPrice(flavour, shape, rules).cents;
    if (!wholeWithin(price, 50, 5000))
      say(shape === 'cakepop' ? 1 : 2, `prices.${flavour}.${shape} is ${price}: write whole cents, 50 to 5000 (€2.90 is 290)`);
  }
  for (const flavour of flavourIds) {
    const shapes = rules.pairs[flavour];
    if (shapes.length === 0) say(3, `${flavour} is made in no shape: taking a flavour off the menu needs a code change`);
    if (shapes.some((shape) => !popShapes.includes(shape)) || new Set(shapes).size < shapes.length)
      say(3, `${flavour}: each of cakepop, disc, cakesicle at most once, not: ${shapes.join(', ')}`);
  }
  const cakePops = flavoursSold('cakepop', rules);
  if (cakePops.length === 0) say(3, 'no flavour is made as a cake pop, and the builder starts from it: it needs a code change');

  // 4
  const measured = answer(all.shapeSizes);
  if (measured) {
    const drawn = shapeMetrics.disc.headRight - shapeMetrics.disc.headLeft;
    // the drawing is a hair off a whole tenth
    if (!(Math.abs(measured.disc.widthCm - drawn) < 0.55))
      say(4, `the menu's picture of the disc is drawn ${drawn.toFixed(1)} cm wide: redraw it (scripts/shape-thumbs.mjs)`);
  }

  // 5
  const drawable = (size: number) => (drawnSizes as readonly number[]).includes(size);
  if (!drawable(smallest) || !drawable(largest) || smallest >= largest)
    say(5, `boxes from ${smallest} to ${largest}: both ends must be one of ${drawnSizes.join(', ')}, the smallest first`);
  if (answer(all.shapesMixInOneBox) === false) say(5, 'the builder mixes shapes in one box: it needs a code change');

  // 6
  const cheapest = Math.min(...cakePops.map((flavour) => popPrice(flavour, 'cakepop', rules).cents));
  for (const discount of rules.charges.discounts) {
    if (!wholeWithin(discount.from, smallest, largest))
      say(6, `a discount from ${discount.from} pops: boxes are ${smallest} to ${largest}, so nobody would get it as written`);
    if ('percent' in discount && !within(discount.percent, 1, 50)) say(6, `a discount of ${discount.percent}%: write 5 for 5%, between 1 and 50`);
    if ('cents' in discount && !wholeWithin(discount.cents, 50, (discount.from * cheapest) / 2))
      say(6, `a discount of ${discount.cents} cents: whole cents, 50 up to half of the cheapest box (€1.50 is 150)`);
  }
  for (const size of sizes) {
    const { box } = rules.charges;
    const cents = typeof box === 'number' ? box : box[size];
    if (cents === undefined) say(6, `no price for a box of ${size}: every size needs one`);
    else if (cents !== 0 && !wholeWithin(cents, 50, 2000)) say(6, `the box of ${size} costs ${cents}: 0, or whole cents, 50 to 2000 (€1.50 is 150)`);
  }

  // 7
  const vat = answer(all.vat);
  if (vat !== undefined && vat !== 'included' && vat !== 'not registered') say(7, `'included' or 'not registered', not: ${vat}`);

  // 9
  for (const flavour of flavourIds) {
    const set = answer(all.allergens[flavour]);
    if (!set) continue;
    const parts = [
      { where: flavour, part: set },
      ...Object.entries(set.extraIn ?? {}).map(([shape, part]) => ({ where: `${flavour} ${shape}`, part })),
    ];
    if (!set.extraIn) say(9, `${flavour}: extraIn is missing. Write {} only if no shape has anything on top`);
    for (const shape of Object.keys(set.extraIn ?? {}))
      if (!(popShapes as readonly string[]).includes(shape)) say(9, `${flavour}: not a shape: ${shape}`);
    for (const { where, part } of parts) {
      for (const key of ['contains', 'traces'] as const) {
        if (!part?.[key]) {
          say(9, `${where}: ${key} is missing. Write [] only if the owners said there are none`);
          continue;
        }
        const known: readonly string[] = key === 'contains' ? allergens : traces;
        const wrong = part[key].filter((name) => !known.includes(name));
        if (wrong.length > 0)
          say(9, `${where}: ${wrong.join(', ')} can’t be in ${key}: use the words in lib/facts.ts (gluten and nuts with their kind: gluten:wheat)`);
      }
    }
    if (set.contains?.length === 0) say(9, `${flavour}: no allergens at all in a sponge dipped in chocolate? Ask again`);
  }

  // 11, 12
  const days = answer(all.shelfLifeDays);
  if (days !== undefined && !wholeWithin(days, 1, 60)) say(11, `the shelf life must be whole days, 1 to 60: ${days}`);
  if (!wholeWithin(rules.leadDays, 1, 60)) say(12, `leadDays must be whole days, 1 to 60: ${rules.leadDays}. Orders for the same day need other words`);
  for (const day of answer(all.closedWeekdays) ?? []) if (!weekdays.includes(day)) say(12, `not a weekday: ${day}`);
  if (new Set(answer(all.closedWeekdays)).size === 7) say(12, 'closed every day of the week');
  for (const { from, to } of answer(all.closedDates) ?? [])
    if (!isDate(from) || !isDate(to) || from > to) say(12, `not a stretch of dates: ${from} to ${to}`);

  // 13
  const pickup = answer(all.pickup);
  if (pickup && pickup !== 'none') {
    const hours = typeof pickup.hours === 'object' ? Object.entries(pickup.hours) : [];
    if (pickup.hours !== 'by appointment' && hours.every(([, day]) => day.length === 0)) say(13, "pickup has no hours: write them, or 'by appointment'");
    for (const [day, stretches] of hours) {
      if (!weekdays.some((known) => known === day)) say(13, `not a weekday: ${day}`);
      else if (stretches.length > 0 && answer(all.closedWeekdays)?.some((closed) => closed === day))
        say(13, `pickup on ${day}, but question 12 says it is a day off`);
      for (const { from, to } of stretches)
        if (!TIME.test(from) || !TIME.test(to) || from >= to) say(13, `${day}: not opening times: ${from} to ${to}`);
    }
  }

  // 14
  const delivery = answer(all.delivery);
  if (delivery && delivery !== 'none') {
    const { zones } = delivery;
    if (zones.length === 0) say(14, 'delivery has no zones');
    if (new Set(zones.map((zone) => zone.id)).size < zones.length) say(14, 'two delivery zones share an id');
    for (const { id, cents, freeFromCents } of zones) {
      if (cents !== 'free' && cents !== 'agreed' && !wholeWithin(cents, 100, 10000))
        say(14, `${id}: ${cents} for delivery. Write whole cents, 100 to 10000 (€5 is 500), or 'free' or 'agreed'`);
      if (freeFromCents !== undefined && (typeof cents !== 'number' || !wholeWithin(freeFromCents, 1, dearestBox)))
        say(14, `${id}: free from ${freeFromCents}. Whole cents, at most the dearest box (${dearestBox}), and only where delivery has a price`);
      else if (freeFromCents !== undefined && freeFromCents < 1000)
        say(14, `${id}: free from ${euro(freeFromCents)}, really? Every box costs more. Write cents (€40 is 4000), or cents: 'free' if it always is`);
    }
  }
  if (pickup === 'none' && delivery === 'none') say(14, 'neither pickup nor delivery: nobody can get an order');

  // 15
  const payment = answer(all.payment);
  if (payment) {
    if (payment.methods.length === 0) say(15, 'no way to pay');
    if (delivery === 'none' && payment.methods.includes('cash-on-delivery')) say(15, 'cash on delivery, but question 14 says there is no delivery');
    const { deposit } = payment;
    if (deposit === 'none') {
      // an answer
    } else if (deposit && 'cents' in deposit) {
      if (!wholeWithin(deposit.cents, 50, dearestBox))
        say(15, `a deposit of ${deposit.cents} cents: whole cents, 50 to the dearest box, ${dearestBox} cents (€10 is 1000)`);
      else if (deposit.cents > cheapestBox)
        say(15, `a deposit of ${euro(deposit.cents)}, but the cheapest box costs ${euro(cheapestBox)}. Ask again: maybe it is a percentage`);
    } else if (deposit && 'percent' in deposit) {
      if (!within(deposit.percent, 5, 100)) say(15, `a deposit of ${deposit.percent}%: write 50 for 50%, between 5 and 100`);
    } else say(15, "the deposit is empty: { percent: 50 }, { cents: 1000 } or 'none'");
  }

  // 18
  const contacts = inForce(all.contacts);
  const channels = inForce(all.channels);
  if (channels.length === 0) say(18, 'neither Viber nor WhatsApp: the Send step needs a code change');
  if (channels.some((id) => id !== 'viber' && id !== 'whatsapp') || new Set(channels).size < channels.length)
    say(18, `channels: 'viber' and 'whatsapp', each once, not: ${channels.join(', ')}`);
  if (!PHONE.test(contacts.phone)) say(18, `the phone must be +359 and nine digits, no spaces: ${contacts.phone}`);
  if (!EMAIL.test(contacts.email)) say(18, `not an email: ${contacts.email}`);
  for (const app of ['instagram', 'tiktok'] as const)
    if (!/^[\w.]+$/.test(contacts[app])) say(18, `${app}: only the name, without @ or a link: ${contacts[app]}`);

  // 19, 20
  const company = answer(all.company);
  if (company) {
    if (!isEik(company.eik)) say(19, `not an EIK (the check digit is wrong, or it isn't 9 or 13 digits): ${company.eik}`);
    const number = `BG${company.eik.slice(0, 9)}`;
    if (company.vatNumber !== 'none' && company.vatNumber !== number) say(19, `the VAT number of this EIK is ${number}, not ${company.vatNumber}`);
    if (vat === 'included' && company.vatNumber === 'none') say(19, 'question 7 says VAT-registered, but there is no VAT number');
    if (vat === 'not registered' && company.vatNumber !== 'none') say(19, 'question 7 says not VAT-registered, but there is a VAT number');
  }
  const registration = answer(all.bfsaRegistration);
  if (registration !== undefined && !/\d{3}/.test(registration)) say(20, `not a registration number: "${registration}"`);

  // 23, 24
  if (!sample && answer(all.photos) === 'received' && photos.length === 0) say(23, 'no photo has been taken in: run pnpm photos');
  if (answer(all.photos) === 'none' && photos.length > 0) say(23, 'there are photos on the list (lib/photo-manifest.json)');
  if (answer(all.photoRights)?.mayPublish === false && (answer(all.photos) === 'received' || photos.length > 0))
    say(24, 'we have photos that we may not publish: take them off the site (pnpm photos --remove NAME)');

  // 26, 27, 28
  for (const review of answer(all.reviews) ?? [])
    if (!review.text.trim() || !review.name.trim() || !review.permission.trim()) say(26, 'a review needs its text, a name and the permission');
  if (answer(all.about)?.length === 0) say(27, 'about us has no paragraphs');
  const profile = answer(all.googleProfile);
  if (profile !== undefined && profile !== 'none' && !sample && !GOOGLE.test(profile)) say(28, `not a link to a Google profile: ${profile}`);
  return found;
}

/** A full box's total, or 0 while the charges have a hole (question 6 says so) */
function boxTotal(pops: number, size: number, rules: ReturnType<typeof rulesFrom>): number {
  try {
    return boxSum(pops, size, rules).total || 0;
  } catch {
    return 0;
  }
}

/** Answers that may be right, but that someone has to be sure of: today, ingredients that bring an allergen the list doesn't have */
export function factWarnings(all: Pick<AllFacts, 'ingredients' | 'allergens'>): { question: number; text: string }[] {
  return flavourIds.flatMap((flavour) => {
    const [ingredients, set] = [answer(all.ingredients[flavour]), answer(all.allergens[flavour])];
    if (!ingredients || !set) return [];
    const listed = [set, ...Object.values(set.extraIn ?? {})].flatMap((part) => part?.contains ?? []);
    return forgotten(ingredients, listed)
      .filter(({ group }) => !set.why?.[group]?.trim())
      .map(({ allergen, group, word }) => ({
        question: 9,
        text: `${flavour}: "${word}" is in the ingredients, but ${allergen} isn't an allergen. Ask; if it really isn't: why: { ${group}: '…' }`,
      }));
  });
}
