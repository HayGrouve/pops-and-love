import { flavourIds, type Dictionary, type FlavourId } from '@/dictionaries';
import {
  boxPrice,
  flavourCounts,
  isEmpty,
  isFull,
  nextSize,
  popCount,
  popsCents,
  type Box,
  type BoxSize,
  type Step,
} from '@/lib/box';
import { htmlLang, type Locale } from '@/lib/i18n';
import { flavourPrices, formatPrice, formatPriceChange, fromPrice, prices, type PriceMode } from '@/lib/prices';
import { ORDER_CHANNELS, type OrderChannel } from '@/lib/site';

/**
 * Every string Create your box shows or says, from `(box, dictionary, locale)`: the box summary, the picture's label, the tally,
 * what #box-live says, the notes, step names. The words are in the dictionaries (`box`), the numbers and names are filled in here.
 * Money always goes through Intl.NumberFormat (lib/prices.ts), flavour names always come from the dictionary.
 */

/** The words box-text reads: the `box` section and the flavour names. A whole Dictionary is one; the client island gets only these. */
export interface BoxWords {
  box: Dictionary['box'];
  flavours: { items: Record<FlavourId, { name: string }> };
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
const empties = (box: Box) => box.size - popCount(box);

/* -- Step 1 -- */

/** A size card's text: "Box of 12" and "from €30.00" (the exact price alone when every flavour costs the same) */
export function sizeCard(size: BoxSize, t: BoxWords, locale: Locale): { name: string; price: string } {
  const from = fromPrice(size);
  const price = formatPrice(from.cents, locale);
  return { name: fill(t.box.sizeName, { size }), price: from.exact ? price : fill(t.box.from, { price }) };
}

/* -- Step 2 -- */

/** A flavour row's price: "€2.90 each" */
export function flavourRowPrice(flavour: FlavourId, t: BoxWords, locale: Locale): string {
  return fill(t.box.each, { price: formatPrice(flavourPrices[flavour].cents, locale) });
}

/** The row's + button: "Add a Raspberry" */
export function addLabel(flavour: FlavourId, t: BoxWords): string {
  return fill(t.box.add, { flavour: flavourName(flavour, t) });
}

/** The row's − button: "Take out a Raspberry" */
export function takeOutLabel(flavour: FlavourId, t: BoxWords): string {
  return fill(t.box.takeOut, { flavour: flavourName(flavour, t) });
}

/** The box picture's label (role="img"): "Box of 12: 3 Raspberry, 2 Lemon, 7 empty", flavours in guide order, no "empty" when full */
export function boxLabel(box: Box, t: BoxWords): string {
  const counts = flavourCounts(box);
  const parts = flavourIds.filter((id) => counts[id] > 0).map((id) => `${counts[id]} ${flavourName(id, t)}`);
  const free = empties(box);
  if (free > 0) parts.push(free === 1 ? t.box.label.emptyOne : fill(t.box.label.empty, { n: free }));
  return fill(t.box.label.pops, { name: fill(t.box.sizeName, { size: box.size }), parts: parts.join(', ') });
}

/** The visible tally: the size card's text while empty, "8 of 12 · €21.20 so far", "12 of 12 · €31.60 box price" */
export function tally(box: Box, t: BoxWords, locale: Locale): string {
  const { before, price, after } = tallyParts(box, t, locale);
  return before + price + after;
}

/** Marks where the money goes while a template is filled, so the money can be cut out again */
const MONEY = '\u0000';

/** The tally in three parts, so the page can set the money in the display face: the words before it, the money, the words after */
export function tallyParts(box: Box, t: BoxWords, locale: Locale): { before: string; price: string; after: string } {
  let text: string;
  let price: string;
  if (isEmpty(box)) {
    const from = fromPrice(box.size);
    price = formatPrice(from.cents, locale);
    const card = fill(t.box.sizeName, { size: box.size });
    text = fill(t.box.tally.empty, { name: card, from: from.exact ? MONEY : fill(t.box.from, { price: MONEY }) });
  } else {
    price = formatPrice(popsCents(box), locale);
    text = isFull(box)
      ? fill(t.box.tally.full, { size: box.size, price: MONEY })
      : fill(t.box.tally.soFar, { count: popCount(box), size: box.size, price: MONEY });
  }
  const [before, after = ''] = text.split(MONEY);
  return { before, price, after };
}

/** The bottom button: "5 more pops to go", then "See your box" once full */
export function toGoLabel(box: Box, t: BoxWords): string {
  const free = empties(box);
  if (free === 0) return t.box.seeYourBox;
  return free === 1 ? t.box.toGoOne : fill(t.box.toGo, { n: free });
}

/** The disc chooser's line, which labels its group: "Fill the last 5 with" */
export function fillLastLabel(box: Box, t: BoxWords): string {
  const free = empties(box);
  return free === 1 ? t.box.shortcuts.fillLastOne : fill(t.box.shortcuts.fillLast, { n: free });
}

/** The price flash: "+€2.90", "−€2.50", one per change (e.g. "+€14.50" for a shortcut). None for no change. */
export function priceFlash(cents: number, locale: Locale): string | null {
  return cents === 0 ? null : formatPriceChange(cents, locale);
}

/** The line beside the price: "Sample prices, not real" in sample mode, the price note when live, nothing when hidden */
export function priceNoteText(mode: PriceMode, t: BoxWords, vatIncluded: boolean = prices.vatIncluded): string | null {
  if (mode === 'hidden') return null;
  if (mode === 'sample') return t.box.sample;
  return vatIncluded ? t.box.priceNote.vat : t.box.priceNote.noVat;
}

/* -- What #box-live says (#27 item 11) -- */

/** The state after a sentence: "8 of 12, €21.20 so far" or "12 of 12, box price €31.60" */
function state(box: Box, t: BoxWords, locale: Locale): string {
  const price = formatPrice(popsCents(box), locale);
  if (isFull(box)) return fill(t.box.live.full, { size: box.size, price });
  return fill(t.box.live.soFar, { count: popCount(box), size: box.size, price });
}

/** After an add or a take-out (−/+, row tap, slot tap), with the box as it is now */
export function popMessage(box: Box, flavour: FlavourId, t: BoxWords, locale: Locale): string {
  const count = flavourCounts(box)[flavour];
  const name = flavourName(flavour, t);
  const first = count > 0 ? fill(t.box.live.inBox, { flavour: name, count }) : fill(t.box.live.noneInBox, { flavour: name });
  let then: string;
  if (isEmpty(box)) then = t.box.live.nowEmpty;
  else if (isFull(box)) then = nowFull(box, t, locale);
  else then = `${state(box, t, locale)}.`;
  return `${first} ${then}`;
}

function nowFull(box: Box, t: BoxWords, locale: Locale): string {
  return fill(t.box.live.nowFull, { size: box.size, price: formatPrice(popsCents(box), locale) });
}

/** The box-full note (+ on a full box; shown and announced): offers the next size up, except on a 24 */
export function boxFullNote(box: Box, flavour: FlavourId, t: BoxWords): string {
  const next = nextSize(box.size);
  const name = flavourName(flavour, t);
  return next ? fill(t.box.boxFull.offer, { flavour: name, size: next }) : fill(t.box.boxFull.last, { flavour: name });
}

/** The box-full note's button: "Make it a box of 24" */
export function sizeUpButton(size: BoxSize, t: BoxWords): string {
  return fill(t.box.boxFull.button, { size });
}

/** After "Make it a box of 24", with the box as it is now */
export function sizeUpMessage(box: Box, flavour: FlavourId, t: BoxWords, locale: Locale): string {
  return `${fill(t.box.live.nowSize, { size: box.size })} ${popMessage(box, flavour, t, locale)}`;
}

function lastOne(flavour: FlavourId, t: BoxWords) {
  return fill(t.box.live.filledOne, { flavour: flavourName(flavour, t) });
}

/** After "Fill the rest with…": "The last 5 are Lemon. Your box is full: …". Null when nothing was empty (Fill was inactive). */
export function fillRestMessage(before: Box, after: Box, flavour: FlavourId, t: BoxWords, locale: Locale): string | null {
  const n = empties(before);
  if (n === 0) return null;
  const first = n === 1 ? lastOne(flavour, t) : fill(t.box.live.filled, { n, flavour: flavourName(flavour, t) });
  return `${first} ${nowFull(after, t, locale)}`;
}

/** After "Mix the rest evenly": "The last 5 are mixed evenly. Your box is full: …" (one slot left: it names that flavour). Null
    when nothing was empty (Mix was inactive). */
export function mixRestMessage(before: Box, after: Box, t: BoxWords, locale: Locale): string | null {
  const n = empties(before);
  if (n === 0) return null;
  if (n === 1) {
    const slot = before.slots.indexOf(null);
    return `${lastOne(after.slots[slot] as FlavourId, t)} ${nowFull(after, t, locale)}`;
  }
  return `${fill(t.box.live.mixed, { n })} ${nowFull(after, t, locale)}`;
}

/** What Clear did (announced, and shown under the tools while the bin is Undo), from the box before Clear: "Your box is empty:
    all 12 came out." Null for a box that was already empty (Clear was inactive): no note. */
export function clearNote(before: Box, t: BoxWords): string | null {
  const n = popCount(before);
  if (n === 0) return null;
  return n === 1 ? t.box.live.clearedOne : fill(t.box.live.cleared, { n });
}

/** A size-down undo note: "A box of 6 holds 6, so your newest 3 came out: 2 Lemon, 1 Vanilla bean." Flavours in the order they came
    out, newest first. `removed` is lib/box changeSize's list. Null when nothing came out (a size up, or a smaller box that still
    holds every pop): there is no undo note then. */
export function sizeDownNote(size: BoxSize, removed: readonly FlavourId[], t: BoxWords): string | null {
  if (removed.length === 0) return null;
  if (removed.length === 1) return fill(t.box.live.sizeDownOne, { size, flavour: flavourName(removed[0], t) });
  const counts = new Map<FlavourId, number>();
  for (const flavour of removed) counts.set(flavour, (counts.get(flavour) ?? 0) + 1);
  const pops = [...counts].map(([flavour, count]) => fill(t.box.live.sizeDownPops, { count, flavour: flavourName(flavour, t) }));
  return fill(t.box.live.sizeDown, { size, n: removed.length, pops: pops.join(', ') });
}

/** After Undo, with the restored box: Clear and "Start over" say "Back as it was.", a size change "Back to a box of 12." */
export function undoMessage(kind: 'clear' | 'size' | 'start-over', box: Box, t: BoxWords, locale: Locale): string {
  const first = kind === 'size' ? fill(t.box.live.backToSize, { size: box.size }) : t.box.live.backAsItWas;
  return `${first} ${state(box, t, locale)}.`;
}

/** How the off-menu line names a flavour: `box.offMenu.names` first, else the menu's own name. Ids come from a saved record, so
    only own keys count (never "constructor" or "__proto__"). */
function offMenuName(id: string, t: BoxWords): { name: string; gender: 'm' | 'f' } | undefined {
  if (Object.hasOwn(t.box.offMenu.names, id)) return t.box.offMenu.names[id];
  if ((flavourIds as readonly string[]).includes(id)) return { name: flavourName(id as FlavourId, t), gender: 'm' };
  return undefined;
}

/** The saved box's line when flavours it held are no longer on the menu (#29 item 6), names joined in flavour-guide order. Ids
    that can't be named are left out; null when none is left to name (the UI then shows the plain restored line). */
export function offMenuLine(removed: readonly string[], t: BoxWords, locale: Locale): string | null {
  const order = (id: string) => {
    const at = (flavourIds as readonly string[]).indexOf(id);
    return at === -1 ? flavourIds.length : at;
  };
  const named = [...new Set(removed)]
    .sort((a, b) => order(a) - order(b))
    .map((id) => offMenuName(id, t))
    .filter((entry) => entry !== undefined);
  if (named.length === 0) return null;
  if (named.length === 1) return fill(t.box.offMenu.one[named[0].gender], { flavour: named[0].name });
  return fill(t.box.offMenu.many, { flavours: list(named.map((entry) => entry.name), locale) });
}

/* -- Steps -- */

/** A step's <h2>: "Choose your box", "Fill your box of 12", "Your box of 12". Steps 2 and 3 name the size, so they take a box. */
export function stepHeading(step: 1, box: Box | null, t: BoxWords): string;
export function stepHeading(step: 2 | 3, box: Box, t: BoxWords): string;
export function stepHeading(step: Step, box: Box | null, t: BoxWords): string {
  return fill(t.box.steps.headings[step - 1], { size: box?.size ?? '' });
}

/**
 * A step bar button's accessible name: the visible label, then hidden words in order. "Step 1: Size, box of 12",
 * "Step 2: Fill it, 7 of 12", "Step 3: Your box, €31.60"; without a box, "Step 1: Size"; step 3's price only for a full box.
 */
export function stepBarName(step: Step, box: Box | null, t: BoxWords, locale: Locale): string {
  const name = fill(t.box.steps.name, { n: step, label: t.box.steps.labels[step - 1] });
  if (!box) return name;
  const detail = t.box.steps.detail[step - 1];
  if (step === 1) return name + fill(detail, { size: box.size });
  if (step === 2) return name + fill(detail, { count: popCount(box), size: box.size });
  const price = boxPrice(box);
  return price === null ? name : name + fill(detail, { price: formatPrice(price, locale) });
}

/** The detail the step bar shows beside a step's label (its name says it in words): the size, "7/12", the box price. None
    without a box, nor for step 3 before the box is full. */
export function stepBarDetail(step: Step, box: Box | null, locale: Locale): string | null {
  if (!box) return null;
  if (step === 1) return String(box.size);
  if (step === 2) return `${popCount(box)}/${box.size}`;
  const price = boxPrice(box);
  return price === null ? null : formatPrice(price, locale);
}

/* -- Sending (#24) -- */

/**
 * The box summary that Copy, Send on Viber and WhatsApp send, and that step 3 shows: greeting, size line, one "n × Flavour" line
 * per flavour in flavour-guide order, the price line, and blank date and collect-or-delivery lines. No-break spaces in flavour names
 * become plain spaces. Only a full box can be sent, so any other box has none (null); the price line is the box price.
 */
export function boxSummary(box: Box, t: BoxWords, locale: Locale, vatIncluded: boolean = prices.vatIncluded): string | null {
  if (!isFull(box)) return null;
  const s = t.box.summary;
  const counts = flavourCounts(box);
  const lines = flavourIds
    .filter((id) => counts[id] > 0)
    .map((id) => fill(s.line, { count: counts[id], flavour: flavourName(id, t).replace(/\u00a0/g, ' ') }));
  const price = formatPrice(popsCents(box), locale);
  return [
    s.greeting,
    '',
    fill(s.size, { size: box.size }),
    ...lines,
    fill(vatIncluded ? s.price : s.priceNoVat, { price }),
    '',
    s.date,
    s.delivery,
  ].join('\n');
}

/** The order channels in a sentence, the first with its preposition: "on Viber or WhatsApp", „във Viber или WhatsApp“ */
function channelPhrase(channels: readonly OrderChannel[], t: BoxWords, locale: Locale): string {
  const [first, ...rest] = channels;
  return list([t.box.channels.on[first.id], ...rest.map((channel) => channel.name)], locale, 'disjunction');
}

/** The note 2 s after Send on Viber if the page is still showing. Null without Viber in the list (no Send on Viber then). */
export function didntOpenNote(t: BoxWords, locale: Locale, channels: readonly OrderChannel[] = ORDER_CHANNELS): string | null {
  if (!channels.some((channel) => channel.id === 'viber')) return null;
  const others = channels.filter((channel) => channel.id !== 'viber');
  if (others.length === 0) return t.box.finish.didntOpen.alone;
  return fill(t.box.finish.didntOpen.others, { channels: channelPhrase(others, t, locale) });
}

/** The privacy notice's messages-and-calls paragraph (#24), naming the order channels and who runs them */
export function channelsPrivacyParagraph(
  t: BoxWords & { privacy: Dictionary['privacy'] },
  locale: Locale,
  channels: readonly OrderChannel[] = ORDER_CHANNELS,
): string {
  const carriers = list(
    channels.map((channel) => `${channel.name} (${channel.company})`),
    locale,
  );
  const template = channels.length === 1 ? t.privacy.box.messages.one : t.privacy.box.messages.many;
  return fill(template, { channels: channelPhrase(channels, t, locale), carriers });
}
