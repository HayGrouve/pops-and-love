/**
 * The page's words, one dictionary per language (en.ts, bg.ts). Plain strings only: no HTML. Typography that the design relies
 * on is written as Unicode escapes, so it stays visible in the source:
 *   \u00a0  no-break space (keeps "6 flavours", "в 6 вкуса" and the like on one line)
 *   \u2060  word joiner (no break after the hyphen in "по-горе")
 * Headings that break onto set lines are arrays of lines; the last line of a heading is the italic phrase that lands it.
 */

import type { PopSize } from '@/lib/pop-size';
import type { OrderChannelId } from '@/lib/site';

export const flavourIds = ['raspberry', 'blueberry', 'caramel', 'strawberry', 'vanilla', 'lemon'] as const;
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
  /** The speech bubble: its greeting, its sentence and the ingredients */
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
    /** `description` once Create your box shows (sample and live price modes, lib/page-copy.ts): only the last sentence differs (#28) */
    descriptionBox: string;
  };
  skip: string;
  nav: {
    aria: string;
    flavours: string;
    how: string;
    /** The nav's order link */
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
    cta: string;
    link: string;
    alt: string;
  };
  flavours: {
    title: string;
    intro: string;
    /** "Made with": the ingredients label in each bubble */
    madeWith: string;
    /** The bubble's close button */
    close: string;
    items: Record<FlavourId, FlavourCopy>;
  };
  craft: {
    /** Set lines; the last is italic */
    title: string[];
    /** The three steps the heading names, each pointing at its part of the pop, in the order the work is done: the centre,
        the shell, the drizzle (components/Home.tsx Craft) */
    parts: [CraftPart, CraftPart, CraftPart];
    note: string;
    /** The pop cut open (the whole pop over it is decoration) */
    alt: string;
  };
  how: {
    title: string;
    steps: [Step, Step, Step];
    /** `steps` once Create your box shows (#24): fill the box, send it, collect or have it delivered */
    stepsBox: [Step, Step, Step];
    alt: string;
  };
  close: {
    /** Set lines; the last is italic */
    title: string[];
    body: string;
    /** `title` and `body` once Create your box shows (#24): the call section becomes the place for anything the builder doesn't cover */
    box: { title: string[]; body: string };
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
 * {email} (the order address), {phone} (the phone number) and {cpdp} (the data protection authority's website).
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
  /**
   * Each section: a heading, then paragraphs and lists of cookie/storage entries in order. `id` names the two sections that change
   * once Create your box shows (lib/page-copy.ts).
   */
  sections: { id?: 'storage' | 'orders'; title: string; body: (string | PrivacyItem[])[] }[];
  /**
   * What changes once Create your box shows (sample and live price modes, lib/page-copy.ts; #24, #28, #29):
   * the meta description's last words; in "Cookies and storage", the sentences that count the items ("Four things", "all four")
   * and the saved box's item after pops-talked; in "Orders and messages", after the email paragraph, the messages-and-calls
   * paragraph, which names the order channels (lib/box-text.ts channelsPrivacyParagraph fills {channels} and {carriers}).
   */
  box: {
    description: string;
    storage: { intro: string; item: PrivacyItem; outro: string };
    messages: { many: string; one: string };
  };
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
 * name from `flavours.items`. Each placeholder appears in the string where the sentence needs it.
 */
export interface BoxCopy {
  /** The box size in words, the slider's value and the box picture's label before the colon: "Box of {size}" */
  sizeName: string;
  /** The from-price: "from {price}" (the exact price alone when every pop costs the same) */
  from: string;
  /** The box size slider's label */
  sizeLabel: string;
  /** Before hydration and without scripts: what a box holds, in a sentence */
  sizesLine: string;
  /** Without scripts, under that sentence */
  noScript: string;
  /** In sample price mode, in place of the price note (rose) */
  sample: string;
  /** The small marker beside a price that is a stand-in (lib/prices.ts popPrices), and beside a sum that includes one */
  sampleMark: { price: string; total: string };
  /** The price note in live price mode: with VAT, or "Final prices" when the bakery isn't VAT-registered (prices.vatIncluded) */
  priceNote: { vat: string; noVat: string };
  /** The pop sizes' names, as labels: "Mini", "Classic", "Large" */
  popSizes: Record<PopSize, string>;
  /** A pop in a list, a message or the box summary: "{flavour}, {size}" ("Raspberry, Classic") */
  popName: string;
  /** Lists of pops: what joins two of them (a pop's own name has a comma, so "; ") */
  popJoin: string;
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
  /** A flavour's button (it shows and hides its pop sizes): its name with what of it is in the box, "{flavour}, {n} in the box" */
  flavourInBox: string;
  /** A collapsed flavour's line: one "{count} {size}" per pop size in the box, joined by " · " */
  sizeCount: string;
  /** The group of a flavour's pop sizes: "{flavour} sizes" */
  sizesGroup: string;
  /** A pop size's + and − buttons: "Add a {size} {flavour}" */
  add: string;
  takeOut: string;
  /** The box picture's label: "{name}: {parts}", the parts "3 Raspberry, Classic; 2 Lemon, Mini; 7 empty" */
  label: { pops: string; empty: string; emptyOne: string };
  /** The visible tally under the box on the fill step */
  tally: {
    /** While the box is empty (spec ruling 7): the box size and its from-price */
    empty: string;
    soFar: string;
    full: string;
  };
  /** The bottom button: not full ("{n} more pops to go"), and full */
  toGo: string;
  toGoOne: string;
  seeYourBox: string;
  shortcuts: {
    fillRest: string;
    mixRest: string;
    clear: string;
    /** The disc chooser's visible line, which labels its group, with the pop size the fill uses: "Fill the last {n} with {size}" */
    fillLast: string;
    fillLastOne: string;
  };
  undo: string;
  /** What #box-live says, and the undo notes' text */
  live: {
    inBox: string;
    noneInBox: string;
    /** The state after a sentence: count, size and price so far, or the box price */
    soFar: string;
    full: string;
    nowFull: string;
    nowEmpty: string;
    nowSize: string;
    filled: string;
    filledOne: string;
    /** "The last {n} are mixed evenly, all {size}." */
    mixed: string;
    cleared: string;
    clearedOne: string;
    backAsItWas: string;
    backToSize: string;
    sizeDown: string;
    sizeDownOne: string;
    /** One pop in the size-down list: "{count} {flavour}", the flavour a popName */
    sizeDownPops: string;
    /** "Start over"'s undo note (spec ruling 11) */
    startedOver: string;
  };
  /** The box-full note: with the next size up (two more) offered, on a 24, and its button */
  boxFull: { offer: string; last: string; button: string };
  /** The saved box (#29): the restored line and its link */
  restored: string;
  startOver: string;
  /**
   * The line when a saved box held flavours no longer on the menu (#29 item 6). `names` holds a flavour's name as these sentences
   * need it and its grammatical gender for „го“/„я“, where the plain name from `flavours.items` won't do: bg lists all six with their
   * article („Лимонът“); en lists none. When a flavour leaves the menu (and so `flavours.items`), add or keep its entry here in every
   * language, so the line can still name it.
   */
  offMenu: { one: { m: string; f: string }; many: string; names: Record<string, { name: string; gender: 'm' | 'f' }> };
  finish: {
    send: string;
    whatsapp: string;
    call: string;
    copy: string;
    orderAhead: string;
    copiedSend: string;
    copied: string;
    copyFailed: string;
    /** 2 s after Send on Viber, still on the page: with the other order channels named, and with none left */
    didntOpen: { others: string; alone: string };
  };
  /** The box summary (#24), line by line; `date` and `delivery` end with a space, left blank to fill in */
  summary: {
    greeting: string;
    size: string;
    line: string;
    price: string;
    priceNoVat: string;
    date: string;
    delivery: string;
  };
  /** Order channels in a sentence: "on Viber", „във Viber“ (the privacy paragraph that names them is `privacy.box.messages`) */
  channels: {
    on: Record<OrderChannelId, string>;
  };
}
