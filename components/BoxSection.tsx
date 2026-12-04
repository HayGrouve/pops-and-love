import { flavourIds, type Dictionary } from '@/dictionaries';
import { factPageWords } from '@/dictionaries/fact-pages';
import { notLoadedText, type BoxWords } from '@/lib/box-text';
import { factsInUse } from '@/lib/facts-use';
import { handoverRules } from '@/lib/handover';
import type { Locale } from '@/lib/i18n';
import { BoxFallback } from './box/BoxFallback';
import { BoxLoader } from './BoxLoader';
import { infoLinks } from './FactLinks';

/**
 * Create your box: the section below How to order, before the call section. The builder is the client island, fetched after the
 * first screen (BoxLoader.tsx); the live region stays outside it, in the DOM and empty from the first byte, so iOS VoiceOver hears
 * what the builder writes into it.
 */
export function BoxSection({ t, locale }: { t: Dictionary; locale: Locale }) {
  // only the words the builder uses travel to the client: the section's and the flavour names
  const info = infoLinks(locale);
  const words: BoxWords = {
    box: t.box,
    flavours: {
      items: Object.fromEntries(flavourIds.map((id) => [id, { name: t.flavours.items[id].name }])) as BoxWords['flavours']['items'],
    },
    // only when there is something to link, so the page stays byte for byte the same until then
    ...(info.length > 0 && { info: { lead: factPageWords[locale].beforeSend.lead, links: info } }),
  };
  return (
    <section className="box" id="box" aria-labelledby="box-title">
      {/* the owners' facts stay here: only what they allow for the day and the way travels */}
      <BoxLoader locale={locale} t={words} handoverRules={handoverRules(factsInUse())} notLoaded={notLoadedText(words)}>
        <BoxFallback t={words} locale={locale} />
      </BoxLoader>
      <p className="sr-only" id="box-live" aria-live="polite"></p>
    </section>
  );
}
