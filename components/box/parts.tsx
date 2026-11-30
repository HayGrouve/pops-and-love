/* eslint-disable @next/next/no-img-element -- small decorative pop discs from lib/box-art.ts; see components/BoxPicture.tsx */
import type { CSSProperties, KeyboardEvent, RefObject } from 'react';
import { flavourIds, type FlavourId } from '@/dictionaries';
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
import { popSizes, type PopSize } from '@/lib/pop-size';
import { popSrc } from '@/lib/box-art';
import {
  boxFullNote,
  fillLastLabel,
  popSizeName,
  sampleMark,
  sizeName,
  sizeUpButton,
  stepBarDetail,
  stripTally,
  stepBarName,
  tallyParts,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { BoxPicture } from '../BoxPicture';
import { Icon, type IconName } from '../Icon';
import type { Rise } from './hooks';
import type { Drops } from './motion';
import type { Note, State } from './state';
import { SegMark, useShapeVariant } from './proto-shapes';

/* The builder's pieces (components/BoxBuilder.tsx): plain components, no state of their own. */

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
        <span className="box__sizervalue" aria-hidden="true">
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

/**
 * The step bar (#25, #27 item 4): two steps, filling and "Your box". It is the way back from "Your box", and shows from the start
 * that the box is sent from a second step. Each step is a pill: its button's name is #27's ("Step 1: Fill it, 7 of 12") and holds
 * the visible label ("1 Fill it") in order; the detail shown beside it (7/12) is aria-hidden and outside the button, its words being
 * in the name; the button's hit area covers the whole pill. "Your box", until reached with a full box, is aria-disabled and shows no
 * detail.
 */
export function StepBar({ s, t, locale, rise = '', onStep }: { s: State; t: BoxWords; locale: Locale; rise?: Rise; onStep: (step: Step) => void }) {
  const reach = reachableSteps(s.box);
  return (
    <nav className={`box__steps${rise}`} aria-label={t.box.steps.aria}>
      <ol role="list">
        {steps.map((step, i) => {
          const ok = reach.includes(step);
          const detail = ok ? stepBarDetail(step, s.box, locale) : null;
          return (
            <li key={step} className={`${s.step === step ? 'is-current' : ''}${ok ? '' : ' is-off'}`}>
              <button
                type="button"
                aria-current={s.step === step ? 'step' : undefined}
                aria-disabled={ok ? undefined : 'true'}
                aria-label={stepBarName(step, s.box, t, locale)}
                onClick={() => ok && onStep(step)}
              >
                <b>{i + 1}</b> <span>{t.box.steps.labels[i]}</span>
              </button>
              {/* always there, so its room is kept (box.css) and a price arriving moves nothing */}
              <small aria-hidden="true">{detail}</small>
            </li>
          );
        })}
      </ol>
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
  open: boolean;
  /** The pop size Fill and Mix use, and its choice */
  size: PopSize;
  onSize: (size: PopSize) => void;
  /** The box was just cleared: the bin's place holds Undo until the box changes again */
  canUndo: boolean;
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
 * The box's tools (#25, #27 item 5). First the pop size they fill and mix with, Classic unless changed, shown and chosen in one
 * small row of three (native radios, so arrows move the choice and a screen reader says "Classic, 2 of 3"). Under it, on the same
 * three columns: "Fill with…", "Mix evenly" and "Clear", each a framed button with its icon and its word, named by its word (Mix by
 * its fuller name where its word is shortened to fit, as in bg). "Fill with…" is a disclosure: its chooser, labelled with the count
 * and the pop size ("Fill the last 5 with Classic"), follows it in the reading and Tab order, and the stylesheet shows it under the
 * row. Escape, on the chooser or its button, closes it. Clear empties the box, so Clear has nothing left to do; its place becomes
 * Undo, the same button (focus stays put), until the box changes again.
 */
export function Shortcuts(props: ShortcutsProps) {
  const { box, t, active, open, size, onSize, canUndo, onToggle, onClose, onFill, onMix, onClear, onUndo, fillRef, clearRef } = props;
  const shown = open && active.fillRest;
  const escape = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && shown) {
      e.preventDefault();
      onClose();
    }
  };
  const tool = canUndo ? t.box.undo : t.box.shortcuts.clear;
  const variant = useShapeVariant();
  return (
    <>
      <fieldset className={`box__fillsize proto-fill--${variant}`}>
        <legend>{t.box.shortcuts.size}</legend>
        <div className="box__segs">
          {popSizes.map((option) => (
            <label key={option} className="box__seg">
              <input
                type="radio"
                name="box-shortcut-size"
                value={option}
                checked={size === option}
                onChange={() => onSize(option)}
              />
              <span>
                {/* PROTOTYPE (#51): the shape's mark on the choice too */}
                <i className="proto-segmark" aria-hidden="true">
                  <SegMark variant={variant} size={option} />
                </i>
                <em>{popSizeName(option, t)}</em>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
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
          <span id="box-chooser-label">{fillLastLabel(box, size, t)}</span>
          {flavourIds.map((flavour) => (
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
        <button
          type="button"
          className={`box__ghost box__tool box__clear${canUndo ? ' box__tool--undo' : ''}`}
          ref={clearRef}
          aria-disabled={canUndo || active.clear ? undefined : 'true'}
          onClick={canUndo ? onUndo : onClear}
        >
          <Icon name={canUndo ? 'undo' : 'trash'} />
          {tool}
        </button>
      </div>
    </>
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
