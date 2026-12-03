import { flavourIds } from '@/dictionaries';
import { boxSizes } from '@/lib/box';
import { answer, type Fact } from './fact';
import { facts as ownerFacts } from './facts';
import { allergens, weekdays, type Allergen, type Facts, type Text } from './facts-types';
import { popShapes } from './pop-shape';
import { boxCharges, boxSum, hasPlaceholder, isSold, popPrices, prices } from './prices';
import { shapeMetrics } from './shape-art';
import { LEAD_DAYS } from './site';

/** The questions the owners were asked, in their order: what each is about and the fields of lib/facts.ts it fills */
export const questions: readonly { title: string; fields: readonly (keyof Facts)[] }[] = [
  { title: 'Cake pop prices', fields: ['cakePopPrices'] },
  { title: 'Disc and cakesicle prices', fields: ['discAndCakesiclePrices'] },
  { title: 'Which flavours in which shapes', fields: ['soldPairs'] },
  { title: 'Shape sizes', fields: ['shapeSizes'] },
  { title: 'Box sizes and mixing', fields: ['boxSizes', 'shapesMixInOneBox'] },
  { title: 'Box price and discounts', fields: ['boxCharges'] },
  { title: 'VAT', fields: ['vatRegistered', 'pricesIncludeVat'] },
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
  { title: 'Contacts', fields: ['contacts', 'orderChannels'] },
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

/** Where every question stands */
export function checkFacts(facts: Facts = ownerFacts): QuestionState[] {
  const problems = factProblems(facts);
  return questions.map(({ title, fields }, i) => {
    const number = i + 1;
    const missing = fields.flatMap((field) => unknowns(facts[field], field));
    const own = problems.filter((problem) => problem.question === number).map((problem) => problem.text);
    return { number, title, blocker: number <= LAST_BLOCKER, missing, problems: own, done: missing.length === 0 && own.length === 0 };
  });
}

function unknowns(value: Facts[keyof Facts] | Fact<unknown>, name: string): string[] {
  if (!('status' in value))
    return Object.entries(value as Record<string, Fact<unknown>>).flatMap(([key, fact]) => unknowns(fact, `${name}.${key}`));
  if (value.status === 'known') return [];
  return ['shown' in value ? `${name} (confirm)` : name];
}

/* -- What can't be right -- */

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const CYRILLIC = /[а-я]/i;

function isDate(value: string): boolean {
  const day = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(value) && value.length === 10;
}

/** The check digit of a 9-digit EIK (13 digits for a branch: its first 9 are the company's) */
export function isEik(value: string): boolean {
  if (!/^(\d{9}|\d{13})$/.test(value)) return false;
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
  if (typeof value !== 'object' || value === null) return [];
  const pair = value as Partial<Text>;
  if (typeof pair.bg === 'string' && typeof pair.en === 'string') return [pair as Text];
  return Object.values(value).flatMap(texts);
}

export function factProblems(facts: Facts): { question: number; text: string }[] {
  const found: { question: number; text: string }[] = [];
  const say = (question: number, text: string) => found.push({ question, text });
  const cents = (question: number, amount: number, what: string) => {
    if (!Number.isInteger(amount) || amount < 0) say(question, `${what} must be whole cents, 0 or more: ${amount}`);
  };

  questions.forEach(({ fields }, i) => {
    for (const field of fields) {
      for (const text of texts(facts[field])) {
        if (!text.bg.trim() || !text.en.trim()) say(i + 1, `${field}: both languages are needed: "${text.bg}" / "${text.en}"`);
        else if (CYRILLIC.test(text.en)) say(i + 1, `${field}: the English is in Cyrillic: "${text.en}"`);
      }
    }
  });

  const pairs = flavourIds.flatMap((flavour) => popShapes.map((shape) => ({ flavour, shape })));
  const soldPairs = pairs.filter(({ flavour, shape }) => isSold(flavour, shape));
  const cakePops = soldPairs.filter((pop) => pop.shape === 'cakepop');
  if (cakePops.length === 0) say(3, 'lib/prices.ts: no flavour is sold as a cake pop, and the builder starts from it');
  if (answer(facts.cakePopPrices) && hasPlaceholder(cakePops)) say(1, 'lib/prices.ts still has a sample cake pop price');
  if (answer(facts.discAndCakesiclePrices) && hasPlaceholder(soldPairs.filter((pop) => pop.shape !== 'cakepop')))
    say(2, 'lib/prices.ts still has sample(…) prices: write the real ones with owner(…)');
  for (const { flavour, shape } of soldPairs)
    if (popPrices[flavour][shape]!.cents <= 0) say(shape === 'cakepop' ? 1 : 2, `lib/prices.ts: no price for ${flavour} ${shape}`);

  const sizes = answer(facts.shapeSizes);
  for (const shape of sizes ? popShapes : []) {
    const { headLeft, headRight, headTop, headBottom } = shapeMetrics[shape];
    const drawn = { widthCm: headRight - headLeft, heightCm: headBottom - headTop };
    for (const side of ['widthCm', 'heightCm'] as const)
      if (Math.abs(sizes![shape][side] - drawn[side]) > 0.5)
        say(4, `${shape}: the menu's picture is drawn ${drawn[side].toFixed(1)} cm (${side}): redraw it (scripts/shape-thumbs.mjs)`);
  }

  // these live elsewhere: the answer has to be written there, not only here
  if (answer(facts.boxSizes) && String(answer(facts.boxSizes)) !== String(boxSizes)) say(5, 'the builder sells other sizes: lib/box.ts LARGEST_BOX, or a code change');
  if (answer(facts.shapesMixInOneBox) === false) say(5, 'the builder mixes shapes in one box: it needs a code change');
  if (answer(facts.boxCharges) && answer(facts.boxCharges) !== boxCharges) say(6, 'write the charges in lib/prices.ts boxCharges');
  if ((answer(facts.pricesIncludeVat) ?? prices.vatIncluded) !== prices.vatIncluded) say(7, 'write it in lib/prices.ts prices.vatIncluded');
  if (answer(facts.vatRegistered) === false && prices.vatIncluded)
    say(7, 'not VAT-registered, but the site says VAT is included: lib/prices.ts prices.vatIncluded: false');
  if ((answer(facts.leadDays) ?? LEAD_DAYS) !== LEAD_DAYS) say(12, 'write the number in lib/site.ts LEAD_DAYS');
  if (!Number.isInteger(LEAD_DAYS) || LEAD_DAYS < 0) say(12, 'lib/site.ts LEAD_DAYS must be a whole number');

  for (const discount of boxCharges.discounts) {
    if ('cents' in discount) cents(6, discount.cents, 'lib/prices.ts: the discount');
    else if (discount.percent <= 0 || discount.percent > 100) say(6, `lib/prices.ts: a discount of ${discount.percent}%`);
  }
  for (const size of boxSizes) {
    try {
      cents(6, boxSum(0, size).box, `lib/prices.ts: the box of ${size}`);
    } catch (error) {
      say(6, `lib/prices.ts: ${(error as Error).message}`);
    }
  }

  for (const flavour of flavourIds) {
    const set = answer(facts.allergens[flavour]);
    if (!set) continue;
    if (set.contains.length === 0) say(9, `${flavour}: no allergens at all in a sponge dipped in chocolate? Ask again`);
    const named = [set, ...Object.values(set.extraIn ?? {})].flatMap((part) => [...(part?.contains ?? []), ...(part?.traces ?? [])]);
    const wrong = named.filter((name) => !allergens.includes(name as Allergen));
    if (wrong.length > 0) say(9, `${flavour}: not one of the 14 allergens: ${wrong.join(', ')}`);
  }

  for (const [claim, fact] of Object.entries(facts.claims))
    if (answer(fact) === false) say(10, `${claim} is not true: take it out of the copy (docs/client-answers.md, question 10)`);

  const days = answer(facts.shelfLifeDays);
  if (days !== undefined && !(Number.isInteger(days) && days > 0)) say(11, `shelf life must be whole days: ${days}`);
  for (const day of answer(facts.closedWeekdays) ?? []) if (!weekdays.includes(day)) say(12, `not a weekday: ${day}`);
  if ((answer(facts.closedWeekdays) ?? []).length === 7) say(12, 'closed every day of the week');
  for (const { from, to } of answer(facts.closedDates) ?? [])
    if (!isDate(from) || !isDate(to) || from > to) say(12, `not a stretch of dates: ${from} to ${to}`);

  const pickup = answer(facts.pickup);
  if (pickup && pickup !== 'none') {
    const hours = Object.entries(pickup.hours);
    if (hours.every(([, day]) => day.length === 0)) say(13, 'pickup has no hours');
    for (const [day, stretches] of hours) {
      if (!weekdays.some((known) => known === day)) say(13, `not a weekday: ${day}`);
      for (const { from, to } of stretches)
        if (!TIME.test(from) || !TIME.test(to) || from >= to) say(13, `${day}: not opening times: ${from} to ${to}`);
    }
  }

  const delivery = answer(facts.delivery);
  if (delivery && delivery !== 'none') {
    if (delivery.zones.length === 0) say(14, 'delivery has no zones');
    if (new Set(delivery.zones.map((zone) => zone.id)).size < delivery.zones.length) say(14, 'two delivery zones share an id');
    for (const zone of delivery.zones) {
      if (zone.cents !== null) cents(14, zone.cents, zone.id);
      if (zone.freeFromCents !== undefined) cents(14, zone.freeFromCents, `${zone.id} free from`);
    }
  }
  if (pickup === 'none' && delivery === 'none') say(14, 'neither pickup nor delivery: nobody can get an order');

  const payment = answer(facts.payment);
  if (payment) {
    if (payment.methods.length === 0) say(15, 'no way to pay');
    const { deposit } = payment;
    if (deposit !== 'none' && 'cents' in deposit) cents(15, deposit.cents, 'the deposit');
    if (deposit !== 'none' && 'percent' in deposit && !(deposit.percent > 0 && deposit.percent <= 100))
      say(15, `a deposit of ${deposit.percent}%`);
  }

  const company = answer(facts.company);
  if (company) {
    if (!isEik(company.eik)) say(19, `not an EIK (the check digit is wrong, or it isn't 9 or 13 digits): ${company.eik}`);
    const registered = answer(facts.vatRegistered);
    if (registered === true && company.vatNumber === 'none') say(19, 'VAT-registered, but no VAT number');
    if (registered === false && company.vatNumber !== 'none') say(19, 'not VAT-registered, but there is a VAT number');
    if (company.vatNumber !== 'none' && !/^BG\d{9,10}$/.test(company.vatNumber)) say(19, `not a VAT number: ${company.vatNumber}`);
  }
  if (answer(facts.bfsaRegistration)?.trim() === '') say(20, 'the registration number is empty');
  if (answer(facts.photoRights)?.mayPublish === false && answer(facts.photos) === 'received')
    say(24, 'we have photos that we may not publish: take them off the site');
  for (const review of answer(facts.reviews) ?? [])
    if (!review.text.trim() || !review.name.trim() || !review.permission.trim()) say(26, 'a review needs its text, a name and the permission');
  const profile = answer(facts.googleProfile);
  if (profile !== undefined && profile !== 'none' && !/^https:\/\/\S+$/.test(profile)) say(28, `not a link: ${profile}`);
  return found;
}
