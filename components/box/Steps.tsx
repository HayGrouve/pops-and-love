/* eslint-disable @next/next/no-img-element -- small decorative pop discs from lib/box-art.ts; see components/BoxPicture.tsx */
import type { CSSProperties, RefObject } from 'react';
import { flavourIds, type FlavourId } from '@/dictionaries';
import { activeControls, boxSizes, flavourCounts, isFull, popsCents, type Box, type BoxSize } from '@/lib/box';
import { popSrc } from '@/lib/box-art';
import { addLabel, boxFullNote, boxLabel, boxSummary, flavourRowPrice, takeOutLabel, toGoLabel, type BoxWords } from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { formatPrice } from '@/lib/prices';
import { CONTACT, ORDER_CHANNELS, telUrl, whatsappUrl } from '@/lib/site';
import { BoxPicture, boxVars } from '../BoxPicture';
import { FullNote, Shortcuts, SizeCardBody, Strip, Tally, UndoNote } from './parts';
import type { Rise } from './hooks';
import type { Drops, Entry } from './motion';
import type { State } from './state';

/* The section reveal's class suffix (Rise, hooks.ts useRise): '' for none. The blocks #30 names carry data-rise, like the page's own
    (the heading, the cards; reopened on step 2 or 3, the box and what's beside it); the step bar and the price line go with their
    neighbours. */
/** The reveal's place in the stagger (--i × --stagger), counted from 0 as in How to order */
const order = (i: number) => ({ '--i': i }) as CSSProperties;

/* The builder's three steps (components/BoxBuilder.tsx), as markup. The actions come in as callbacks. */

const hasChannel = (id: 'viber' | 'whatsapp') => ORDER_CHANNELS.some((channel) => channel.id === id);

function PriceNote({ text, mode, rise = '', i }: { text: string | null; mode: 'sample' | 'live'; rise?: Rise; i?: number }) {
  return text ? (
    <p className={`box__pricenote box__pricenote--${mode}${rise}`} style={i === undefined ? undefined : order(i)}>
      {text}
    </p>
  ) : null;
}

/** Without scripts (and until hydration): the sizes as plain text, the price line and "Turn on JavaScript…" (#27 item 19) */
export function NoScriptSizes({ t, locale, priceNote, mode }: { t: BoxWords; locale: Locale; priceNote: string | null; mode: 'sample' | 'live' }) {
  return (
    <>
      <ul className="box__sizes" role="list">
        {boxSizes.map((size) => (
          <li key={size} className="box__size">
            <div className="box__card">
              <SizeCardBody size={size} t={t} locale={locale} />
            </div>
          </li>
        ))}
      </ul>
      <PriceNote text={priceNote} mode={mode} />
      <noscript>
        <p className="box__noscript">{t.box.noScript}</p>
      </noscript>
    </>
  );
}

interface StepSizeProps {
  box: Box | null;
  t: BoxWords;
  locale: Locale;
  priceNote: string | null;
  mode: 'sample' | 'live';
  rise: Rise;
  onChoose: (size: BoxSize) => void;
}

/** 1. Size: plain buttons in a "Box size" group; the current size, coming back, has aria-current and its tag (#27 item 1) */
export function StepSize({ box, t, locale, priceNote, mode, rise, onChoose }: StepSizeProps) {
  return (
    <div className="box__step" data-step-view="1">
      <div className="box__sizes" role="group" aria-label={t.box.sizeGroup}>
        {boxSizes.map((size, i) => {
          const current = box?.size === size;
          return (
            <div key={size} className={`box__size${rise}`} style={order(i)} data-rise="">
              <button type="button" className="box__card" aria-current={current ? 'true' : undefined} onClick={() => onChoose(size)}>
                <SizeCardBody size={size} t={t} locale={locale} current={current} />
              </button>
            </div>
          );
        })}
      </div>
      <PriceNote text={priceNote} mode={mode} rise={rise} i={boxSizes.length - 1} />
    </div>
  );
}

export interface StepFillProps {
  s: State;
  box: Box;
  t: BoxWords;
  locale: Locale;
  priceNote: string | null;
  mode: 'sample' | 'live';
  strip: { shown: boolean; noteAway: boolean };
  rise: Rise;
  /** The pops dropping in, and their delays (motion.ts) */
  drops: Drops;
  stageRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  stripRef: RefObject<HTMLDivElement | null>;
  fillRef: RefObject<HTMLButtonElement | null>;
  clearRef: RefObject<HTMLButtonElement | null>;
  /** Called with each flavour's + as it mounts, for "Make it a box of 24" to put focus back on it */
  plusRef: (flavour: FlavourId, button: HTMLButtonElement | null) => void;
  on: {
    add: (flavour: FlavourId) => void;
    takeOut: (flavour: FlavourId) => void;
    tapSlot: (slot: number) => void;
    sizeUp: (flavour: FlavourId) => void;
    toggleChooser: () => void;
    closeChooser: () => void;
    fill: (flavour: FlavourId) => void;
    mix: () => void;
    clear: () => void;
    undo: () => void;
    seeYourBox: () => void;
    stripTap: () => void;
  };
}

/** 2. Fill (#25 flow C): the box beside the flavour rows (stacked on phones, with the strip and the pinned button) */
export function StepFill(props: StepFillProps) {
  const { s, box, t, locale, priceNote, mode, strip, rise, drops, on } = props;
  const { stageRef, panelRef, stripRef, fillRef, clearRef, plusRef } = props;
  const full = isFull(box);
  const counts = flavourCounts(box);
  const active = activeControls(box);
  const fullNote = s.note?.kind === 'full' ? s.note : null;
  return (
    <div className="box__step box__fill" data-step-view="2">
      <div className={`box__stage${rise}`} ref={stageRef} style={{ ...boxVars(box.size), ...order(0) }} data-rise="">
        <BoxPicture
          size={box.size}
          slots={box.slots}
          label={boxLabel(box, t)}
          onSlot={on.tapSlot}
          drops={drops}
          className="box__pic"
        />
        <Tally box={box} t={t} locale={locale} flash={s.flash} full={full} />
        <PriceNote text={priceNote} mode={mode} />
      </div>
      <div className={`box__panel${rise}`} ref={panelRef} style={order(1)} data-rise="">
        <ul className="box__flavours" role="list">
          {flavourIds.map((flavour) => (
            <li key={flavour} className="box__flavour">
              {/* the row adds on a pointer tap; its only controls are − and + (#27 item 2) */}
              <div
                className="box__row"
                onClick={(e) => {
                  if (e.detail !== 0 && !(e.target as Element).closest('button')) on.add(flavour);
                }}
              >
                <img className="box__disc" src={popSrc[flavour][0]} width={284} height={284} alt="" decoding="async" />
                <p className="box__name">
                  <span>{t.flavours.items[flavour].name}</span>
                  <small>{flavourRowPrice(flavour, t, locale)}</small>
                </p>
                <p className="box__count">
                  <button
                    type="button"
                    aria-label={takeOutLabel(flavour, t)}
                    aria-disabled={active.takeOut[flavour] ? undefined : 'true'}
                    onClick={() => on.takeOut(flavour)}
                  >
                    <span aria-hidden="true">−</span>
                  </button>
                  <span className="box__n">{counts[flavour]}</span>
                  <button
                    type="button"
                    aria-label={addLabel(flavour, t)}
                    aria-disabled={active.add ? undefined : 'true'}
                    ref={(el) => plusRef(flavour, el)}
                    onClick={() => on.add(flavour)}
                  >
                    <span aria-hidden="true">+</span>
                  </button>
                </p>
              </div>
              {fullNote?.flavour === flavour && <FullNote box={box} flavour={flavour} t={t} onSizeUp={() => on.sizeUp(flavour)} />}
            </li>
          ))}
        </ul>
        <Shortcuts
          box={box}
          t={t}
          open={s.chooser}
          onToggle={on.toggleChooser}
          onClose={on.closeChooser}
          onFill={on.fill}
          onMix={on.mix}
          onClear={on.clear}
          fillRef={fillRef}
          clearRef={clearRef}
        />
        {s.note?.kind === 'clear' && <UndoNote note={s.note} t={t} onUndo={on.undo} />}
        <div className="box__next">
          <button type="button" className="btn box__go" aria-disabled={full ? undefined : 'true'} onClick={on.seeYourBox}>
            {toGoLabel(box, t)}
          </button>
        </div>
      </div>
      <Strip
        box={box}
        t={t}
        locale={locale}
        shown={strip.shown}
        drops={drops}
        flash={s.flash}
        full={full}
        note={fullNote && strip.noteAway ? boxFullNote(box, fullNote.flavour, t) : null}
        stripRef={stripRef}
        onTap={on.stripTap}
      />
    </div>
  );
}

interface StepDoneProps {
  s: State;
  box: Box;
  t: BoxWords;
  locale: Locale;
  priceNote: string | null;
  mode: 'sample' | 'live';
  summaryRef: RefObject<HTMLParagraphElement | null>;
  rise: Rise;
  /** How this view came in: through the step morph or an instant swap, the box then presents itself (#30 item 7); null: as it is */
  present: Entry;
  on: { send: () => void; copy: () => void; changeFlavours: () => void; changeSize: () => void };
}

/** 3. Your box (#25, #24, #27): the box and its price as large as on step 2, then the box summary and the ways to send it */
export function StepDone({ s, box, t, locale, priceNote, mode, summaryRef, rise, present, on }: StepDoneProps) {
  const summary = boxSummary(box, t, locale) ?? '';
  return (
    <div className="box__step box__done" data-step-view="3" data-present={present ?? undefined}>
      <div className={`box__stage${rise}`} style={{ ...boxVars(box.size), ...order(0) }} data-rise="">
        <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} className="box__pic" />
        <p className="box__bigprice">{formatPrice(popsCents(box), locale)}</p>
        <PriceNote text={priceNote} mode={mode} />
      </div>
      <div className={`box__send${rise}`} style={order(1)} data-rise="">
        <p className="box__summary" tabIndex={-1} ref={summaryRef}>
          {summary}
        </p>
        <div className="box__lead">
          {hasChannel('viber') && (
            <button type="button" className="btn" onClick={on.send}>
              {t.box.finish.send}
            </button>
          )}
          <p className="box__ahead">{t.box.finish.orderAhead}</p>
        </div>
        <p className="box__alt">
          {hasChannel('whatsapp') && (
            <a className="box__ghost" href={whatsappUrl(summary)} target="_blank" rel="noopener noreferrer">
              {t.box.finish.whatsapp}
            </a>
          )}
          <a className="box__ghost" href={telUrl()}>
            <span>
              {t.box.finish.call} <span className="box__tel">{CONTACT.telephoneLocal}</span>
            </span>
          </a>
          <button type="button" className="box__textbtn" onClick={on.copy}>
            {t.box.finish.copy}
          </button>
        </p>
        {s.said && <p className="box__said">{s.said}</p>}
        <p className="box__change">
          <button type="button" className="box__textbtn" onClick={on.changeFlavours}>
            {t.box.finish.changeFlavours}
          </button>
          <button type="button" className="box__textbtn" onClick={on.changeSize}>
            {t.box.finish.changeSize}
          </button>
        </p>
      </div>
    </div>
  );
}
