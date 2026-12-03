import { flavourIds, getDictionary } from '@/dictionaries';
import { drawnSizes, sizesSold } from '@/lib/box';
import { answer, inForce, type Fact } from './fact';
import { loadFacts } from './facts-load';
import { allergens, traces, weekdays, type AllFacts, type Facts, type Text } from './facts-types';
import { locales } from './i18n';
import { photos } from './photos';
import { popShapes } from './pop-shape';
import { boxSum, flavoursSold, isSold, popPrice } from './prices';
import { rulesFrom, siteFacts } from './rules';
import { shapeMetrics } from './shape-art';

/** The questions the owners were asked, in their order: what each is about and the fields it fills (lib/facts.ts, lib/rules.ts) */
export const questions: readonly { title: string; fields: readonly (keyof AllFacts)[] }[] = [
  { title: 'Cake pop prices', fields: ['prices'] },
  { title: 'Disc and cakesicle prices', fields: ['prices'] },
  { title: 'Which flavours in which shapes', fields: ['pairs'] },
  { title: 'Shape sizes', fields: ['shapeSizes'] },
  { title: 'Box sizes and mixing', fields: ['boxes', 'shapesMixInOneBox'] },
  { title: 'Box price and discounts', fields: ['charges'] },
  { title: 'VAT', fields: ['vat'] },
  { title: 'Ingredients', fields: ['ingredients'] },
  { title: 'Allergens', fields: ['allergens'] },
  { title: 'Claims are true', fields: ['claims'] },
  { title: 'Storage and shelf life', fields: ['storage', 'shelfLifeDays'] },
  { title: 'Lead time, urgent orders, days off', fields: ['leadDays', 'urgentOrders', 'closedWeekdays', 'closedDates'] },
  { title: 'Pickup', fields: ['pickup'] },
  { title: 'Delivery', fields: ['delivery'] },
  { title: 'Payment and deposit', fields: ['payment'] },
  { title: 'Cancelling, changing the date, complaints', fields: ['afterOrdering'] },
  { title: 'Who replies, how fast, when confirmed', fields: ['replies'] },
  { title: 'Contacts', fields: ['contacts', 'channels'] },
  { title: 'Company details', fields: ['company'] },
  { title: 'BFSA registration', fields: ['bfsaRegistration'] },
  { title: 'Data controller', fields: ['dataController'] },
  { title: 'SuperHosting access', fields: ['superHostingAccess'] },
  { title: 'Real photos', fields: ['photos'] },
  { title: 'Photo rights', fields: ['photoRights'] },
  { title: 'Macarons and celebration cakes', fields: ['otherBakes'] },
  { title: 'Reviews', fields: ['reviews'] },
  { title: 'About us', fields: ['about'] },
  { title: 'Google Business profile', fields: ['googleProfile'] },
];

/** Questions 1 to this one have to be answered before launch */
export const LAST_BLOCKER = 22;

export interface QuestionState {
  number: number;
  title: string;
  blocker: boolean;
  /** Fields still unknown, e.g. "allergens.lemon", with "(confirm)" after one whose value the site already shows */
  missing: string[];
  /** Answers that can't be right, or that the site doesn't follow yet */
  problems: string[];
  done: boolean;
}

export interface CheckOptions {
  /** Made-up text is fine: these are the sample facts */
  sample?: boolean;
  /** Every string the site shows, by language and place (tests pass their own) */
  words?: readonly SiteWord[];
}

/** The owners' answers and what the site works with, in one record */
export const allFacts = (env?: Parameters<typeof loadFacts>[0]): AllFacts => ({ ...loadFacts(env), ...siteFacts });

/** Where every question stands */
export function checkFacts(all: AllFacts = allFacts(), options: CheckOptions = {}): QuestionState[] {
  const problems = factProblems(all, options);
  return questions.map(({ title, fields }, i) => {
    const number = i + 1;
    const missing = fields.flatMap((field) => (field === 'prices' ? unaskedPrices(all, number) : unknowns(all[field], field)));
    const own = problems.filter((problem) => problem.question === number).map((problem) => problem.text);
    return { number, title, blocker: number <= LAST_BLOCKER, missing, problems: own, done: missing.length === 0 && own.length === 0 };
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
const PICKUP = /\bcollect\b|collection|pick(ed)? up|взем(и|еш|ане)/i;
const DELIVERY = /deliver|достав(к|я)/i;
const MACARONS = /macaron|макарон/i;
const CAKES = /\bcakes?\b(?! ?pop)|торт/i;

/* -- What can't be right -- */

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const CYRILLIC = /[а-я]/i;
const MADE_UP = /^(sample|примерно):|\bsample\b|lorem ipsum|\b(todo|tbd|xxx)\b|example\.(com|org)|^[\s.…?-]*$/i;
const GOOGLE = /^https:\/\/([\w-]+\.)*(google\.[a-z.]+|goo\.gl|g\.page|g\.co)\/\S+$/;

const isText = (value: unknown): value is Text =>
  typeof value === 'object' && value !== null && 'bg' in value && 'en' in value && typeof value.bg === 'string' && typeof value.en === 'string';
const within = (value: number, from: number, to: number) => typeof value === 'number' && value >= from && value <= to;
const wholeWithin = (value: number, from: number, to: number) => Number.isInteger(value) && within(value, from, to);

function isDate(value: string): boolean {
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

export function factProblems(all: AllFacts, { sample = false, words }: CheckOptions = {}): { question: number; text: string }[] {
  const found: { question: number; text: string }[] = [];
  const say = (question: number, text: string) => found.push({ question, text });
  const site = words ?? (sample ? [] : siteWords());
  /** The site may not say this any more */
  const gone = (question: number, why: string, pattern: RegExp) => {
    const left = site.filter(({ text }) => pattern.test(text)).map(({ at }) => at);
    if (left.length > 0) say(question, `${why}, but the site still says otherwise. Change: ${left.join(', ')}`);
  };

  questions.forEach(({ fields }, i) => {
    for (const field of fields) {
      for (const text of texts(all[field])) {
        if (!text.bg.trim() || !text.en.trim()) say(i + 1, `${field}: both languages are needed: "${text.bg}" / "${text.en}"`);
        else if (CYRILLIC.test(text.en)) say(i + 1, `${field}: the English is in Cyrillic: "${text.en}"`);
      }
      const madeUp = sample ? [] : strings(all[field]).filter((text) => MADE_UP.test(text));
      for (const text of new Set(madeUp)) say(i + 1, `${field}: not a real answer: "${text}"`);
    }
  });

  const rules = rulesFrom(all);
  const sold = soldPairs(all);
  const sizes = sizesSold(rules);
  const { smallest, largest } = rules.boxes;

  // 1, 2, 3: prices and shapes
  for (const { flavour, shape } of sold) {
    const { cents } = popPrice(flavour, shape, rules);
    if (!wholeWithin(cents, 50, 5000))
      say(shape === 'cakepop' ? 1 : 2, `prices.${flavour}.${shape} is ${cents}: write whole cents, 50 to 5000 (€2.90 is 290)`);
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
  for (const shape of measured ? popShapes : []) {
    const { headLeft, headRight, headTop, headBottom } = shapeMetrics[shape];
    const drawn = { widthCm: headRight - headLeft, heightCm: headBottom - headTop };
    for (const side of ['widthCm', 'heightCm'] as const)
      if (!(Math.abs(measured![shape][side] - drawn[side]) <= 0.5))
        say(4, `${shape}: the menu's picture is drawn ${drawn[side].toFixed(1)} cm (${side}): redraw it (scripts/shape-thumbs.mjs)`);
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
    else if (cents !== 0 && !wholeWithin(cents, 10, 2000)) say(6, `the box of ${size} costs ${cents}: 0, or whole cents, 10 to 2000 (€1.50 is 150)`);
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

  // 10
  for (const [claim, pattern] of Object.entries(CLAIMS) as [keyof Facts['claims'], RegExp][])
    if (answer(all.claims[claim]) === false) gone(10, `${claim} is not true`, pattern);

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
  if (pickup === 'none') gone(13, 'there is no pickup', PICKUP);
  else if (pickup) {
    const hours = Object.entries(pickup.hours);
    if (hours.every(([, day]) => day.length === 0)) say(13, 'pickup has no hours');
    for (const [day, stretches] of hours) {
      if (!weekdays.some((known) => known === day)) say(13, `not a weekday: ${day}`);
      for (const { from, to } of stretches)
        if (!TIME.test(from) || !TIME.test(to) || from >= to) say(13, `${day}: not opening times: ${from} to ${to}`);
    }
  }

  // 14
  const delivery = answer(all.delivery);
  if (delivery === 'none') gone(14, 'there is no delivery', DELIVERY);
  else if (delivery) {
    const { zones } = delivery;
    const dearest = Math.max(...sold.map(({ flavour, shape }) => popPrice(flavour, shape, rules).cents));
    const top = sizes.length > 0 ? boxSumOrZero(largest * dearest, largest, rules) : 0;
    if (zones.length === 0) say(14, 'delivery has no zones');
    if (new Set(zones.map((zone) => zone.id)).size < zones.length) say(14, 'two delivery zones share an id');
    for (const { id, cents, freeFromCents } of zones) {
      if (cents !== 'free' && cents !== 'agreed' && !wholeWithin(cents, 100, 10000))
        say(14, `${id}: ${cents} for delivery. Write whole cents, 100 to 10000 (€5 is 500), or 'free' or 'agreed'`);
      if (freeFromCents !== undefined && (typeof cents !== 'number' || !wholeWithin(freeFromCents, 100, top)))
        say(14, `${id}: free from ${freeFromCents}. Whole cents, at most the dearest box (${top}), and only where delivery has a price`);
    }
    if (zones.some((zone) => zone.cents === 'free' || zone.freeFromCents !== undefined))
      gone(14, 'delivery is sometimes free', /delivery is extra|доставката се доплаща/i);
    if (zones.some((zone) => zone.cents !== 'agreed')) gone(14, 'delivery has a set price', /priced when you order/i);
  }
  if (pickup === 'none' && delivery === 'none') say(14, 'neither pickup nor delivery: nobody can get an order');

  // 15
  const payment = answer(all.payment);
  if (payment) {
    if (payment.methods.length === 0) say(15, 'no way to pay');
    const { deposit } = payment;
    if (deposit !== 'none' && 'cents' in deposit && !wholeWithin(deposit.cents, 100, 50000))
      say(15, `a deposit of ${deposit.cents} cents: write whole cents, 100 or more (€10 is 1000)`);
    if (deposit !== 'none' && 'percent' in deposit && !within(deposit.percent, 5, 100))
      say(15, `a deposit of ${deposit.percent}%: write 50 for 50%, between 5 and 100`);
  }

  // 18
  const contacts = inForce(all.contacts);
  const channels = inForce(all.channels);
  if (channels.length === 0) say(18, 'neither Viber nor WhatsApp: the Send step needs a code change');
  if (channels.some((id) => id !== 'viber' && id !== 'whatsapp') || new Set(channels).size < channels.length)
    say(18, `channels: 'viber' and 'whatsapp', each once, not: ${channels.join(', ')}`);
  if (!/^\+359\d{9}$/.test(contacts.phone)) say(18, `the phone must be +359 and nine digits, no spaces: ${contacts.phone}`);
  if (!/^[^\s@]+@[^\s@]+\.[a-z]+$/i.test(contacts.email)) say(18, `not an email: ${contacts.email}`);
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

  // 25
  const other = answer(all.otherBakes);
  if (other && !other.macarons) gone(25, 'no macarons', MACARONS);
  if (other && !other.celebrationCakes) gone(25, 'no celebration cakes', CAKES);

  // 26, 27, 28
  for (const review of answer(all.reviews) ?? [])
    if (!review.text.trim() || !review.name.trim() || !review.permission.trim()) say(26, 'a review needs its text, a name and the permission');
  if (answer(all.about)?.length === 0) say(27, 'about us has no paragraphs');
  const profile = answer(all.googleProfile);
  if (profile !== undefined && profile !== 'none' && !sample && !GOOGLE.test(profile)) say(28, `not a link to a Google profile: ${profile}`);
  return found;
}

/** A full box's total, or 0 while the charges have a hole (question 6 says so) */
function boxSumOrZero(pops: number, size: number, rules: ReturnType<typeof rulesFrom>): number {
  try {
    return boxSum(pops, size, rules).total;
  } catch {
    return 0;
  }
}
