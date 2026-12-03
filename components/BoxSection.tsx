import { flavourIds, type Dictionary } from '@/dictionaries';
import type { BoxWords } from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { buildPriceMode } from '@/lib/prices';
import { BoxFallback } from './box/BoxFallback';
import { BoxLoader } from './BoxLoader';

/**
 * Create your box (build spec #33): the section below How to order, before the call section. It exists only in the sample and live price modes; in hidden
 * mode (production before the prices are confirmed) nothing of it renders, and PageEffects deletes any leftover saved box.
 * The builder is the client island, fetched after the first screen (BoxLoader.tsx); the live region stays outside it, in the DOM and empty from the first byte (#27 item 10), so
 * iOS VoiceOver hears what the builder writes into it.
 */
export function BoxSection({ t, locale }: { t: Dictionary; locale: Locale }) {
  const mode = buildPriceMode();
  if (mode === 'hidden') return null;
  // only the words the builder uses travel to the client: the section's and the flavour names
  const words: BoxWords = {
    box: t.box,
    flavours: {
      items: Object.fromEntries(flavourIds.map((id) => [id, { name: t.flavours.items[id].name }])) as BoxWords['flavours']['items'],
    },
  };
  return (
    <section className="box" id="box" aria-labelledby="box-title">
      <BoxLoader locale={locale} mode={mode} t={words}>
        <BoxFallback t={words} mode={mode} />
      </BoxLoader>
      <p className="sr-only" id="box-live" aria-live="polite"></p>
    </section>
  );
}
