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

/* The builder's pieces (components/BoxBuilder.tsx): plain components, no state of their own but the step bar's hint. */

/** The tallest pop shape's picture, cm: the room a row of them keeps over its baseline (box.css --tallest, set on the flavours'
    panel) */
export const TALLEST_SHAPE_CM = Math.max(...popShapes.map((shape) => shapeMetrics[shape].heightCm));

/**
 * A pop shape's picture (lib/shape-art.ts), in a flavour's coating or the neutral (vanilla) one. Every picture is drawn to one scale
 * with the same clear margin under its stick, so the stylesheet sets its height to its own height in cm (--cm) times the one px per
 * cm of where it stands (--k), and lines the pictures up by their bottom edges: one scale, one baseline. Decorative: the shape's
 * name is always beside it.
 */
export function ShapePic({ shape, flavour }: { shape: PopShape; flavour: FlavourId | 'neutral' }) {
  const { src, width, height } = shapeArt(shape, flavour);
  return (
    <img
      className="box__shapepic"
      // a flavour's lineup waits until it is near the screen (hooks.ts usePreloadPops fetches them all as the section nears); the
      // neutral set, on the shape choice that is always shown, comes at once. Before src, so the browser knows before it fetches.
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

/**
 * The box size slider: a native range input (6 to 24 in steps of 2), so the keyboard (arrows, Page Up/Down, Home, End), touch and
 * screen readers all work as they do on any slider. Its name is the visible label ("Box size"), its value said in words through
 * aria-valuetext ("Box of 12"), which the large value beside the label shows (aria-hidden: the slider says it). Under the track,
 * every size's number, the current one marked. `--fill` paints the track up to the thumb.
 */
export function SizeSlider({ box, t, onSize, onWarm }: { box: Box; t: BoxWords; onSize: (size: BoxSize) => void; onWarm: () => void }) {
  const name = sizeName(box.size, t);
  const fill = (box.size - SMALLEST_BOX) / (LARGEST_BOX - SMALLEST_BOX);
  return (
    <div className="box__sizer" style={{ '--fill': fill } as CSSProperties}>
      <div className="box__sizerhead">
        <label htmlFor="box-size">{t.box.sizeLabel}</label>
        {/* as wide as the widest size's name, so the line never wraps as the slider runs */}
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

/** How long the hint stays once the pointer has left both "Your box" and the hint, ms: time to move from one to the other */
const HINT_LEAVE_MS = 150;
/** The hint beside the pills: its gap to them, and the room it keeps clear of the heading's last word, px (box.css has the gap) */
const HINT_GAP = 8;
const HINT_AIR = 16;
/** The heading and the step bar side by side (box.css .box__head) */
const WIDE = '(min-width: 900px)';

/**
 * The step bar (#25, #27 item 4): two steps, filling and "Your box". It is the way back from "Your box", and shows from the start
 * that the box is sent from a second step. Each step is a pill: its button's name is #27's ("Step 1: Fill it, 7 of 12") and holds
 * the visible label ("1 Fill it") in order; the detail shown beside it (7/12) is aria-hidden and outside the button, its words being
 * in the name; the button's hit area covers the whole pill. "Your box", until reached with a full box, is aria-disabled and shows no
 * detail, but stays focusable and answers: a hover, focus, click or tap shows a small hint, how many pops are still to go ("5 more
 * pops to go", the words the pinned button used to carry), which is its description (aria-describedby) and, on a click, is said in
 * #box-live (`onHint`). The hint can be hovered itself (WCAG 1.4.13): it goes once the pointer has left both the pill and the hint
 * for HINT_LEAVE_MS, and on blur, Escape (wherever focus is) or a tap anywhere else. It opens beside the pills where the heading
 * leaves room, else under them.
 * The hint's open or not is the one bit of state these parts keep: it never changes the box.
 */
export function StepBar(props: { s: State; t: BoxWords; locale: Locale; rise?: Rise; onStep: (step: Step) => void; onHint: (text: string) => void }) {
  const { s, t, locale, rise = '', onStep, onHint } = props;
  const reach = reachableSteps(s.box);
  const hintText = toGoLabel(s.box, t);
  /* why it shows: a pointer over the pill or the hint, or focus or a click (until blur, Escape or a tap elsewhere) */
  const [hover, setHover] = useState(false);
  const [held, setHeld] = useState(false);
  const off = steps.some((step) => !reach.includes(step));
  const shown = off && (hover || held);
  const leaving = useRef(0);
  useEffect(() => () => clearTimeout(leaving.current), []);
  /* Where it shows, worked out as it opens: beside the pills, to their left, where the heading leaves room for it on its line (wide
     screens, the heading and the pills side by side); otherwise on a line of its own under the pills (phones, and wide screens
     where the heading's words reach too close, as in bg up to about 1400px), laid over what is there, so nothing moves. Set on
     the element, not in state: nothing else depends on it. While it shows, and a moment after, scroll anchoring is off, as
     measuring it in either place must never scroll the page. */
  const hint = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = hint.current;
    if (!shown || !el) return;
    // anchoring off and the hint beside before anything is measured: a layout with the hint under the pills, even one only read
    // here, would have the browser scroll to keep the heading still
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
      // the hint's line goes with the next render: anchoring stays off until that layout is done
      window.setTimeout(() => {
        if (!document.querySelector('.box__hint:not([hidden])')) root.removeAttribute('data-box-hint');
      }, 200);
    };
  }, [shown]);
  /* Escape closes it wherever focus is (WCAG 1.4.13: a hover-opened hint too) */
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
  /** A mouse over the pill or the hint; leaving both, the hint goes a moment later */
  const pointer = {
    onPointerEnter: (e: ReactPointerEvent) => {
      if (e.pointerType !== 'mouse') return;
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
              {/* always there, so its room is kept (box.css) and a price arriving moves nothing */}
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

/** The marker after a stand-in price, or a sum that includes one: small, rose, real text (screen readers say it after the price) */
export function SampleMark({ kind, t }: { kind: 'price' | 'total'; t: BoxWords }) {
  return <small className="box__samplemark">{sampleMark(kind, t)}</small>;
}

/** The running price (box-text's tally, the money in the display face), the price flash beside it, and the sample marker under it */
export function Tally({ box, t, locale, flash, full }: { box: Box; t: BoxWords; locale: Locale; flash: Flash; full: boolean }) {
  const { before, price, after, sample } = tallyParts(box, t, locale);
  return (
    <div className={`box__tally${full ? ' box__tally--full' : ''}`}>
      <div className="box__tallyline">
        <p className="box__tallytext">
          {before}
          <b>{price}</b>
          {/* "so far", "box price": one phrase, never split across lines */}
          {after && <span className="box__tallyafter">{after}</span>}
        </p>
        <FlashMark flash={flash} />
      </div>
      {sample && <SampleMark kind="total" t={t} />}
    </div>
  );
}

/** The price flash (#25): aria-hidden, #box-live says the change; a new element per change, so its fade starts again */
function FlashMark({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <span key={flash.key} className={`box__flash${flash.up ? '' : ' box__flash--down'}`} aria-hidden="true">
      {flash.text}
    </span>
  );
}

/** A note's one action: a small framed button, its icon before the words (Undo, Start over, Make it a box of 14) */
export function NoteButton({ icon, children, onClick }: { icon?: IconName; children: string; onClick: () => void }) {
  return (
    <button type="button" className="box__notebtn" onClick={onClick}>
      {icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

/** The box-full note, under the flavour whose + was pressed: take a pop out, or the next size up (two more) */
export function FullNote({ box, t, onSizeUp }: { box: Box; t: BoxWords; onSizeUp: () => void }) {
  const next = nextSize(box.size);
  return (
    <p className="box__note box__note--full" data-note="full">
      <span>{boxFullNote(box, t)}</span>
      {next && <NoteButton onClick={onSizeUp}>{sizeUpButton(next, t)}</NoteButton>}
    </p>
  );
}

/**
 * An undo note (#27 item 13; ruling 11) for a size change or "Start over": its text and Undo, untimed. In the builder's one note
 * slot (BoxBuilder.tsx boxNote): under the box size slider while filling, at the top of the right-hand column on "Your box".
 */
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
  /** What of the fill step is active now (lib/box activeControls), worked out once by StepFill */
  active: ActiveControls;
  /** The section open (closed on every load), and "Fill with…"'s chooser open */
  expanded: boolean;
  open: boolean;
  /** The pop shape Fill and Mix use, and its choice */
  shape: PopShape;
  onShape: (shape: PopShape) => void;
  /** The box was just cleared: the bin's place holds Undo until the box changes again, with what Clear did under the header */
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
 * The box's tools (#25, #27 item 5), a section under the flavours, closed on every load (the owner: it took room the flavours need).
 * - Its header: "Fill and mix with" and a chevron, one disclosure button (aria-expanded, aria-controls) that opens and closes the
 *   section without moving focus; and at its right, always there, the bin: an icon alone, named and titled "Empty the box", which
 *   empties it. Clear has nothing left to do then, so its place becomes Undo, the same button with its icon and word (focus stays put),
 *   until the box changes again; the quiet line of what Clear did sits under the header.
 * - Inside: the pop shape the tools fill and mix with, the cake pop unless changed, in one small row of three (native radios, so
 *   arrows move the choice and a screen reader says "Cake pop, 1 of 3"; the group named by the header's title), each its shape's
 *   picture in the neutral coating (no flavour is chosen there) beside its name, the three pictures to one scale on one baseline
 *   (#51 item 2). Under it "Fill with…" and "Mix evenly", two framed buttons with their icons and words, each named by its word (Mix
 *   by its fuller name where its word is shortened to fit, as in bg). "Fill with…" is a disclosure: its chooser, labelled with the
 *   count and the pop shape ("Fill the last 5 with cake pops"), follows it in the reading and Tab order, and the stylesheet shows it
 *   under the row. Escape, on the chooser or its button, closes it.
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
      {/* what Clear did, once, quietly, under the header: the bin beside it reads Undo now */}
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
  /** The pops going in: in the strip they only fade in (0.15 s), with no drop and no stagger */
  drops: Drops;
  flash: Flash;
  full: boolean;
  /** The box-full note's copy, only while the note itself is out of sight */
  note: string | null;
  stripRef: RefObject<HTMLDivElement | null>;
  onTap: () => void;
}

/** The strip's tally: "14/14" and the money, words dropped so it stays on one line in either language (the big tally says them) */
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

/** The phone's pinned strip: a small copy of the box, the count and the price. aria-hidden with nothing focusable (#27 item 15). */
export function Strip({ box, t, locale, shown, drops, flash, full, note, stripRef, onTap }: StripProps) {
  return (
    <div className="box__strip" aria-hidden="true" data-shown={shown ? '' : undefined} ref={stripRef} onClick={onTap}>
      <div className="box__stripin">
        {/* no per-slot size at this scale: a pop a touch larger than its hole shows a pale ring round it */}
        <BoxPicture size={box.size} slots={box.slots} drops={drops} flat className="box__strippic" />
        <StripTally box={box} t={t} locale={locale} flash={flash} full={full} />
      </div>
      {note && <p className="box__stripnote">{note}</p>}
    </div>
  );
}

/**
 * "Your box": the day and the way to get it, both optional (lib/handover.ts). The date is the phone's own picker, from the first day
 * the box can be ready, with "Order at least 5 days ahead" under it, or why the day picked can't be it (the message then leaves the
 * date blank). The way is two toggle buttons, so a second press takes it back; with only one way there is nothing to choose.
 */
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
