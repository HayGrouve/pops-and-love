import { getDictionary, type Dictionary, type PrivacyCopy, type PrivacyItem } from '@/dictionaries';
import { channelsPrivacyParagraph } from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { buildPriceMode, type PriceMode } from '@/lib/prices';
import { ORDER_CHANNELS, type OrderChannel } from '@/lib/site';

/**
 * The page's words in this build's price mode. Hidden (production before prices are confirmed): the dictionary as it is, today's
 * page exactly. Sample and live: Create your box shows, so the words around it change too (#24, #28, #29), and each flag-on
 * string in the dictionary takes its flag-off counterpart's place:
 * - the home meta description (`meta.descriptionBox`), which the head, og:description, twitter:description and the JSON-LD's
 *   Bakery and WebPage descriptions all follow;
 * - How to order's three steps (`how.stepsBox`) and the call section's heading and sentence (`close.box`);
 * - the privacy notice (`privacy.box`): its meta description, the saved box in "Cookies and storage" with "Four things", and the
 *   messages-and-calls paragraph in "Orders and messages".
 * Server code only (buildPriceMode reads VERCEL_ENV).
 */
export function pageDictionary(locale: Locale, mode: PriceMode = buildPriceMode()): Dictionary {
  const t = getDictionary(locale);
  if (mode === 'hidden') return t;
  return {
    ...t,
    meta: { ...t.meta, description: t.meta.descriptionBox },
    how: { ...t.how, steps: t.how.stepsBox },
    close: { ...t.close, title: t.close.box.title, body: t.close.box.body },
    privacy: privacyWithBox(t, locale),
  };
}

/** Where "Order a box" (the nav's and the hero's) leads: How to order today, the Create your box section once it shows */
export function orderBoxHash(mode: PriceMode = buildPriceMode()): '#how' | '#box' {
  return mode === 'hidden' ? '#how' : '#box';
}

/**
 * The privacy notice with Create your box. "Cookies and storage" is its counting sentence, the list of items and the closing
 * sentence: the two sentences count four, and the saved box (`pops-box`) goes in after `pops-talked`, the other localStorage entry.
 * "Orders and messages" gains the messages-and-calls paragraph after the email one (its first).
 */
export function privacyWithBox(t: Dictionary, locale: Locale, channels: readonly OrderChannel[] = ORDER_CHANNELS): PrivacyCopy {
  const p = t.privacy;
  const { storage } = p.box;
  return {
    ...p,
    meta: { ...p.meta, description: p.box.description },
    sections: p.sections.map((section) => {
      if (section.id === 'storage') {
        const last = section.body.length - 1;
        return {
          ...section,
          body: section.body.map((block, i) => {
            if (typeof block !== 'string') return withItemAfter(block, 'pops-talked', storage.item);
            return i === 0 ? storage.intro : i === last ? storage.outro : block;
          }),
        };
      }
      if (section.id === 'orders') {
        const [email, ...rest] = section.body;
        return { ...section, body: [email, channelsPrivacyParagraph(t, locale, channels), ...rest] };
      }
      return section;
    }),
  };
}

function withItemAfter(items: PrivacyItem[], name: string, item: PrivacyItem): PrivacyItem[] {
  const at = items.findIndex((other) => other.name === name);
  if (at < 0) throw new Error(`privacy: no ${name} item to put ${item.name} after`);
  return [...items.slice(0, at + 1), item, ...items.slice(at + 1)];
}
