import { flavourIds, type Dictionary, type FlavourId } from '@/dictionaries';
import {
  boxPrice,
  boxPriceParts,
  hasSamplePrice,
  isEmpty,
  isFull,
  nextSize,
  popCount,
  popCounts,
  popsIn,
  priceNow,
  type Box,
  type BoxSize,
  type Pop,
  type PopCounts,
  type Step,
} from '@/lib/box';
import type { RestoredBox } from '@/lib/box-storage';
import { dateProblem, handoverSent, noHandover, openHandover, todayIn, type Handover, type HandoverRules } from '@/lib/handover';
import { htmlLang, type Locale } from '@/lib/i18n';
import { popShapes, type PopShape } from '@/lib/pop-shape';
import {
  cakePopBoxRange,
  formatPrice,
  formatPriceChange,
  formatPriceRange,
  popPrice,
  shapesSold,
  type BoxSum,
} from '@/lib/prices';
import { rules, type Rules } from '@/lib/rules';
import { CONTACT, ORDER_CHANNELS, type OrderChannel } from '@/lib/site';

/**
 * Every string Create your box shows or says, from `(box, dictionary, locale)`: the box summary, the picture's label, the tally,
 * what #box-live says, the notes, step names. The words are in the dictionaries (`box`), the numbers and names are filled in here.
 * Money always goes through Intl.NumberFormat (lib/prices.ts), flavour names always come from the dictionary. Pops are always
 * listed in flavour-guide order, then small to large: cake pop, disc, cakesicle.
 */

/** The words box-text reads: the `box` section and the flavour names. A whole Dictionary is one; the client island gets only these. */
export interface BoxWords {
  box: Dictionary['box'];
  flavours: { items: Record<FlavourId, { name: string }> };
  /** "Good to know:" and the pages to read first (the ordering page's allergens, ordering, terms), those that exist: the last step links them */
  info?: { lead: string; links: readonly { href: string; text: string }[] };
}

type Values = Record<string, string | number>;

/** Fills a dictionary template's {placeholders} */
function fill(template: string, values: Values): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in values ? String(values[key]) : match));
}

/** "A, B and C" / „А, Б и В“ ("or" with `disjunction`) */
function list(items: string[], locale: Locale, type: 'conjunction' | 'disjunction' = 'conjunction'): string {
  return new Intl.ListFormat(htmlLang[locale], { type }).format(items);
}

const flavourName = (flavour: FlavourId, t: BoxWords) => t.flavours.items[flavour].name;
/** A flavour's name for a template, and the article English puts before it ("{a} {flavour} disc": "a Cocoa disc", "an Oreo disc");
    Bulgarian templates have no {a} */
const flavourValues = (flavour: FlavourId, t: BoxWords) => {
  const name = flavourName(flavour, t);
  // by the first letter, which is right for today's names; one that sounds otherwise ("Unicorn", "Honey") needs its own rule
  return { flavour: name, a: /^[aeiou]/i.test(name) ? 'an' : 'a' };
};
const empties = (box: Box) => box.size - popCount(box);

/** A pop shape's name on its own, as a label: "Cake pop", „Близалка“ */
export function popShapeName(shape: PopShape, t: BoxWords): string {
  return t.box.popShapes[shape].label;
}

/** A pop shape's word in a sentence, agreeing with how many pops it names: "disc" for 1, "discs" for 2 (or 0); „ескимо“, „ескимота“ */
export function shapeWord(shape: PopShape, count: number, t: BoxWords): string {
  return count === 1 ? t.box.popShapes[shape].one : t.box.popShapes[shape].many;
}

/** "2 cake pops", „1 близалка“ */
const shapeCount = (shape: PopShape, count: number, t: BoxWords) => fill(t.box.shapeCount, { count, shape: shapeWord(shape, count, t) });

/** Each flavour in the box, in flavour-guide order, with its pop shapes in it (cake pop, disc, cakesicle), through `template`
    ("{flavour}: {shapes}"): "Cocoa: 3 cake pops, 1 disc" */
function flavourParts(box: Box, t: BoxWords, template: string, flavourText = (id: FlavourId) => flavourName(id, t)): string[] {
  const counts = popCounts(box);
  return flavourIds.flatMap((flavour) => {
    const shapes = popShapes.filter((shape) => counts[flavour][shape] > 0).map((shape) => shapeCount(shape, counts[flavour][shape], t));
    return shapes.length > 0 ? [fill(template, { flavour: flavourText(flavour), shapes: shapes.join(', ') })] : [];
  });
}

/** A price in a message, with " (includes sample prices)" when it includes a stand-in */
function spokenPrice(box: Box, locale: Locale, t: BoxWords, r: Rules = rules): string {
  return formatPrice(priceNow(box, r), locale) + (hasSamplePrice(box, r) ? t.box.live.sampleSuffix : '');
}

/* -- The box size -- */

/** The line for a builder that couldn't be fetched */
export function notLoadedText(t: BoxWords): string {
  return fill(t.box.notLoaded, { phone: CONTACT.telephoneLocal });
}

/** The box size in words: "Box of 12", the slider's value and its aria-valuetext */
export function sizeName(size: BoxSize, t: BoxWords): string {
  return fill(t.box.sizeName, { size });
}

/* -- The flavours and their pop shapes -- */

/** A pop shape's price beside its stepper, and whether it is a stand-in (the "sample price" marker goes beside it) */
export function popPriceText(flavour: FlavourId, shape: PopShape, locale: Locale, r: Rules = rules): { price: string; sample: boolean } {
  const price = popPrice(flavour, shape, r);
  return { price: formatPrice(price.cents, locale), sample: price.placeholder };
}

/** About how much one pop of a shape weighs, under its price: "about 70 g" for the eyes, "about 70 grams" for screen readers; `plain`
    is the shown words with ordinary spaces, for text that isn't the page (the search data, the read-back) */
export function popWeightText(shape: PopShape, t: Pick<BoxWords, 'box'>, r: Rules = rules): { shown: string; spoken: string; plain: string } {
  const grams = r.weights[shape];
  const shown = fill(t.box.weight.shown, { grams });
  return { shown, spoken: fill(t.box.weight.spoken, { grams }), plain: shown.replace(/\u00a0/g, ' ') };
}

/** A flavour button's name, from its counts by pop shape (lib/box popCounts): "Cocoa", or "Cocoa, 3 in the box: 2 cake
    pops, 1 cakesicle" (the collapsed line's words, which the eyes read under the name) */
export function flavourButtonName(flavour: FlavourId, counts: PopCounts[FlavourId], t: BoxWords): string {
  const n = popShapes.reduce((sum, shape) => sum + counts[shape], 0);
  if (n === 0) return flavourName(flavour, t);
  return fill(t.box.flavourInBox, { flavour: flavourName(flavour, t), n, shapes: shapeCountParts(counts, t).join(', ') });
}

/** A collapsed flavour's line as its parts, from its counts by pop shape (lib/box popCounts): ["2 cake pops", "1 cakesicle"], none
    with none in the box. The page draws each part whole and the dots between them (components/box/Steps.tsx, box.css) */
export function shapeCountParts(counts: PopCounts[FlavourId], t: BoxWords): string[] {
  return popShapes.filter((shape) => counts[shape] > 0).map((shape) => shapeCount(shape, counts[shape], t));
}

/** The group of a flavour's pop shapes: "Cocoa shapes", „Форми – Какао“ */
export function shapesGroupLabel(flavour: FlavourId, t: BoxWords): string {
  return fill(t.box.shapesGroup, { flavour: flavourName(flavour, t) });
}

/** A pop shape's + button: "Add a Cocoa disc", „Добави близалка Какао“ */
export function addLabel(flavour: FlavourId, shape: PopShape, t: BoxWords): string {
  return fill(t.box.add, { ...flavourValues(flavour, t), shape: shapeWord(shape, 1, t) });
}

/** A pop shape's − button: "Take out a Cocoa disc" */
export function takeOutLabel(flavour: FlavourId, shape: PopShape, t: BoxWords): string {
  return fill(t.box.takeOut, { ...flavourValues(flavour, t), shape: shapeWord(shape, 1, t) });
}

/** The box picture's label (role="img"): "Box of 12. Cocoa: 3 cake pops, 1 cakesicle; Oreo: 2 discs; 6 empty", no "empty"
    when full */
export function boxLabel(box: Box, t: BoxWords): string {
  const parts = flavourParts(box, t, t.box.flavourShapes);
  const free = empties(box);
  if (free > 0) parts.push(free === 1 ? t.box.label.emptyOne : fill(t.box.label.empty, { n: free }));
  return fill(t.box.label.pops, { name: sizeName(box.size, t), parts: parts.join(t.box.flavourJoin) });
}

/** The visible tally: "€30.00–34.80 with cake pops" while empty (the slider above names the size), "8 of 12 · €21.20 so far", "12 of 12 · €31.60 box price" */
export function tally(box: Box, t: BoxWords, locale: Locale, r: Rules = rules): string {
  const { before, price, after } = tallyParts(box, t, locale, r);
  return before + price + after;
}

/** Marks where the money goes while a template is filled, so the money can be cut out again */
const MONEY = '\u0000';

/**
 * The tally in parts, so the page can set the money in the display face: the words before it, the money, the words after; and
 * whether the money includes a stand-in price (the page puts the "includes sample prices" marker after it)
 */
export function tallyParts(box: Box, t: BoxWords, locale: Locale, r: Rules = rules): { before: string; price: string; after: string; sample: boolean } {
  let text: string;
  let price: string;
  let sample: boolean;
  if (isEmpty(box)) {
    // the cake pop range, named by the cake pop's word (#53: the shape Fill and Mix start on)
    const range = cakePopBoxRange(box.size, r);
    price = formatPriceRange(range.min, range.max, locale);
    sample = range.placeholder;
    text = fill(t.box.inShape, { price: MONEY, shape: shapeWord('cakepop', 2, t) });
  } else {
    price = formatPrice(priceNow(box, r), locale);
    sample = hasSamplePrice(box, r);
    text = isFull(box)
      ? fill(t.box.tally.full, { size: box.size, price: MONEY })
      : fill(t.box.tally.soFar, { count: popCount(box), size: box.size, price: MONEY });
  }
  const [before, after = ''] = text.split(MONEY);
  return { before, price, after, sample };
}

/** The phone strip's short tally, words dropped so it stays on one line: "14/14" and the money (none while empty) */
export function stripTally(box: Box, locale: Locale, r: Rules = rules): { count: string; price: string | null; sample: boolean } {
  return {
    count: `${popCount(box)}/${box.size}`,
    price: isEmpty(box) ? null : formatPrice(priceNow(box, r), locale),
    sample: hasSamplePrice(box, r),
  };
}

/** The marker after a price: "sample price" beside a stand-in, "includes sample prices" beside a sum with one in it */
export function sampleMark(kind: 'price' | 'total', t: BoxWords): string {
  return t.box.sampleMark[kind];
}

/** The bottom button: "5 more pops to go", then "See your box" once full */
export function toGoLabel(box: Box, t: BoxWords): string {
  const free = empties(box);
  if (free === 0) return t.box.seeYourBox;
  return free === 1 ? t.box.toGoOne : fill(t.box.toGo, { n: free });
}

/** The disc chooser's line, which labels its group, with the pop shape it fills with: "Fill the last 5 with discs", "Fill the
    last one with a disc" */
export function fillLastLabel(box: Box, shape: PopShape, t: BoxWords): string {
  const free = empties(box);
  return free === 1
    ? fill(t.box.shortcuts.fillLastOne, { shape: shapeWord(shape, 1, t) })
    : fill(t.box.shortcuts.fillLast, { n: free, shape: shapeWord(shape, free, t) });
}

/** The price flash: "+€2.90", "−€2.50", one per change (e.g. "+€14.50" for a shortcut). None for no change. Where a discount starts,
    the change would puzzle ("−€0.96" for a pop put in), so it names the discount; where one stops, the new price says enough. */
export function priceFlash(before: Box, after: Box, t: BoxWords, locale: Locale, r: Rules = rules): { text: string; up: boolean } | null {
  const change = priceNow(after, r) - priceNow(before, r);
  const [had, has] = [before, after].map((box) => boxPriceParts(box, r)?.discount ?? 0);
  if (has > 0 && had === 0) return { text: `${t.box.order.discount} ${formatPriceChange(-has, locale)}`, up: true };
  if ((had > 0 && has === 0) || change === 0) return null;
  return { text: formatPriceChange(change, locale), up: change > 0 };
}

/** The price note, the line beside the price. While any price on the menu is a stand-in it never calls the prices final. */
export function priceNoteText(t: BoxWords, r: Rules = rules): string {
  const samples = flavourIds.some((flavour) => shapesSold(flavour, r).some((shape) => popPrice(flavour, shape, r).placeholder));
  const note = samples ? t.box.priceNote.whileSamples : t.box.priceNote;
  return r.vatIncluded ? note.vat : note.noVat;
}

/* -- What #box-live says (#27 item 11) -- */

/** The state after a sentence: "8 of 12, €21.20 so far" or "12 of 12, box price €31.60" (the price with " (includes sample
    prices)" when it does) */
function state(box: Box, t: BoxWords, locale: Locale, r: Rules = rules): string {
  const price = spokenPrice(box, locale, t, r);
  if (isFull(box)) return fill(t.box.live.full, { size: box.size, price });
  return fill(t.box.live.soFar, { count: popCount(box), size: box.size, price });
}

/** After an add or a take-out (−/+, a slot tap), with the box as it is now: "Cocoa: 2 discs in the box. …" */
export function popMessage(box: Box, pop: Pop, t: BoxWords, locale: Locale, r: Rules = rules): string {
  const count = popCounts(box)[pop.flavour][pop.shape];
  const flavour = flavourName(pop.flavour, t);
  const first =
    count > 0
      ? fill(t.box.live.inBox, { flavour, count, shape: shapeWord(pop.shape, count, t) })
      : fill(t.box.live.noneInBox, { flavour, shape: shapeWord(pop.shape, 2, t) });
  let then: string;
  if (isEmpty(box)) then = t.box.live.nowEmpty;
  else if (isFull(box)) then = nowFull(box, t, locale, r);
  else then = `${state(box, t, locale, r)}.`;
  return `${first} ${then}`;
}

function nowFull(box: Box, t: BoxWords, locale: Locale, r: Rules = rules): string {
  return fill(t.box.live.nowFull, { size: box.size, price: spokenPrice(box, locale, t, r) });
}

/** The box-full note (+ on a full box): "Your box is full.", its button offering the next size up (two more); on a 24, take a pop
    out */
export function boxFullNote(box: Box, t: BoxWords, r: Rules = rules): string {
  return nextSize(box.size, r) ? t.box.boxFull.offer : t.box.boxFull.last;
}

/** What #box-live says for it: the offer in words, as the note's button follows it out of hearing */
export function boxFullMessage(box: Box, t: BoxWords, r: Rules = rules): string {
  const next = nextSize(box.size, r);
  return next ? fill(t.box.boxFull.said, { size: next }) : t.box.boxFull.last;
}

/** The box-full note's button: "Make it a box of 14" */
export function sizeUpButton(size: BoxSize, t: BoxWords): string {
  return fill(t.box.boxFull.button, { size });
}

/** After "Make it a box of 14", with the box as it is now */
export function sizeUpMessage(box: Box, pop: Pop, t: BoxWords, locale: Locale, r: Rules = rules): string {
  return `${fill(t.box.live.nowSize, { size: box.size })} ${popMessage(box, pop, t, locale, r)}`;
}

/** "The last one is a Funfetti disc.", „Последната е близалка Фънфети.“: the shape's own sentence (bg agrees with it) */
function lastOne(pop: Pop, t: BoxWords): string {
  return fill(t.box.live.filledOne[pop.shape], flavourValues(pop.flavour, t));
}

/** After "Fill the rest with…": "The last 5 are Funfetti discs. Your box is full: …". Null when nothing was empty (Fill was
    inactive). */
export function fillRestMessage(before: Box, after: Box, pop: Pop, t: BoxWords, locale: Locale, r: Rules = rules): string | null {
  const n = empties(before);
  if (n === 0) return null;
  const first =
    n === 1 ? lastOne(pop, t) : fill(t.box.live.filled, { n, flavour: flavourName(pop.flavour, t), shape: shapeWord(pop.shape, n, t) });
  return `${first} ${nowFull(after, t, locale, r)}`;
}

/** After "Mix the rest evenly": "The last 5 are mixed evenly, all cake pops. Your box is full: …" (one slot left: it names that pop).
    Null when nothing was empty (Mix was inactive). */
export function mixRestMessage(before: Box, after: Box, t: BoxWords, locale: Locale, r: Rules = rules): string | null {
  const n = empties(before);
  if (n === 0) return null;
  const first = after.slots[before.slots.indexOf(null)] as Pop;
  if (n === 1) return `${lastOne(first, t)} ${nowFull(after, t, locale, r)}`;
  return `${fill(t.box.live.mixed, { n, shape: shapeWord(first.shape, n, t) })} ${nowFull(after, t, locale, r)}`;
}

/** What Clear did (announced, and shown under the tools while the bin is Undo), from the box before Clear: "Your box is empty:
    all 12 came out." (one pop: the shape's own sentence, bg agreeing with it). Null for a box that was already empty (Clear was
    inactive): no note. */
export function clearNote(before: Box, t: BoxWords): string | null {
  const n = popCount(before);
  if (n === 0) return null;
  return n === 1 ? t.box.live.clearedOne[popsIn(before)[0].shape] : fill(t.box.live.cleared, { n });
}

/** The size-down undo note's words, short, so a long drag never grows a wall of text: "18 pops came out". `removed` is lib/box
    changeSize's list. Null when nothing came out (a size up, or a smaller box that still holds every pop): no undo note then. */
export function sizeDownNote(removed: readonly Pop[], t: BoxWords): string | null {
  if (removed.length === 0) return null;
  return removed.length === 1 ? t.box.live.sizeDownNote.one : fill(t.box.live.sizeDownNote.many, { n: removed.length });
}

/** What #box-live says for it, a little fuller: "A box of 6 holds 6, so your newest 3 came out."; one pop is named, in its
    shape's own sentence ("…, so your newest pop, a Funfetti disc, came out."). Null when nothing came out. */
export function sizeDownMessage(size: BoxSize, removed: readonly Pop[], t: BoxWords): string | null {
  if (removed.length === 0) return null;
  if (removed.length > 1) return fill(t.box.live.sizeDown, { size, n: removed.length });
  const [pop] = removed;
  return fill(t.box.live.sizeDownOne[pop.shape], { size, ...flavourValues(pop.flavour, t) });
}

/** After Undo, with the restored box: Clear and "Start over" say "Back as it was.", a size change "Back to a box of 12." */
export function undoMessage(kind: 'clear' | 'size' | 'start-over', box: Box, t: BoxWords, locale: Locale, r: Rules = rules): string {
  const first = kind === 'size' ? fill(t.box.live.backToSize, { size: box.size }) : t.box.live.backAsItWas;
  return `${first} ${state(box, t, locale, r)}.`;
}

/** How the off-menu line names a flavour: `box.offMenu.names` first, else the menu's own name. Ids come from a saved record, so
    only own keys count (never "constructor" or "__proto__"). */
function offMenuName(id: string, t: BoxWords): { name: string; gender: 'm' | 'f' | 'n' } | undefined {
  if (Object.hasOwn(t.box.offMenu.names, id)) return t.box.offMenu.names[id];
  if ((flavourIds as readonly string[]).includes(id)) return { name: flavourName(id as FlavourId, t), gender: 'm' };
  return undefined;
}

/** The saved box's line when flavours it held are no longer on the menu (#29 item 6), names joined in flavour-guide order, then
    the gone ones in the order `offMenu.names` lists them. Ids that can't be named are left out; null when none is left to name
    (the UI then shows the plain restored line). */
export function offMenuLine(removed: readonly string[], t: BoxWords, locale: Locale): string | null {
  const gone = Object.keys(t.box.offMenu.names).filter((id) => !(flavourIds as readonly string[]).includes(id));
  const order = (id: string) => {
    const at = (flavourIds as readonly string[]).indexOf(id);
    if (at !== -1) return at;
    const left = gone.indexOf(id);
    return flavourIds.length + (left === -1 ? gone.length : left);
  };
  const named = [...new Set(removed)]
    .sort((a, b) => order(a) - order(b))
    .map((id) => offMenuName(id, t))
    .filter((entry) => entry !== undefined);
  if (named.length === 0) return null;
  if (named.length === 1) return fill(t.box.offMenu.one[named[0].gender], { flavour: named[0].name });
  return fill(t.box.offMenu.many, { flavours: list(named.map((entry) => entry.name), locale) });
}

/** Why a saved box isn't as it was left, one sentence per reason; the plain restored line when it is (or nothing can be named) */
export function restoredLine(saved: RestoredBox, t: BoxWords, locale: Locale): string {
  const { removed, droppedSizes, unsold, resized } = saved;
  const lines = [
    removed.length > 0 && offMenuLine(removed, t, locale),
    droppedSizes && t.box.offMenu.sizes,
    unsold && t.box.offMenu.pairs,
    resized && fill(resized.out > 0 ? t.box.offMenu.size.out : t.box.offMenu.size.kept, resized),
  ].filter((line) => typeof line === 'string');
  return lines.length > 0 ? lines.join(' ') : t.box.restored;
}

/* -- Steps -- */

/** A step's <h2>: "Fill your box", "Your box of 12" */
export function stepHeading(step: Step, box: Box, t: BoxWords): string {
  return fill(t.box.steps.headings[step === 'fill' ? 0 : 1], { size: box.size });
}

/**
 * A step bar button's accessible name: the visible label, then hidden words in order. "Step 1: Fill it, 7 of 12",
 * "Step 2: Your box, €31.60"; "Your box"'s price only for a full box.
 */
export function stepBarName(step: Step, box: Box, t: BoxWords, locale: Locale, r: Rules = rules): string {
  const i = step === 'fill' ? 0 : 1;
  const name = fill(t.box.steps.name, { n: i + 1, label: t.box.steps.labels[i] });
  if (step === 'fill') return name + fill(t.box.steps.detail[0], { count: popCount(box), size: box.size });
  return isFull(box) ? name + fill(t.box.steps.detail[1], { price: spokenPrice(box, locale, t, r) }) : name;
}

/** The detail the step bar shows beside a step's label (its name says it in words): "7/12", the box price; none for "Your box"
    before the box is full */
export function stepBarDetail(step: Step, box: Box, locale: Locale, r: Rules = rules): string | null {
  if (step === 'fill') return `${popCount(box)}/${box.size}`;
  const price = boxPrice(box, r);
  return price === null ? null : formatPrice(price, locale);
}

/* -- Sending (#24) -- */

/** A day in words: "Saturday 12 December 2026", „събота, 12 декември 2026 г.“; without the year for the notes beside the picker.
    Put together from its parts, as engines punctuate the whole date differently (WebKit's has no comma in English). */
export function dayText(date: string, locale: Locale, year = true): string {
  const format = new Intl.DateTimeFormat(htmlLang[locale], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const part = Object.fromEntries(format.formatToParts(new Date(`${date}T00:00:00Z`)).map(({ type, value }) => [type, value]));
  const day = `${part.day} ${part.month}`;
  if (locale === 'bg') return `${part.weekday}, ${day}${year ? ` ${part.year} г.` : ''}`;
  return `${part.weekday} ${day}${year ? ` ${part.year}` : ''}`;
}

/** What the visitor picked on "Your box", what the owners allow, and today in Bulgaria (lib/handover.ts) */
export interface HandoverInput {
  handover: Handover;
  rules: HandoverRules;
  today?: string;
}

/** Why the date picked can't be the day, and that the message leaves it out, in words, or null */
export function dateNote({ handover, rules: h, today = todayIn() }: HandoverInput, t: BoxWords, locale: Locale, r: Rules = rules): string | null {
  const problem = dateProblem(handover, h, today, r);
  if (!problem) return null;
  const words = t.box.handover;
  const why = () => {
    if (problem.kind === 'early') return fill(words.early, { date: dayText(problem.earliest, locale, false) });
    if (problem.kind === 'format') return fill(words.format, { example: problem.example });
    return problem.kind === 'closed' ? words.closed : words.late;
  };
  return `${why()} ${problem.kind === 'format' ? words.leftOutTyped : words.leftOut}`;
}

/** The message's last line: the date, blank to fill in or the day picked */
function handoverLine({ handover, rules: h, today = todayIn() }: HandoverInput, t: BoxWords, locale: Locale, r: Rules): string {
  const s = t.box.summary;
  const { date } = handoverSent(handover, h, today, r);
  return date ? fill(s.dateIs, { date: dayText(date, locale) }) : s.date;
}

/**
 * The box summary that Copy, Send on Viber and WhatsApp send, and that "Your box" shows: greeting, size line, one line per flavour
 * in flavour-guide order with its pop shapes ("Cocoa: 3 cake pops, 1 disc"), the price line, a line saying some prices are samples
 * while any in the box is a stand-in, and the date line: the day the visitor picked, or blank to fill in. No-break
 * spaces in flavour names become plain spaces. Only a full box can be sent, so any other box has none (null); the price line is the
 * box price.
 */
export function boxSummary(
  box: Box,
  t: BoxWords,
  locale: Locale,
  r: Rules = rules,
  { handover = { handover: noHandover, rules: openHandover } }: { handover?: HandoverInput } = {},
): string | null {
  const sum = boxPriceParts(box, r);
  if (!sum) return null;
  const s = t.box.summary;
  const lines = flavourParts(box, t, s.line, (id) => flavourName(id, t).replace(/\u00a0/g, ' '));
  const price = formatPrice(sum.total, locale);
  return [
    s.greeting,
    '',
    fill(s.size, { size: box.size }),
    ...lines,
    ...chargeLines(sum, t, locale).map((line) => fill(s.charge, line)),
    fill(r.vatIncluded ? s.price : s.priceNoVat, { price }),
    ...(hasSamplePrice(box, r) ? [s.sampleNote] : []),
    '',
    handoverLine(handover, t, locale, r),
  ].join('\n');
}

/** The pops together, the box itself and any discount, so the lines add up to the total; none while the pops are all there is to pay */
function chargeLines(sum: BoxSum, t: BoxWords, locale: Locale): { label: string; price: string }[] {
  if (sum.box === 0 && sum.discount === 0) return [];
  return [
    { label: t.box.order.pops, price: formatPrice(sum.pops, locale) },
    ...(sum.box > 0 ? [{ label: t.box.order.box, price: formatPrice(sum.box, locale) }] : []),
    ...(sum.discount > 0 ? [{ label: t.box.order.discount, price: formatPriceChange(-sum.discount, locale) }] : []),
  ];
}

/** One flavour's row in the order on "Your box": its name, its pop shapes (["2 cake pops", "1 disc"]) and what they cost together */
export interface OrderLine {
  flavour: FlavourId;
  name: string;
  shapes: string[];
  price: string;
}

/** The order as "Your box" shows it, laid out like a receipt: the box size, one row per flavour in guide order with its own sum,
    then the total (the price note under it says what it includes). The same box and the same sum as boxSummary, which is the message sent; null until full. */
export function boxOrder(
  box: Box,
  t: BoxWords,
  locale: Locale,
  r: Rules = rules,
): {
  size: string;
  lines: OrderLine[];
  charges: { label: string; price: string }[];
  total: string;
  sample: boolean;
} | null {
  const sum = boxPriceParts(box, r);
  if (!sum) return null;
  const counts = popCounts(box);
  const lines = flavourIds.flatMap((flavour): OrderLine[] => {
    const shapes = popShapes.filter((shape) => counts[flavour][shape] > 0);
    if (shapes.length === 0) return [];
    const cents = shapes.reduce((sum, shape) => sum + counts[flavour][shape] * popPrice(flavour, shape, r).cents, 0);
    return [{ flavour, name: flavourName(flavour, t), shapes: shapeCountParts(counts[flavour], t), price: formatPrice(cents, locale) }];
  });
  return {
    size: sizeName(box.size, t),
    lines,
    charges: chargeLines(sum, t, locale),
    total: formatPrice(sum.total, locale),
    sample: hasSamplePrice(box, r),
  };
}

/** The order channels in a sentence, the first with its preposition: "on Viber or WhatsApp", „във Viber или WhatsApp“ */
export function channelPhrase(channels: readonly OrderChannel[], t: BoxWords, locale: Locale): string {
  const [first, ...rest] = channels;
  return list([t.box.channels.on[first.id], ...rest.map((channel) => channel.name)], locale, 'disjunction');
}

/** The help under the note Send on Viber leaves. Null without Viber in the list (no Send on Viber then). */
export function didntOpenNote(t: BoxWords, locale: Locale, channels: readonly OrderChannel[] = ORDER_CHANNELS): string | null {
  if (!channels.some((channel) => channel.id === 'viber')) return null;
  const others = channels.filter((channel) => channel.id !== 'viber');
  if (others.length === 0) return t.box.finish.didntOpen.alone;
  return fill(t.box.finish.didntOpen.others, { channels: channelPhrase(others, t, locale) });
}

/** The privacy notice's messages-and-calls paragraph, naming the order channels and who runs them */
export function channelsPrivacyParagraph(
  t: BoxWords & { privacy: Dictionary['privacy'] },
  locale: Locale,
  channels: readonly OrderChannel[] = ORDER_CHANNELS,
): string {
  const carriers = list(
    channels.map((channel) => `${channel.name} (${channel.company})`),
    locale,
  );
  const template = channels.length === 1 ? t.privacy.messages.one : t.privacy.messages.many;
  return fill(template, { channels: channelPhrase(channels, t, locale), carriers });
}
