/**
 * The page's words, one dictionary per language (en.ts, bg.ts). Plain strings only: no HTML. Typography that the design relies
 * on is written as Unicode escapes, so it stays visible in the source:
 *   \u00a0  no-break space (keeps "6 flavours", "в 6 вкуса" and the like on one line)
 *   \u2060  word joiner (no break after the hyphen in "по-горе")
 * Headings that break onto set lines are arrays of lines; the last line of a heading is the italic phrase that lands it.
 */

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
    /** The nav button; `ctaShort`, when given, replaces it up to 700px wide (see .cta-short in the CSS) */
    cta: string;
    ctaShort?: string;
  };
  /** The switcher's accessible name when it points to this language: "English (EN)", "Български (BG)" */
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
    body: string;
    note: string;
    alt: string;
  };
  how: {
    title: string;
    steps: [Step, Step, Step];
    alt: string;
  };
  close: {
    /** Set lines; the last is italic */
    title: string[];
    body: string;
    cta: string;
    /** The order button's mailto link, with a subject and a body to fill in */
    mailto: string;
  };
  footer: {
    navAria: string;
  };
}
