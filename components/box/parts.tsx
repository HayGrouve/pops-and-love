/* eslint-disable @next/next/no-img-element -- small decorative pictures from lib/box-art.ts and lib/shape-art.ts; see components/BoxPicture.tsx */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import type { FlavourId } from '@/dictionaries';
import {
  BOX_SIZE_STEP,
  boxSizes,
  LARGEST_BOX,
  nextSize,
  reachableSteps,
  SMALLEST_BOX,
  steps,
  type ActiveControls,
  type Box,
  type BoxSize,
  type Step,
} from '@/lib/box';
import { popShapes, type PopShape } from '@/lib/pop-shape';
import { popSrc } from '@/lib/box-art';
import { flavoursSold, shapesOnSale } from '@/lib/prices';
import { shapeArt, shapeMetrics } from '@/lib/shape-art';
import {
  boxFullNote,
  dateNote,
  fillLastLabel,
  popShapeName,
  sampleMark,
  sizeName,
  sizeUpButton,
  stepBarDetail,
  stripTally,
  stepBarName,
  tallyParts,
  toGoLabel,
  type BoxWords,
} from '@/lib/box-text';
import { addDays, earliestDay, LATEST_DAYS, todayIn, wayFor, type Handover, type HandoverRules, type Way } from '@/lib/handover';
import type { Locale } from '@/lib/i18n';
import { BoxPicture } from '../BoxPicture';
import { Icon, type IconName } from '../Icon';
import type { Rise } from './hooks';
import type { Drops } from './motion';
import type { Note, State } from './state';

/* The builder's pieces: no state of their own but the step bar's hint */

/** cm: the room a row of shape pictures keeps over its baseline (box.css --tallest) */
export const TALLEST_SHAPE_CM = Math.max(...popShapes.map((shape) => shapeMetrics[shape].heightCm));

/** A pop shape's picture, in a flavour's coating or the neutral one. All are drawn to one scale with one margin under the stick,
    so the stylesheet sizes each by its height in cm (--cm) times px per cm (--k): one scale, one baseline. Its name is beside it. */
export function ShapePic({ shape, flavour }: { shape: PopShape; flavour: FlavourId | 'neutral' }) {
  const { src, width, height } = shapeArt(shape, flavour);
  return (
    <img
      className="box__shapepic"
      // a closed flavour's lineup waits (usePreloadPops fetches it as the section nears); set before src
      loading={flavour === 'neutral' ? undefined : 'lazy'}
      src={src}
      width={width}
      height={height}
      alt=""
      decoding="async"
      style={{ '--cm': shapeMetrics[shape].heightCm } as CSSProperties}
    />
  );
}

/** The box size slider: a native range input, so keys, touch and screen readers work as on any slider. Its value is said in
    words (aria-valuetext), which the large value beside the label shows; under the track, every size. */
export function SizeSlider({ box, t, onSize, onWarm }: { box: Box; t: BoxWords; onSize: (size: BoxSize) => void; onWarm: () => void }) {
  const name = sizeName(box.size, t);
  const fill = (box.size - SMALLEST_BOX) / (LARGEST_BOX - SMALLEST_BOX);
  return (
    <div className="box__sizer" style={{ '--fill': fill } as CSSProperties}>
      <div className="box__sizerhead">
        <label htmlFor="box-size">{t.box.sizeLabel}</label>
        {/* as wide as the widest name, so the line never wraps as the slider runs */}
        <span className="box__sizervalue" aria-hidden="true" data-widest={sizeName(LARGEST_BOX, t)}>
          {name}
        </span>
      </div>
      <input
        id="box-size"
        className="box__range"
        type="range"
        min={SMALLEST_BOX}
        max={LARGEST_BOX}
        step={BOX_SIZE_STEP}
        value={box.size}
        aria-valuetext={name}
        onFocus={onWarm}
        onPointerDown={onWarm}
        onChange={(e) => onSize(Number(e.currentTarget.value) as BoxSize)}
      />
      <ol className="box__ticks" aria-hidden="true">
        {boxSizes.map((size) => (
          <li key={size} className={size === box.size ? 'is-current' : undefined}>
            {size}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** ms the hint stays after the pointer leaves the pill and the hint: time to cross from one to the other */
const HINT_LEAVE_MS = 150;
/** px beside the pills: the gap (box.css has it too), and the room kept from the heading */
const HINT_GAP = 8;
const HINT_AIR = 16;
/** The heading and the step bar side by side */
const WIDE = '(min-width: 900px)';

/**
 * The step bar: filling and "Your box", the way back from "Your box". Each pill's button is named in full ("Step 1: Fill it, 7 of
 * 12"), starting with its visible label; the detail beside it is aria-hidden. "Your box", before the box is full, is aria-disabled
 * but focusable: a hover, focus, click or tap shows how many pops are to go, its description, said on a click. The hint can be
 * hovered (WCAG 1.4.13) and goes HINT_LEAVE_MS after the pointer leaves both, on blur, Escape or a tap elsewhere.
 */
export function StepBar(props: { s: State; t: BoxWords; locale: Locale; rise?: Rise; onStep: (step: Step) => void; onHint: (text: string) => void }) {
  const { s, t, locale, rise = '', onStep, onHint } = props;
  const reach = reachableSteps(s.box);
  const hintText = toGoLabel(s.box, t);
  /* a pointer over it; or focus or a click, until blur, Escape or a tap elsewhere */
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  const off = steps.some((step) => !reach.includes(step));
  const shown = off && (hover || held);
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);
  /* Placed as it opens: left of the pills where the heading's line leaves room, else under them over what is there, so nothing
     moves. Scroll anchoring is off while it shows and a moment after: measuring it must never scroll the page. */
  const hint = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = hint.current;
    if (!shown || !el) return;
    // before measuring: even a layout only read here, with the hint under, would have the browser scroll
    const root = document.documentElement;
    root.setAttribute('data-box-hint', '');
    el.dataset.place = 'beside';
    const pills = el.parentElement!.querySelector('ol')!.getBoundingClientRect();
    const heading = el.closest('.box__head')?.querySelector('h2');
    let fits = false;
    if (heading && matchMedia(WIDE).matches) {
      const words = document.createRange();
      words.selectNodeContents(heading);
      const end = Math.max(...[...words.getClientRects()].map((r) => r.right));
      fits = pills.left - end >= el.offsetWidth + HINT_GAP + HINT_AIR;
    }
    el.dataset.place = fits ? 'beside' : 'under';
    return () => {
      // anchoring stays off until the next render's layout
      window.setTimeout(() => {
        if (!document.querySelector('.box__hint:not([hidden])')) root.removeAttribute('data-box-hint');
      }, 200);
    };
  }, [shown]);
  /* Escape closes it wherever focus is, a hover-opened one too */
  useEffect(() => {
    if (!shown) return;
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      clearTimeout(leaving.current);
      setHeld(false);
      setHover(false);
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [shown]);
  useEffect(() => {
    if (!held) return;
    const away = (e: PointerEvent) => {
      const target = e.target as Element;
      if (!target.closest?.('.box__steps li.is-off, .box__hint')) setHeld(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [held]);
  /** A mouse moving over the pill or the hint; leaving both, the hint goes a moment later. Only a real move opens it: a page that
      scrolls the pill under a resting mouse (a glide to #box) sends enter events, and WebKit moves that went nowhere */
  const pointer = {
    onPointerEnter: (e: ReactPointerEvent) => {
      if (e.pointerType === 'mouse') clearTimeout(leaving.current);
    },
    onPointerMove: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse' || hover || (e.movementX === 0 && e.movementY === 0)) return;
      clearTimeout(leaving.current);
      setHover(true);
    },
    onPointerLeave: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(leaving.current);
      leaving.current = window.setTimeout(() => setHover(false), HINT_LEAVE_MS);
    },
  };
  return (
    <nav className={`box__steps${rise}`} aria-label={t.box.steps.aria}>
      <ol role="list">
        {steps.map((step, i) => {
          const ok = reach.includes(step);
          const detail = ok ? stepBarDetail(step, s.box, locale) : null;
          return (
            <li key={step} className={`${s.step === step ? 'is-current' : ''}${ok ? '' : ' is-off'}`} {...(ok ? {} : pointer)}>
              <button
                type="button"
                aria-current={s.step === step ? 'step' : undefined}
                aria-disabled={ok ? undefined : 'true'}
                aria-label={stepBarName(step, s.box, t, locale)}
                aria-describedby={ok ? undefined : 'box-step-hint'}
                onClick={() => {
                  if (ok) return onStep(step);
                  setHeld(true);
                  onHint(hintText);
                }}
                onFocus={ok ? undefined : () => setHeld(true)}
                onBlur={ok ? undefined : () => setHeld(false)}
              >
                <b>{i + 1}</b> <span>{t.box.steps.labels[i]}</span>
              </button>
              {/* always there, keeping its room */}
              <small aria-hidden="true">{detail}</small>
            </li>
          );
        })}
      </ol>
      {off && (
        <p className="box__hint" id="box-step-hint" role="tooltip" hidden={!shown} ref={hint} {...pointer}>
          {hintText}
        </p>
      )}
    </nav>
  );
}

type Flash = State['flash'];

/** After a stand-in price, or a sum with one: real text, said after the price */
export function SampleMark({ kind, t }: { kind: 'price' | 'total'; t: BoxWords }) {
  return <small className="box__samplemark">{sampleMark(kind, t)}</small>;
}

/** The running price, its flash and the sample mark */
export function Tally({ box, t, locale, flash, full }: { box: Box; t: BoxWords; locale: Locale; flash: Flash; full: boolean }) {
  const { before, price, after, sample } = tallyParts(box, t, locale);
  return (
    <div className={`box__tally${full ? ' box__tally--full' : ''}`}>
      <div className="box__tallyline">
        <p className="box__tallytext">
          {before}
          <b>{price}</b>
          {/* one phrase, never split */}
          {after && <span className="box__tallyafter">{after}</span>}
        </p>
        <FlashMark flash={flash} />
      </div>
      {sample && <SampleMark kind="total" t={t} />}
    </div>
  );
}

/** aria-hidden (#box-live says it); a new element per change restarts its fade */
function FlashMark({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <span key={flash.key} className={`box__flash${flash.up ? '' : ' box__flash--down'}`} aria-hidden="true">
      {flash.text}
    </span>
  );
}

/** A note's one action (Undo, Start over, Make it a box of 14) */
export function NoteButton({ icon, children, onClick }: { icon?: IconName; children: string; onClick: () => void }) {
  return (
    <button type="button" className="box__notebtn" onClick={onClick}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** Under the flavour whose + was pressed: take a pop out, or the next size up */
export function FullNote({ box, t, onSizeUp }: { box: Box; t: BoxWords; onSizeUp: () => void }) {
  const next = nextSize(box.size);
  return (
    <p className="box__note box__note--full" data-note="full">
      <span>{boxFullNote(box, t)}</span>
      {next && <NoteButton onClick={onSizeUp}>{sizeUpButton(next, t)}</NoteButton>}
    </p>
  );
}

/** A size change's or "Start over"'s undo, untimed, in the builder's one note slot */
export function UndoNote({ note, t, onUndo }: { note: Exclude<Note, { kind: 'full' }>; t: BoxWords; onUndo: () => void }) {
  return (
    <p className="box__note" data-note={note.kind}>
      <span>{note.text}</span>
      <NoteButton icon="undo" onClick={onUndo}>
        {t.box.undo}
      </NoteButton>
    </p>
  );
}

interface ShortcutsProps {
  box: Box;
  t: BoxWords;
  /** Worked out once by StepFill */
  active: ActiveControls;
  /** The section open (closed on every load), and the chooser */
  expanded: boolean;
  open: boolean;
  /** What Fill and Mix use */
  shape: PopShape;
  onShape: (shape: PopShape) => void;
  /** Just cleared: the bin is Undo until the box changes, with Clear's line under the header */
  canUndo: boolean;
  note: string | null;
  onExpand: () => void;
  onToggle: () => void;
  onClose: () => void;
  onFill: (flavour: FlavourId) => void;
  onMix: () => void;
  onClear: () => void;
  onUndo: () => void;
  fillRef: RefObject<HTMLButtonElement | null>;
  clearRef: RefObject<HTMLButtonElement | null>;
}

/**
 * The box's tools, under the flavours, closed on every load (they took room the flavours need). The header is one disclosure
 * ("Fill and mix with"), with the bin at its right, which empties the box and then becomes Undo in place (focus stays) until the
 * box changes. Inside: the pop shape to use (native radios, neutral pictures to one scale), then "Fill with…", a disclosure whose
 * chooser follows it in the Tab order, and "Mix evenly" (named in full where its word is shortened). Escape closes the chooser.
 */
export function Shortcuts(props: ShortcutsProps) {
  const { box, t, active, expanded, open, shape, onShape, canUndo, note, onExpand, onToggle, onClose, onFill, onMix, onClear, onUndo } =
    props;
  const { fillRef, clearRef } = props;
  const shown = open && active.fillRest;
  const shapes = shapesOnSale();
  const escape = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && shown) {
      e.preventDefault();
      onClose();
    }
  };
  return (
    <div className={`box__tools${expanded ? ' is-open' : ''}`}>
      <div className="box__toolshead">
        <button type="button" className="box__toolsbtn" aria-expanded={expanded} aria-controls="box-tools" onClick={onExpand}>
          <span id="box-tools-title">{t.box.shortcuts.shape}</span>
          <Icon name="chevron-down" className="box__toolschev" />
        </button>
        <button
          type="button"
          className={`box__ghost box__tool box__clear${canUndo ? ' box__tool--undo' : ''}`}
          ref={clearRef}
          aria-label={canUndo ? undefined : t.box.shortcuts.clear}
          title={canUndo ? undefined : t.box.shortcuts.clear}
          aria-disabled={canUndo || active.clear ? undefined : 'true'}
          onClick={canUndo ? onUndo : onClear}
        >
          <Icon name={canUndo ? 'undo' : 'trash'} />
          {canUndo && t.box.undo}
        </button>
      </div>
      {/* what Clear did, quietly: the bin reads Undo now */}
      {note && <p className="box__toolnote">{note}</p>}
      <div className="box__toolsin" id="box-tools" hidden={!expanded}>
        {shapes.length > 1 && (
          <fieldset className="box__fillshape" aria-labelledby="box-tools-title">
            <div className="box__segs" style={shapes.length === popShapes.length ? undefined : ({ '--shapes': shapes.length } as CSSProperties)}>
              {shapes.map((option) => (
                <label key={option} className="box__seg">
                  <input
                    type="radio"
                    name="box-shortcut-shape"
                    value={option}
                    checked={shape === option}
                    onChange={() => onShape(option)}
                  />
                  <span className="box__segface">
                    <span className="box__segpic" aria-hidden="true">
                      <ShapePic shape={option} flavour="neutral" />
                    </span>
                    <span>{popShapeName(option, t)}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div className="box__shortcuts">
          <button
            type="button"
            className="box__ghost box__fillbtn"
            ref={fillRef}
            aria-expanded={shown}
            aria-controls="box-chooser"
            aria-disabled={active.fillRest ? undefined : 'true'}
            onClick={onToggle}
            onKeyDown={escape}
          >
            {t.box.shortcuts.fillRest}
            <Icon name="chevron-down" />
          </button>
          <div className="box__chooser" id="box-chooser" role="group" aria-labelledby="box-chooser-label" hidden={!shown} onKeyDown={escape}>
            <span id="box-chooser-label">{fillLastLabel(box, shape, t)}</span>
            {flavoursSold(shape).map((flavour) => (
              <button
                key={flavour}
                type="button"
                aria-label={t.flavours.items[flavour].name}
                aria-disabled={active.fillRest ? undefined : 'true'}
                onClick={() => onFill(flavour)}
              >
                <img src={popSrc[flavour][0]} width={284} height={284} alt="" decoding="async" />
              </button>
            ))}
          </div>
          <button
            type="button"
            className="box__ghost"
            aria-label={t.box.shortcuts.mixRestName === t.box.shortcuts.mixRest ? undefined : t.box.shortcuts.mixRestName}
            aria-disabled={active.mixRest ? undefined : 'true'}
            onClick={onMix}
          >
            <Icon name="shuffle" className="box__mixicon" />
            {t.box.shortcuts.mixRest}
          </button>
        </div>
      </div>
    </div>
  );
}

interface StripProps {
  box: Box;
  t: BoxWords;
  locale: Locale;
  shown: boolean;
  /** In the strip they only fade in */
  drops: Drops;
  flash: Flash;
  full: boolean;
  /** The box-full note, while it is out of sight */
  note: string | null;
  stripRef: RefObject<HTMLDivElement | null>;
  onTap: () => void;
}

/** "14/14" and the money: no words, so one line in either language */
function StripTally({ box, t, locale, flash, full }: { box: Box; t: BoxWords; locale: Locale; flash: Flash; full: boolean }) {
  const { count, price, sample } = stripTally(box, locale);
  return (
    <div className={`box__tally${full ? ' box__tally--full' : ''}`}>
      <div className="box__tallyline">
        <p className="box__tallytext">
          {count}
          {price && (
            <>
              {' · '}
              <b>{price}</b>
            </>
          )}
        </p>
        <FlashMark flash={flash} />
      </div>
      {sample && <SampleMark kind="total" t={t} />}
    </div>
  );
}

/** The phone's pinned strip: a small box, the count and the price; aria-hidden, nothing focusable */
export function Strip({ box, t, locale, shown, drops, flash, full, note, stripRef, onTap }: StripProps) {
  return (
    <div className="box__strip" aria-hidden="true" data-shown={shown ? '' : undefined} ref={stripRef} onClick={onTap}>
      <div className="box__stripin">
        {/* no per-slot size here: a pop a touch larger than its hole would show a pale ring */}
        <BoxPicture size={box.size} slots={box.slots} drops={drops} flat className="box__strippic" />
        <StripTally box={box} t={t} locale={locale} flash={flash} full={full} />
      </div>
      {note && <p className="box__stripnote">{note}</p>}
    </div>
  );
}

/** The day and the way, both optional: the browser's date picker from the first possible day, with the lead time or why the day
    can't be (the message then leaves it blank); the way as two toggles, so a second press takes it back. */
export function HandoverFields(props: {
  handover: Handover;
  rules: HandoverRules;
  t: BoxWords;
  locale: Locale;
  onDate: (date: string | null) => void;
  onWay: (way: Way) => void;
}) {
  const { handover, rules: h, t, locale, onDate, onWay } = props;
  const words = t.box.handover;
  const today = todayIn();
  const problem = dateNote({ handover, rules: h, today }, t, locale);
  return (
    <div className="box__handover">
      <div className="box__field">
        <label htmlFor="box-date">
          {words.date} <small>{words.optional}</small>
        </label>
        {/* a date field has no placeholder of its own, and an empty one shows mm/dd/yyyy, or (WebKit) today as if it were picked:
            that is hidden while the field is empty and not being typed in, and "Choose a day" shows instead (box.css) */}
        <span className="box__dateframe">
          <input
            id="box-date"
            className="box__date"
            type="date"
            min={earliestDay(today, h, wayFor(handover, h))}
            max={addDays(today, LATEST_DAYS)}
            value={handover.date ?? ''}
            data-empty={handover.date ? undefined : ''}
            aria-describedby="box-date-hint"
            aria-invalid={problem ? true : undefined}
            onChange={(e) => onDate(e.currentTarget.value || null)}
          />
          <span className="box__dateempty" aria-hidden="true">
            {words.choose}
          </span>
        </span>
        <p className={`box__fieldhint${problem ? ' box__fieldhint--problem' : ''}`} id="box-date-hint">
          {problem ?? t.box.finish.orderAhead}
        </p>
      </div>
      {h.ways.length > 1 && (
        <div className="box__field" role="group" aria-labelledby="box-way-label">
          {/* the group's name (aria-labelledby), so not read again as a paragraph inside it */}
          <p className="box__fieldlabel" id="box-way-label" aria-hidden="true">
            {words.way} <small>{words.optional}</small>
          </p>
          <div className="box__ways">
            {h.ways.map((way) => (
              <button key={way} type="button" className="box__way" aria-pressed={handover.way === way} onClick={() => onWay(way)}>
                {words.ways[way]}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
