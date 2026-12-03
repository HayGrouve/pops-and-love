import { priceNoteText, stepHeading, type BoxWords } from '@/lib/box-text';
import { startBox } from '@/lib/box';
import './section.css';

/** The section as the server sends it: what shows without scripts, and until the builder takes its place (components/BoxLoader.tsx) */
export function BoxFallback({ t, mode }: { t: BoxWords; mode: 'sample' | 'live' }) {
  const priceNote = priceNoteText(mode, t);
  return (
    <div className="box__in">
      <div className="box__head">
        <h2 id="box-title" tabIndex={-1}>
          {stepHeading('fill', startBox, t)}
        </h2>
      </div>
      {/* with scripts on, as tall as the builder about to replace it, so a landing on #box doesn't move */}
      <div className="box__waiting">
        <p className="box__sizesline">{t.box.sizesLine}</p>
        {priceNote && <p className={`box__pricenote box__pricenote--${mode}`}>{priceNote}</p>}
        <noscript>
          <p className="box__noscript">{t.box.noScript}</p>
        </noscript>
      </div>
    </div>
  );
}
