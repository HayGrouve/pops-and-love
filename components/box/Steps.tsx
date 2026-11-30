/* eslint-disable @next/next/no-img-element -- small decorative pop discs from lib/box-art.ts; see components/BoxPicture.tsx */
import { Fragment, useLayoutEffect, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { flavourIds, type FlavourId } from '@/dictionaries';
import {
  activeControls,
  boxSizes,
  hasSamplePrice,
  isFull,
  popCounts,
  popsCents,
  type ActiveControls,
  type BoxSize,
  type PopCounts,
} from '@/lib/box';
import { boxArt, popSrc } from '@/lib/box-art';
import {
  addLabel,
  boxFullNote,
  boxLabel,
  boxSummary,
  flavourButtonName,
  popPriceText,
  popSizeName,
  sizeCountLine,
  sizesGroupLabel,
  takeOutLabel,
  toGoLabel,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { popSizes, type PopSize } from '@/lib/pop-size';
import { formatPrice } from '@/lib/prices';
import { CONTACT, ORDER_CHANNELS, telUrl, whatsappUrl } from '@/lib/site';
import { BoxPicture, boxVars } from '../BoxPicture';
import { Icon } from '../Icon';
import { FullNote, SampleMark, Shortcuts, SizeSlider, Strip, Tally } from './parts';
import { takeFocusToRestore, useStacked, type Rise } from './hooks';
import type { Drops, Entry } from './motion';
import type { State } from './state';
import { ShapeIcon, ShapeThumb, ShapeToScale, useShapeVariant } from './proto-shapes';

/* The section reveal's class suffix (Rise, hooks.ts useRise): '' for none. The blocks #30 names carry data-rise, like the page's own
    (the heading; the box and what's beside it); the step bar and the price line go with their neighbours. */
/** The reveal's place in the stagger (--i × --stagger), counted from 0 as in How to order */
const order = (i: number) => ({ '--i': i }) as CSSProperties;

/* The builder's two steps (components/BoxBuilder.tsx), as markup. The actions come in as callbacks. */

const hasChannel = (id: 'viber' | 'whatsapp') => ORDER_CHANNELS.some((channel) => channel.id === id);

function PriceNote({ text, mode, rise = '', i }: { text: string | null; mode: 'sample' | 'live'; rise?: Rise; i?: number }) {
  return text ? (
    <p className={`box__pricenote box__pricenote--${mode}${rise}`} style={i === undefined ? undefined : order(i)}>
      {text}
    </p>
  ) : null;
}

/** Without scripts (and until hydration): what a box holds in a sentence, the price line and "Turn on JavaScript…" (#27 item 19) */
export function NoScriptBox({ t, priceNote, mode }: { t: BoxWords; priceNote: string | null; mode: 'sample' | 'live' }) {
  return (
    /* with scripts on, as tall as the builder about to replace it (box.css .box__waiting), so a landing on #box doesn't move */
    <div className="box__waiting">
      <p className="box__sizesline">{t.box.sizesLine}</p>
      <PriceNote text={priceNote} mode={mode} />
      <noscript>
        <p className="box__noscript">{t.box.noScript}</p>
      </noscript>
    </div>
  );
}

export interface StepFillProps {
  s: State;
  t: BoxWords;
  locale: Locale;
  priceNote: string | null;
  mode: 'sample' | 'live';
  strip: { shown: boolean; noteAway: boolean };
  /** The note about the whole box (the restored line, a size change's or "Start over"'s undo note), under the box's price: where it
      comes, nothing moves (the box and the slider above it, the flavours beside it on wide screens) */
  note: ReactNode;
  rise: Rise;
  /** The pops dropping in, and their delays (motion.ts) */
  drops: Drops;
  stageRef: RefObject<HTMLDivElement | null>;
  panelRef: RefObject<HTMLDivElement | null>;
  stripRef: RefObject<HTMLDivElement | null>;
  fillRef: RefObject<HTMLButtonElement | null>;
  clearRef: RefObject<HTMLButtonElement | null>;
  sizeRef: RefObject<HTMLDivElement | null>;
  /** Called with each pop size's + as it mounts, for "Make it a box of 14" to put focus back on it */
  plusRef: (flavour: FlavourId, size: PopSize, button: HTMLButtonElement | null) => void;
  on: {
    size: (size: BoxSize) => void;
    /** The slider is about to be used (focus, pointer down): fetch every size's pictures */
    warm: () => void;
    toggleFlavour: (flavour: FlavourId) => void;
    shortcutSize: (size: PopSize) => void;
    add: (flavour: FlavourId, size: PopSize) => void;
    takeOut: (flavour: FlavourId, size: PopSize) => void;
    tapSlot: (slot: number) => void;
    sizeUp: () => void;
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

/**
 * The height the fill step keeps for its box: the tallest any box size can be drawn in this column (each size's own width cap, its
 * columns × --slot, and the column's width, over its ratio; and --hmax), so as the slider runs the box changes inside a frame
 * that holds still and the price line under it never moves. In container units of the stage (box.css).
 */
const FRAME = `min(var(--hmax), max(${boxSizes
  .map((size) => {
    const [x0, y0, x1, y1] = boxArt[size].box;
    const ratio = Number(((x1 - x0) / (y1 - y0)).toFixed(5));
    return `min(100cqw / ${ratio}, ${boxArt[size].cols} * var(--slot) / ${ratio})`;
  })
  .join(', ')}))`;

/**
 * 1. Fill: the box size slider, the box (with its tally) and the flavours. Wide screens: the box on the left, staying put while the
 * page scrolls, the slider then the flavours on the right. Stacked (phones): the slider, the box, the flavours, so a box that changes
 * shape as the slider moves never moves the slider under the finger; the strip and the pinned button as before. In the reading order
 * the slider comes first either way.
 */
export function StepFill(props: StepFillProps) {
  const { s, t, locale, priceNote, mode, strip, note, rise, drops, on } = props;
  const { stageRef, panelRef, stripRef, fillRef, clearRef, sizeRef, plusRef } = props;
  const box = s.box;
  const full = isFull(box);
  const fullNote = s.note?.kind === 'full' ? s.note : null;
  // worked out once per render, for every flavour and the tools
  const counts = popCounts(box);
  const active = activeControls(box);
  /* The reading and Tab order follow what the eye reads: stacked, the slider, then the box (with its price and any note), then the
     flavours; side by side, the left column (the box, its price, its note) before the right (the slider, the flavours). The grid
     places them the same either way (box.css). */
  const stacked = useStacked();
  // the slider moves in the page when the layout switches (a rotation, a zoom): if it had focus, it gets it back, where it is now
  useLayoutEffect(() => {
    const id = takeFocusToRestore();
    if (id) document.getElementById(id)?.focus({ preventScroll: true });
  }, [stacked]);
  const sizing = (
    <div className={`box__sizing${rise}`} ref={sizeRef} style={order(0)} data-rise="">
      <SizeSlider box={box} t={t} onSize={on.size} onWarm={on.warm} />
    </div>
  );
  return (
    <div className="box__step box__fill" data-step-view="fill">
      {stacked && sizing}
      <div
        className={`box__stage${rise}`}
        ref={stageRef}
        style={{ ...boxVars(box.size), '--frame': FRAME, ...order(0) } as CSSProperties}
        data-rise=""
      >
        <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} onSlot={on.tapSlot} drops={drops} className="box__pic" />
        <Tally box={box} t={t} locale={locale} flash={s.flash} full={full} />
        <PriceNote text={priceNote} mode={mode} />
        {note}
      </div>
      {!stacked && sizing}
      <div className={`box__panel${rise}`} ref={panelRef} style={order(1)} data-rise="">
        <ul className="box__flavours" role="list">
          {flavourIds.map((flavour) => (
            <Flavour
              key={flavour}
              flavour={flavour}
              t={t}
              locale={locale}
              counts={counts[flavour]}
              active={active}
              open={s.open === flavour}
              plusRef={plusRef}
              on={on}
            >
              {fullNote?.pop.flavour === flavour && <FullNote box={box} t={t} onSizeUp={on.sizeUp} />}
            </Flavour>
          ))}
        </ul>
        <Shortcuts
          box={box}
          t={t}
          active={active}
          size={s.shortcutSize}
          onSize={on.shortcutSize}
          open={s.chooser}
          canUndo={s.note?.kind === 'clear'}
          onToggle={on.toggleChooser}
          onClose={on.closeChooser}
          onFill={on.fill}
          onMix={on.mix}
          onClear={on.clear}
          onUndo={on.undo}
          fillRef={fillRef}
          clearRef={clearRef}
        />
        {/* what Clear did, once, quietly, under the tools: the Clear button beside it reads Undo now */}
        {s.note?.kind === 'clear' && <p className="box__toolnote">{s.note.text}</p>}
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
        note={fullNote && strip.noteAway ? boxFullNote(box, t) : null}
        stripRef={stripRef}
        onTap={on.stripTap}
      />
    </div>
  );
}

interface FlavourProps {
  flavour: FlavourId;
  /** This flavour's pops in the box, by pop size, and what is active (StepFill works both out once) */
  counts: PopCounts[FlavourId];
  active: ActiveControls;
  t: BoxWords;
  locale: Locale;
  open: boolean;
  plusRef: StepFillProps['plusRef'];
  on: Pick<StepFillProps['on'], 'toggleFlavour' | 'add' | 'takeOut'>;
  /** The box-full note, when it is this flavour's */
  children?: ReactNode;
}

/**
 * One flavour (the owner's flow: tap a flavour, then add the pop sizes you want). Its button shows and hides its pop sizes, one
 * flavour open at a time (a disclosure: aria-expanded and aria-controls; the sizes follow it in the Tab order). Open, it is marked
 * with the rose edge and shows its three pop sizes, each with its little disc, its price (and "sample price" beside a stand-in) and a
 * − count + stepper. Closed, it shows how many of it are in the box, and by pop size on the line under its name.
 */
function Flavour({ flavour, counts, active, t, locale, open, plusRef, on, children }: FlavourProps) {
  const variant = useShapeVariant();
  const total = popSizes.reduce((sum, size) => sum + counts[size], 0);
  const line = sizeCountLine(counts, t);
  const panel = `box-sizes-${flavour}`;
  return (
    <li className={`box__flavour proto-v-${variant}${open ? ' is-open' : ''}`}>
      {/* its name is the hidden text ("Raspberry, 3 in the box", starting with the visible name); what shows is drawn for the eyes */}
      <button type="button" className="box__flavourbtn" aria-expanded={open} aria-controls={panel} onClick={() => on.toggleFlavour(flavour)}>
        <span className="sr-only">{flavourButtonName(flavour, counts, t)}</span>
        <img className="box__disc" src={popSrc[flavour][0]} width={284} height={284} alt="" decoding="async" />
        <span className="box__name" aria-hidden="true">
          <span>{t.flavours.items[flavour].name}</span>
          {/* PROTOTYPE (#51): each part kept whole, its " ·" glued on after a no-break space, a plain space after it: the line
              breaks only after a dot, never before one or inside a part */}
          {line && !open && (
            <small>
              {line.split(' · ').map((part, i, all) => (
                <Fragment key={part}>
                  {i > 0 && ' '}
                  <i className="proto-part">{i < all.length - 1 ? `${part}\u00a0·` : part}</i>
                </Fragment>
              ))}
            </small>
          )}
        </span>
        <span className="box__total" aria-hidden="true">
          {total > 0 ? total : null}
        </span>
        <Icon name="chevron-down" className="box__chev" />
      </button>
      <div
        className={`box__popsizes proto-sizes proto-sizes--${variant}`}
        id={panel}
        role="group"
        aria-label={sizesGroupLabel(flavour, t)}
        hidden={!open}
      >
        {/* PROTOTYPE (#51): what goes beside each shape's row, by ?shape= (components/box/proto-shapes.tsx) */}
        {popSizes.map((size) => {
          const { price, sample } = popPriceText(flavour, size, locale);
          const name = (
            <p className="box__popname">
              <span>{popSizeName(size, t)}</span>
              <small>
                {price}
                {sample && (
                  <>
                    {' '}
                    <SampleMark kind="price" t={t} />
                  </>
                )}
              </small>
            </p>
          );
          const stepper = (
            <p className="box__count">
              <button
                type="button"
                aria-label={takeOutLabel(flavour, size, t)}
                aria-disabled={active.takeOut[flavour][size] ? undefined : 'true'}
                onClick={() => on.takeOut(flavour, size)}
              >
                <span aria-hidden="true">−</span>
              </button>
              <span className="box__n">{counts[size]}</span>
              <button
                type="button"
                aria-label={addLabel(flavour, size, t)}
                aria-disabled={active.add ? undefined : 'true'}
                ref={(el) => plusRef(flavour, size, el)}
                onClick={() => on.add(flavour, size)}
              >
                <span aria-hidden="true">+</span>
              </button>
            </p>
          );
          if (variant === 'c')
            return (
              <div key={size} className="proto-col">
                <span className="proto-stand" aria-hidden="true">
                  <ShapeToScale flavour={flavour} size={size} k="var(--linek)" />
                </span>
                {name}
                {stepper}
              </div>
            );
          return (
            /* only − and + act: the row under its flavour is a quiet second level, and a tap target as wide as the screen beside a
               stepper adds pops by accident while scrolling a phone */
            <div key={size} className="box__sizerow">
              <span className={`box__popdisc proto-mark--${variant}`} aria-hidden="true">
                {variant === 'a' ? <ShapeThumb flavour={flavour} size={size} /> : <ShapeIcon size={size} />}
              </span>
              {name}
              {stepper}
            </div>
          );
        })}
      </div>
      {children}
    </li>
  );
}

interface StepDoneProps {
  s: State;
  t: BoxWords;
  locale: Locale;
  priceNote: string | null;
  mode: 'sample' | 'live';
  summaryRef: RefObject<HTMLParagraphElement | null>;
  note: ReactNode;
  rise: Rise;
  /** How this view came in: through the step morph or an instant swap, the box then presents itself (#30 item 7); null: as it is */
  present: Entry;
  on: { send: () => void; copy: () => void };
}

/**
 * 2. Your box (#25, #24, #27): the box and its price as large as while filling, then the box summary and the ways to send it: Send on
 * Viber, then WhatsApp, Copy and Call as one row of framed buttons, each with its icon (on a phone the call, the longest,
 * takes the second line). Going back is the step bar's job.
 */
export function StepDone({ s, t, locale, priceNote, mode, summaryRef, note, rise, present, on }: StepDoneProps) {
  const box = s.box;
  const summary = boxSummary(box, t, locale) ?? '';
  return (
    <div className="box__step box__done" data-step-view="done" data-present={present ?? undefined}>
      <div className={`box__stage${rise}`} style={{ ...boxVars(box.size), ...order(0) }} data-rise="">
        <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} className="box__pic" />
        <p className="box__bigprice">{formatPrice(popsCents(box), locale)}</p>
        {hasSamplePrice(box) && <SampleMark kind="total" t={t} />}
        <PriceNote text={priceNote} mode={mode} />
      </div>
      <div className={`box__send${rise}`} style={order(1)} data-rise="">
        {note}
        <p className="box__summary" tabIndex={-1} ref={summaryRef}>
          {summary}
        </p>
        <div className="box__lead">
          {hasChannel('viber') && (
            <button type="button" className="btn" onClick={on.send}>
              <Icon name="viber" />
              {t.box.finish.send}
            </button>
          )}
          <p className="box__ahead">{t.box.finish.orderAhead}</p>
        </div>
        <p className="box__alt">
          {hasChannel('whatsapp') && (
            <a className="box__ghost" href={whatsappUrl(summary)} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" />
              {t.box.finish.whatsapp}
            </a>
          )}
          <button type="button" className="box__ghost" onClick={on.copy}>
            <Icon name="copy" />
            {t.box.finish.copy}
          </button>
          <a className="box__ghost" href={telUrl()}>
            <Icon name="phone" />
            <span>
              {t.box.finish.call} <span className="box__tel">{CONTACT.telephoneLocal}</span>
            </span>
          </a>
        </p>
        {s.said && <p className="box__said">{s.said}</p>}
      </div>
    </div>
  );
}
