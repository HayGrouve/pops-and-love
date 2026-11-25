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
    alt: string;
  };
  close: {
    /** Set lines; the last is italic */
    title: string[];
    body: string;
    /** The order button's spoken label before the phone number, e.g. "Call" (the button shows only the icon and the number) */
    cta: string;
  };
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
  /** Each section: a heading, then paragraphs and lists of cookie/storage entries in order */
  sections: { title: string; body: (string | PrivacyItem[])[] }[];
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
