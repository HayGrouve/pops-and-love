import { flavourIds, type Dictionary } from '@/dictionaries';
import type { BoxWords } from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { BoxBuilder } from '@/components/BoxBuilder';

/**
 * Create your box: the section below How to order, before the call section. The builder is the client island; the live region
 * stays outside it, in the DOM and empty from the first byte, so iOS VoiceOver hears what the builder writes into it.
 */
export function BoxSection({ t, locale }: { t: Dictionary; locale: Locale }) {
  // only the words the builder uses travel to the client: the section's and the flavour names
  const words: BoxWords = {
    box: t.box,
    flavours: {
      items: Object.fromEntries(flavourIds.map((id) => [id, { name: t.flavours.items[id].name }])) as BoxWords['flavours']['items'],
    },
  };
  return (
    <section className="box" id="box" aria-labelledby="box-title">
      <BoxBuilder locale={locale} t={words} />
      <p className="sr-only" id="box-live" aria-live="polite"></p>
    </section>
  );
}
