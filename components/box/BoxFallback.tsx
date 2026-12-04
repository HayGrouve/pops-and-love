import { flavourIds } from '@/dictionaries';
import { priceNoteText, sampleMark, sizeName, stepBarDetail, stepHeading, type BoxWords } from '@/lib/box-text';
import { LARGEST_BOX, startBox } from '@/lib/box';
import type { Locale } from '@/lib/i18n';
import { popPrice, shapesSold } from '@/lib/prices';
import { CONTACT } from '@/lib/site';
import './section.css';

/**
 * The section as the server sends it: what shows without scripts, and until the builder takes its place (components/BoxLoader.tsx).
 * With scripts on it is as tall as the builder, so that landing on #box, or being further down, the swap moves nothing. Three of the
 * builder's lines wrap at widths of their own in each language and browser: unseen copies of them (.box__room) wrap with them. Their
 * words are attributes, so they are not read out, found or indexed twice.
 */
export function BoxFallback({ t, locale }: { t: BoxWords; locale: Locale }) {
  const [before, after] = t.box.notLoaded.split('{phone}');
  // the flavour that opens first shows "sample price" under a price that is one
  const sample = shapesSold(flavourIds[0]).some((shape) => popPrice(flavourIds[0], shape).placeholder);
  return (
    <div className="box__in">
      <div className="box__head">
        <div className="box__room box__roomsteps" aria-hidden="true">
          {t.box.steps.labels.map((label, i) => (
            <div key={i}>
              <div>
                <b data-text={i + 1} />
                <span data-text={label} />
              </div>
              <small data-text={i === 0 ? (stepBarDetail('fill', startBox, locale) ?? '') : ''} />
            </div>
          ))}
        </div>
        <h2 id="box-title" tabIndex={-1}>
          {stepHeading('fill', startBox, t)}
        </h2>
      </div>
      <div className="box__waiting">
        <div>
          <p className="box__sizesline">{t.box.sizesLine}</p>
          <p className="box__pricenote">{priceNoteText(t)}</p>
          <noscript>
            <p className="box__noscript">{t.box.noScript}</p>
          </noscript>
          <p className="box__noscript box__notloaded">
            {before}
            <a className="box__tel" href={`tel:${CONTACT.telephone}`}>
              {CONTACT.telephoneLocal}
            </a>
            {after}
          </p>
        </div>
        <div className="box__room box__roomfill" aria-hidden="true">
          <div className="box__roomsize">
            <span data-text={t.box.sizeLabel} />
            <b data-text={sizeName(startBox.size, t)} data-widest={sizeName(LARGEST_BOX, t)} />
          </div>
          {sample && <small className="box__roommark" data-text={sampleMark('price', t)} />}
          <p data-text={priceNoteText(t)} />
        </div>
      </div>
    </div>
  );
}
