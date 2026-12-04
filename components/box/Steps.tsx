/* eslint-disable @next/next/no-img-element -- small decorative flavour balls from lib/box-art.ts; see components/BoxPicture.tsx */
import { useLayoutEffect, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { flavourIds, type FlavourId } from '@/dictionaries';
import {
  activeControls,
  boxSizes,
  hasSamplePrice,
  isFull,
  popCounts,
  priceNow,
  type ActiveControls,
  type BoxSize,
  type PopCounts,
} from '@/lib/box';
import { boxArt, popSrc } from '@/lib/box-art';
import {
  addLabel,
  boxFullNote,
  boxLabel,
  boxOrder,
  flavourButtonName,
  popPriceText,
  popShapeName,
  shapeCountParts,
  shapesGroupLabel,
  takeOutLabel,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { popShapes, type PopShape } from '@/lib/pop-shape';
import { formatPrice, shapesSold } from '@/lib/prices';
import { CONTACT, ORDER_CHANNELS, telUrl, whatsappUrl, type OrderChannelId } from '@/lib/site';
import { BoxPicture, boxVars } from '../BoxPicture';
import { Icon } from '../Icon';
import type { HandoverRules, Way } from '@/lib/handover';
import { FullNote, HandoverFields, SampleMark, ShapePic, Shortcuts, SizeSlider, Strip, Tally, TALLEST_SHAPE_CM } from './parts';
import { takeFocusToRestore, useStacked, type Rise } from './hooks';
import type { Drops, Entry } from './motion';
import { summaryOf, type State } from './state';

/* The section reveal's class suffix (Rise, hooks.ts useRise): '' for none. The blocks #30 names carry data-rise, like the page's own
    (the heading; the box and what's beside it); the step bar and the price line go with their neighbours. */
/** The reveal's place in the stagger (--i × --stagger), counted from 0 as in How to order */
const order = (i: number) => ({ '--i': i }) as CSSProperties;

/* The builder's two steps (components/BoxBuilder.tsx), as markup. The actions come in as callbacks. */

function PriceNote({ text, rise = '', i }: { text: string; rise?: Rise; i?: number }) {
  return (
    <p className={`box__pricenote${rise}`} style={i === undefined ? undefined : order(i)}>
      {text}
    </p>
  );
}

export interface StepFillProps {
  s: State;
  t: BoxWords;
  locale: Locale;
  priceNote: string;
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
  /** Called with each pop shape's + as it mounts, for "Make it a box of 14" to put focus back on it */
  plusRef: (flavour: FlavourId, shape: PopShape, button: HTMLButtonElement | null) => void;
  on: {
    size: (size: BoxSize) => void;
    /** The slider is about to be used (focus, pointer down): fetch every size's pictures */
    warm: () => void;
    toggleFlavour: (flavour: FlavourId) => void;
    shortcutShape: (shape: PopShape) => void;
    add: (flavour: FlavourId, shape: PopShape) => void;
    takeOut: (flavour: FlavourId, shape: PopShape) => void;
    tapSlot: (slot: number) => void;
    sizeUp: () => void;
    toggleChooser: () => void;
    /** "Fill and mix with" opened or closed */
    toggleTools: () => void;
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
  const { s, t, locale, priceNote, strip, note, rise, drops, on } = props;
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
        {!stacked && <PriceNote text={priceNote} />}
        {note}
      </div>
      {!stacked && sizing}
      {/* --tallest: the room the lineups and the shape choice keep over their baselines (ShapePic) */}
      <div className={`box__panel${rise}`} ref={panelRef} style={{ ...order(1), '--tallest': TALLEST_SHAPE_CM } as CSSProperties} data-rise="">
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
          expanded={s.tools}
          onExpand={on.toggleTools}
          shape={s.shortcutShape}
          onShape={on.shortcutShape}
          open={s.chooser}
          canUndo={s.note?.kind === 'clear'}
          note={s.note?.kind === 'clear' ? s.note.text : null}
          onToggle={on.toggleChooser}
          onClose={on.closeChooser}
          onFill={on.fill}
          onMix={on.mix}
          onClear={on.clear}
          onUndo={on.undo}
          fillRef={fillRef}
          clearRef={clearRef}
        />
        {/* stacked, under the flavours: the first screen keeps its room for the open flavour's steppers */}
        {stacked && <PriceNote text={priceNote} />}
        {/* only for a full box (the owner: a greyed "5 more pops to go" just took room); until then the step bar's "Your box" says
            how many are to go */}
        {full && (
          <div className="box__next">
            <button type="button" className="btn box__go" onClick={on.seeYourBox}>
              {t.box.seeYourBox}
            </button>
          </div>
        )}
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
  /** This flavour's pops in the box, by pop shape, and what is active (StepFill works both out once) */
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
 * One flavour (the owner's flow: tap a flavour, then add the pop shapes you want). Its button shows and hides its pop shapes, one
 * flavour open at a time (a disclosure: aria-expanded and aria-controls; the shapes follow it in the Tab order). Closed, it shows its
 * round ball, its name, how many of it are in the box, and by pop shape on the line under the name; the button's name says the
 * same. Open, it is marked with the rose edge and its three pop shapes stand side by side under it, the lineup to scale (#51
 * variant C): each column the shape's picture in the flavour's coating, all three drawn to one scale on one baseline, then its
 * name, its price (and "sample price" under a stand-in), and a − count + stepper, the three steppers on one line whatever wraps
 * above them.
 */
function Flavour({ flavour, counts, active, t, locale, open, plusRef, on, children }: FlavourProps) {
  const total = popShapes.reduce((sum, shape) => sum + counts[shape], 0);
  const parts = shapeCountParts(counts, t);
  const sold = shapesSold(flavour);
  const panel = `box-shapes-${flavour}`;
  return (
    <li className={`box__flavour${open ? ' is-open' : ''}`}>
      {/* its name is the hidden text ("Raspberry, 3 in the box: 2 cake pops, 1 cakesicle", starting with the visible name); what
          shows is drawn for the eyes */}
      <button
        type="button"
        className="box__flavourbtn"
        aria-expanded={open}
        aria-controls={panel}
        data-none={total > 0 ? undefined : ''}
        data-line={parts.length > 0 && !open ? '' : undefined}
        onClick={() => on.toggleFlavour(flavour)}
      >
        <span className="sr-only">{flavourButtonName(flavour, counts, t)}</span>
        <img className="box__ball" src={popSrc[flavour][0]} width={284} height={284} alt="" decoding="async" />
        {/* aria-hidden on each, not on .box__name: on a phone .box__name is display: contents (box.css) */}
        <span className="box__name">
          <span aria-hidden="true">{t.flavours.items[flavour].name}</span>
          {/* each "count shape" whole, the dots drawn between them (box.css): a line never starts or ends with one */}
          {parts.length > 0 && !open && (
            <small className="box__shapeline" aria-hidden="true">
              <span>
                {parts.map((part) => (
                  <span key={part}>{part}</span>
                ))}
              </span>
            </small>
          )}
        </span>
        <span className="box__total" aria-hidden="true">
          {total > 0 ? total : null}
        </span>
        <Icon name="chevron-down" className="box__chev" />
      </button>
      <div
        className="box__shapes"
        id={panel}
        role="group"
        aria-label={shapesGroupLabel(flavour, t)}
        hidden={!open}
        style={sold.length === popShapes.length ? undefined : ({ '--shapes': sold.length } as CSSProperties)}
      >
        {sold.map((shape) => {
          const { price, sample } = popPriceText(flavour, shape, locale);
          return (
            /* only − and + act: a column under its flavour is a quiet second level, and a big tap target beside a stepper adds
               pops by accident while scrolling a phone */
            <div key={shape} className="box__shape">
              <span className="box__stand" aria-hidden="true">
                <ShapePic shape={shape} flavour={flavour} />
              </span>
              <p className="box__shapename">
                <span>{popShapeName(shape, t)}</span>
                <small>{price}</small>
                {sample && (
                  <>
                    {' '}
                    <SampleMark kind="price" t={t} />
                  </>
                )}
              </p>
              <p className="box__count">
                <button
                  type="button"
                  aria-label={takeOutLabel(flavour, shape, t)}
                  aria-disabled={active.takeOut[flavour][shape] ? undefined : 'true'}
                  onClick={() => on.takeOut(flavour, shape)}
                >
                  <span aria-hidden="true">−</span>
                </button>
                <span className="box__n">{counts[shape]}</span>
                <button
                  type="button"
                  aria-label={addLabel(flavour, shape, t)}
                  aria-disabled={active.add ? undefined : 'true'}
                  ref={(el) => plusRef(flavour, shape, el)}
                  onClick={() => on.add(flavour, shape)}
                >
                  <span aria-hidden="true">+</span>
                </button>
              </p>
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
  priceNote: string;
  summaryRef: RefObject<HTMLParagraphElement | null>;
  note: ReactNode;
  rise: Rise;
  /** How this view came in: through the step morph or an instant swap, the box then presents itself (#30 item 7); null: as it is */
  present: Entry;
  handoverRules: HandoverRules;
  on: { send: () => void; copy: () => void; date: (date: string | null) => void; way: (way: Way) => void };
}

/**
 * 2. Your box (#25, #24, #27): the box with each pop drawn as its shape and its price, then the day and the way to get it (both
 * optional), the ways to send it and the order: the first order channel, then the other, Copy and Call as one row of framed
 * buttons, each with its icon (on a phone the call, the longest, takes the second line). Going back is the step bar's job.
 * The order is laid out like a receipt (OrderCard); the message itself, word for word, is folded under it ("See the message"),
 * and opens with all its text selected when copying fails (BoxBuilder copyFailed).
 * Stacked, the send button comes before the receipt, so a phone reaches it in a short scroll and the total shows once on the way;
 * side by side, the receipt heads its column. The reading order follows what the eye reads either way.
 */
export function StepDone({ s, t, locale, priceNote, summaryRef, note, rise, present, handoverRules, on }: StepDoneProps) {
  const box = s.box;
  const summary = summaryOf(s, handoverRules, t, locale) ?? '';
  const stacked = useStacked();
  const [lead, ...others] = ORDER_CHANNELS;
  const sendOn = (id: OrderChannelId, className: string, big = false) =>
    id === 'viber' ? (
      <button key={id} type="button" className={className} onClick={on.send}>
        <Icon name="viber" />
        {t.box.finish.send}
      </button>
    ) : (
      <a key={id} className={className} href={whatsappUrl(summary)} target="_blank" rel="noopener noreferrer">
        <Icon name="whatsapp" />
        {big ? t.box.finish.sendWhatsapp : t.box.finish.whatsapp}
      </a>
    );
  // the pages to read before sending: above Send side by side; stacked, under the send buttons, so Send stays on a phone's first screen
  const info = t.info && (
    <p className="box__info">
      <span>{t.info.lead}</span>
      {t.info.links.map(({ href, text }) => (
        <a key={href} href={href}>
          {text}
        </a>
      ))}
    </p>
  );
  const sending = (
    <>
      <HandoverFields handover={s.handover} rules={handoverRules} t={t} locale={locale} onDate={on.date} onWay={on.way} />
      {!stacked && info}
      <div className="box__lead">{sendOn(lead.id, 'btn', true)}</div>
      <p className="box__alt">
        {others.map(({ id }) => sendOn(id, 'box__ghost'))}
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
      {stacked && info}
    </>
  );
  const receipt = <OrderCard s={s} t={t} locale={locale} priceNote={priceNote} />;
  const message = (
    <details className="box__message">
      <summary>
        <Icon name="chevron-down" className="box__messagechev" />
        {t.box.order.message}
      </summary>
      <p className="box__summary" tabIndex={-1} ref={summaryRef}>
        {summary}
      </p>
    </details>
  );
  return (
    <div className="box__step box__done" data-step-view="done" data-present={present ?? undefined}>
      <div className={`box__stage${rise}`} style={{ ...boxVars(box.size), ...order(0) }} data-rise="">
        <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} shapes className="box__pic" />
        {/* the sample mark beside the price, so a box of discs or cakesicles keeps Send as near as one of cake pops */}
        <div className="box__sum">
          <p className="box__bigprice">{formatPrice(priceNow(box), locale)}</p>
          {hasSamplePrice(box) && <SampleMark kind="total" t={t} />}
        </div>
      </div>
      <div className={`box__send${rise}`} style={order(1)} data-rise="" data-first={stacked ? 'send' : 'order'}>
        {note}
        {stacked ? sending : receipt}
        {stacked ? receipt : sending}
        {message}
      </div>
    </div>
  );
}

/** The order as a receipt: the box size, one row per flavour (its ball, name, pop shapes, its own sum), then the total and what it
    includes, and what the message leaves to fill in. Each row's pop shapes are drawn with dots between them for the eyes and
    read as a list. */
function OrderCard({ s, t, locale, priceNote }: { s: State; t: BoxWords; locale: Locale; priceNote: string }) {
  const order = boxOrder(s.box, t, locale);
  if (!order) return null;
  return (
    <div className="box__order">
      <p className="box__orderhead">
        <span>{t.box.order.title}</span>
        <span className="box__ordersize">{order.size}</span>
      </p>
      <ul className="box__orderlines">
        {order.lines.map((line) => (
          <li key={line.flavour} className="box__orderline">
            <img className="box__orderball" src={popSrc[line.flavour][0]} width={284} height={284} alt="" decoding="async" />
            <span className="box__ordername">{line.name}</span>
            <span className="box__orderprice">{line.price}</span>
            <small className="box__shapeline box__ordershapes">
              <span className="sr-only">{line.shapes.join(', ')}</span>
              <span aria-hidden="true">
                {line.shapes.map((part) => (
                  <span key={part}>{part}</span>
                ))}
              </span>
            </small>
          </li>
        ))}
      </ul>
      {order.charges.map((charge) => (
        <p key={charge.label} className="box__ordercharge">
          <span>{charge.label}</span>
          <span>{charge.price}</span>
        </p>
      ))}
      <p className="box__ordertotal">
        <span>{t.box.order.total}</span>
        <b>{order.total}</b>
      </p>
      <p className="box__ordernote">{priceNote}</p>
      {order.sample && <p className="box__ordernote">{t.box.summary.sampleNote}</p>}
    </div>
  );
}
