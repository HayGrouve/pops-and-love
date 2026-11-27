import type { Locale } from '@/lib/i18n';
import { bg } from './bg';
import { en } from './en';
import type { Dictionary } from './types';

export type { Dictionary, FlavourCopy, FlavourId, GuideTarget, PrivacyCopy, PrivacyItem } from './types';
export { flavourIds } from './types';

const dictionaries: Record<Locale, Dictionary> = { bg, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale];
}
