/**
 * The page's words, one dictionary per language (en.ts, bg.ts). Plain strings only: no HTML. Typography that the design relies
 * on is written as Unicode escapes, so it stays visible in the source:
 *   \u00a0  no-break space (keeps "6 flavours", "в 6 вкуса" and the like on one line)
 *   \u2060  word joiner (no break after the hyphen in "по-горе")
 * Headings that break onto set lines are arrays of lines; the last line of a heading is the italic phrase that lands it.
 */

import type { PopShape } from '@/lib/pop-shape';
import type { OrderChannelId } from '@/lib/site';

export const flavourIds = ['cocoa', 'vanilla', 'brownie', 'redvelvet', 'funfetti', 'oreo'] as const;
export type FlavourId = (typeof flavourIds)[number];

export interface FlavourCopy {
  /** The name under the pop */
  name: string;
  /** The note under the name */
  note: string;
  /** The pop's photograph */
  alt: string;
  /** Accessible name of the pop's button */
  more: string;
  /** The speech bubble: its greeting, its sentence (the owners' words, 2026-12-13: inside and coat) and the ingredients. `made` stays empty until the owners
      give the ingredients (lib/facts.ts): the bubble then shows no "Made with" at all. */
  hi: string;
  body: string;
  made: string[];
}

export interface Step {
  title: string;
  body: string;
}

/** One callout on the craft section's cut-open pop: a step of the work, as the heading names it, and the line under it */
export interface CraftPart {
  name: string;
  note: string;
}

export interface Dictionary {
  meta: {
    title: string;
    description: string;
  };
  skip: string;
  nav: {
    aria: string;
    flavours: string;
    how: string;
    /** The order link in the nav and the footer, to the box */
    cta: string;
  };
  /** The switcher's accessible name when it points to this language: "English, EN", "Български, BG". It contains the visible code
      as a word of its own (WCAG 2.5.3 Label in Name: "(EN)" in brackets would not count), so "click EN" works for voice control. */
  switchTo: string;
  hero: {
    line1: string;
    /** The italic second line */
    line2: string;
    sub: string;
    /** The one call to action: down to the flavour guide */
    cta: string;
    alt: string;
  };
  flavours: {
    title: string;
    intro: string;
    /** "Made with": the ingredients label in each bubble, shown only over a flavour's non-empty `made` */
    madeWith: string;
    /** The bubble's close button */
    close: string;
    /** The link under the six, to the box */
    toBox: string;
    items: Record<FlavourId, FlavourCopy>;
  };
  craft: {
    /** Set lines; the last is italic */
    title: string[];
    /** The three steps the heading names, each pointing at its part of the pop, in the order the work is done: the centre,
        the shell, the drizzle (components/Home.tsx Craft) */
    parts: [CraftPart, CraftPart, CraftPart];
    /** The pop cut open (the whole pop over it is decoration) */
    alt: string;
  };
  how: {
    title: string;
    /** Fill the box, send it, collect or have it delivered */
    steps: [Step, Step, Step];
    alt: string;
  };
  close: {
    /** Set lines; the last is italic */
    title: string[];
    body: string;
    /** The order button's spoken label before the phone number, e.g. "Call" (the button shows only the icon and the number) */
    cta: string;
  };
  /** Create your box (lib/box-text.ts fills the {placeholders}) */
  box: BoxCopy;
  /* -- Edge pages: 404, error, offline, and the connection banner (components/StatusPage.tsx, ConnectionStatus.tsx) -- */
  status: {
    /** The link back to the home page */
    home: string;
    notFound: StatusCopy;
    error: StatusCopy & { retry: string };
    offline: StatusCopy & { retry: string };
    /** The banner while the browser is offline, and the word it leaves on its way out when the connection is back */
    banner: { offline: string; online: string };
  };
  footer: {
    navAria: string;
  };
  privacy: PrivacyCopy;
}

/** A cookie or storage entry on the privacy page: its name, then what it does. The name is a technical key, shown as code and never
    translated (NEXT_LOCALE), unless `plain` says it is words in the page's language (Offline copies). */
export interface PrivacyItem {
  name: string;
  body: string;
  plain?: true;
}

/**
 * The privacy notice (/bg/privacy, /en/privacy). Paragraphs are plain strings; three placeholders become links when rendered:
 * {email} (the order address), {phone} (the phone number) and {cpdp} (the data protection authority's website). A paragraph that is
 * just {messages} is the messages-and-calls paragraph, below.
 */
export interface PrivacyCopy {
  /** The footer link to the page */
  link: string;
  meta: {
    title: string;
    description: string;
  };
  title: string;
  /** "Last updated", before the date (lib/site.ts CONTENT_UPDATED.privacy) */
  updated: string;
  intro: string;
  /** Each section: a heading, then paragraphs and lists of cookie/storage entries in order */
  sections: { title: string; body: (string | PrivacyItem[])[] }[];
  /** The messages-and-calls paragraph, for several order channels and for one: lib/box-text.ts channelsPrivacyParagraph fills
      {channels} and {carriers} */
  messages: { many: string; one: string };
}

/** One edge page: its <title>, the small label over the heading, the heading's two lines (the second italic), a sentence, and
    what the pop beside it says (no bubble words: it types • • •) */
export interface StatusCopy {
  title: string;
  label: string;
  heading: [string, string];
  body: string;
  say?: string;
}

/**
 * Create your box: the section's words (#25, #27, #23, #24, #29 and the build spec #33). Strings with {placeholders} are templates
 * that lib/box-text.ts fills: {size} a box size, {count} and {n} numbers, {price} money from Intl.NumberFormat, {flavour} a flavour
 * name from `flavours.items`, {shape} a pop shape's word from `popShapes`. Each placeholder appears in the string where the sentence
 * needs it. Bulgarian names each shape with its noun (кейк поп m, близалка f, ескимо n), so a template that also has a word agreeing
 * with one pop is a per-shape record (`Record<PopShape, string>`); English has the same record, so the type stays shared.
 */
export interface BoxCopy {
  /** The box size in words, the slider's value and the box picture's label before the colon: "Box of {size}" */
  sizeName: string;
  /** The tally while the box is empty (spec ruling 7, #53): the cake pop range, "{price} with {shape}" ("€15.00–17.40 with cake
      pops"), {shape} the cake pop's `many` word; the slider above already names the size */
  inShape: string;
  /** The box size slider's label */
  sizeLabel: string;
  /** Before hydration and without scripts: what a box holds, in a sentence */
  sizesLine: string;
  /** Without scripts, under that sentence */
  noScript: string;
  /** Under that sentence when the builder can't be fetched; {phone} the phone number */
  notLoaded: string;
  /** The small marker beside a price that is a stand-in (lib/prices.ts popPrices), and beside a sum that includes one */
  sampleMark: { price: string; total: string };
  /** The price note: with VAT, or "Final prices" when the bakery isn't VAT-registered (prices.vatIncluded); `whileSamples` while
      any price on the menu is a stand-in, so it never calls a sample price final */
  priceNote: { vat: string; noVat: string; whileSamples: { vat: string; noVat: string } };
  /**
   * The pop shapes' words (#54). `label` names a shape on its own (a shape's column in the menu, the shortcuts' shape choice):
   * "Cake pop", „Близалка“. `one` and `many` are the words in a sentence and after a number, for one pop and for several, in lower
   * case: "1 disc", "2 discs"; „1 близалка“, „2 близалки“, „2 кейк попс“. Every count is written in digits, and 1 takes `one`, any
   * other `many`.
   */
  popShapes: Record<PopShape, { label: string; one: string; many: string }>;
  /** About how much one pop of a shape weighs (lib/rules.ts shapeWeights), under its price in the menu, {grams} the owners' round
      number: `shown` for the eyes, short ("about 70 g"), `spoken` for screen readers, the unit in full ("about 70 grams") */
  weight: { shown: string; spoken: string };
  /** A flavour and what of it is in the box, in the box summary and the picture's label: "{flavour}: {shapes}", the shapes one
      shapeCount each, joined by ", " ("Cocoa: 3 cake pops, 1 disc") */
  flavourShapes: string;
  /** What joins two flavours' parts in the picture's label: "; " */
  flavourJoin: string;
  steps: {
    /** The step bar's nav label */
    aria: string;
    /** The step bar's visible labels: filling, "Your box" */
    labels: [string, string];
    /** A step bar button's name: "Step {n}: {label}", then its detail */
    name: string;
    /** The hidden detail after each label: the count, the box price */
    detail: [string, string];
    /** Each step's <h2>; "Your box" names the size */
    headings: [string, string];
  };
  /** A flavour's button (it shows and hides its pop shapes): its name with what of it is in the box, "{flavour}, {n} in the box:
      {shapes}", the shapes one shapeCount each, joined by ", " ("Cocoa, 3 in the box: 2 cake pops, 1 disc") */
  flavourInBox: string;
  /** A number of pops of one pop shape, the word agreeing with the number: "{count} {shape}" ("1 disc", „2 ескимота“); a collapsed
      flavour's line shows them one after another, the " · " between them drawn by the stylesheet (components/box/box.css) */
  shapeCount: string;
  /** The group of a flavour's pop shapes: "{flavour} shapes" */
  shapesGroup: string;
  /** A pop shape's + and − buttons: "Add {a} {flavour} {shape}", the shape in its `one` form, {a} the
      article before the name ("a", "an" before a vowel: "an Oreo disc"; Bulgarian has none) */
  add: string;
  takeOut: string;
  /** The box picture's label: "{name}. {parts}", the parts "Cocoa: 3 cake pops, 1 cakesicle; Oreo: 2 discs; 6 empty" */
  label: { pops: string; empty: string; emptyOne: string };
  /** The visible tally under the box on the fill step */
  tally: {
    soFar: string;
    full: string;
  };
  /** How many pops are to go ("{n} more pops to go", the step bar's hint on "Your box"), and the button of a full box */
  toGo: string;
  toGoOne: string;
  seeYourBox: string;
  shortcuts: {
    fillRest: string;
    mixRest: string;
    /** Mix's accessible name when the visible label is shortened to fit (it starts with the label) */
    mixRestName: string;
    /** The bin's name, and its tooltip (the button shows only its icon): "Empty the box" */
    clear: string;
    /** The disc chooser's visible line, which labels its group, with the pop shape the fill uses: "Fill the last {n} with {shape}" */
    fillLast: string;
    fillLastOne: string;
    /** The legend of the pop shape choice the shortcuts fill and mix with (the cake pop unless changed); the radio's label finishes
        it ("Fill and mix with" … "Cake pop") */
    shape: string;
  };
  undo: string;
  /** What #box-live says, and the undo notes' text */
  live: {
    /** After + or −: "{flavour}: {count} {shape} in the box." (the shape agreeing with the count), "{flavour}: no {shape} in the
        box." (the `many` word) */
    inBox: string;
    noneInBox: string;
    /** After the price in a message when it includes a stand-in price: " (includes sample prices)" */
    sampleSuffix: string;
    /** The state after a sentence: count, size and price so far, or the box price */
    soFar: string;
    full: string;
    nowFull: string;
    nowEmpty: string;
    nowSize: string;
    /** After Fill: "The last {n} are {flavour} {shape}." */
    filled: string;
    /** After Fill or Mix with one slot left, per shape (bg agrees with it): "The last one is {a} {flavour} disc." */
    filledOne: Record<PopShape, string>;
    /** "The last {n} are mixed evenly, all {shape}." */
    mixed: string;
    cleared: string;
    /** After Clear with one pop in, per shape (bg agrees with it) */
    clearedOne: Record<PopShape, string>;
    backAsItWas: string;
    backToSize: string;
    /** What #box-live says when a size down took pops out (the note shows the short words below): "A box of {size} holds {size},
        so your newest {n} came out.", and for one pop, which it names, per shape (bg agrees with it): "…, so your newest pop, {a}
        {flavour} disc, came out." */
    sizeDown: string;
    sizeDownOne: Record<PopShape, string>;
    /** The size-down undo note's own words, short: "{n} pops came out", "1 pop came out" */
    sizeDownNote: { one: string; many: string };
    /** "Start over"'s undo note (spec ruling 11) */
    startedOver: string;
  };
  /** The box-full note: shown short when its button offers the next size up (`offer`), and on a 24 (`last`); what #box-live
      says for it, the offer in words (`said`); and its button */
  boxFull: { offer: string; said: string; last: string; button: string };
  /** The saved box (#29): the restored line and its link */
  restored: string;
  startOver: string;
  /**
   * The line when a saved box held flavours no longer on the menu (#29 item 6). `names` holds a flavour's name as these sentences
   * need it and its grammatical gender for „го“/„я“, where the plain name from `flavours.items` won't do: bg lists every flavour,
   * on the menu or gone, with its article („Ванилията“, „Лимонът“, „Какаото“); en lists only the gone ones. When a flavour leaves
   * the menu (and so `flavours.items`), add or keep its entry here in every language, so the line can still name it (the six before
   * 2026-12-11: raspberry, blueberry, caramel, strawberry, vanilla, lemon).
   */
  offMenu: {
    one: { m: string; f: string; n: string };
    many: string;
    names: Record<string, { name: string; gender: 'm' | 'f' | 'n' }>;
    /** When a saved box's Mini or Large pops came out (the pop sizes before the pop shapes, #55), and no flavour did. It names the
        old sizes in the words the visitor saw. */
    sizes: string;
    /** When pops came out because their flavour isn't made in that shape any more */
    pairs: string;
    /** When the saved box's size isn't sold any more: every pop still fits, or some came out */
    size: { kept: string; out: string };
  };
  finish: {
    send: string;
    whatsapp: string;
    /** The big button when WhatsApp leads */
    sendWhatsapp: string;
    call: string;
    copy: string;
    orderAhead: string;
    /** After Send on Viber, which only opens the app. The page can't know whether the visitor then sent the order there, and it still
        shows this when they come back, so the words hold both before and after. `notCopiedSend` when the text couldn't be copied. */
    copiedSend: string;
    notCopiedSend: string;
    /** Instead of sending or copying, once: the day picked was fine, and no longer is, as the page was left open */
    dayGone: string;
    copied: string;
    copyFailed: string;
    /** Under `copiedSend`, always, as the page can't tell whether the app opened: with the other order channels named, and with none left */
    didntOpen: { others: string; alone: string };
  };
  /** "Your box": the order laid out like a receipt (box-text boxOrder), and the message under it */
  order: {
    title: string;
    /** What the pops cost together, the box's own price and a discount, over the total and in the message; none of them shows while
        the pops are all there is to pay */
    pops: string;
    box: string;
    discount: string;
    total: string;
    /** The disclosure that shows the message itself, word for word */
    message: string;
  };
  /** "Your box": the day the visitor wants their box (lib/handover.ts), optional. `optional` follows its label; `choose` shows in
      the empty date field; `early`, `closed`, `late` and `format` say why a date can't be the day ({date}: the earliest that can, in
      words; {example}: that day as the field takes it, where the browser has no date picker); `leftOut` follows the first three and `leftOutTyped` the last, naming what
      is left out, as the notes before it name another date */
  handover: {
    date: string;
    optional: string;
    choose: string;
    early: string;
    closed: string;
    late: string;
    format: string;
    leftOut: string;
    leftOutTyped: string;
  };
  /** The box summary (#24), line by line. `date` ends with a space, left blank to fill in when no day is picked; `dateIs` with a
      day picked ({date} in words). Collecting or delivery isn't in it: the owners settle that in the chat. */
  summary: {
    greeting: string;
    size: string;
    /** One flavour's line: "{flavour}: {shapes}" (flavourShapes' shapes) */
    line: string;
    /** The box's own price or a discount: "{label}: {price}" */
    charge: string;
    price: string;
    priceNoVat: string;
    /** After the price line while any price in the box is a stand-in */
    sampleNote: string;
    date: string;
    dateIs: string;
  };
  /** Order channels in a sentence: "on Viber", „във Viber“ (the privacy paragraph that names them is `privacy.messages`) */
  channels: {
    on: Record<OrderChannelId, string>;
  };
}
