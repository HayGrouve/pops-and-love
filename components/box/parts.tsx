/* eslint-disable @next/next/no-img-element -- small decorative pop discs from lib/box-art.ts; see components/BoxPicture.tsx */
import type { KeyboardEvent, RefObject } from 'react';
import { flavourIds, type FlavourId } from '@/dictionaries';
import { activeControls, nextSize, reachableSteps, type Box, type BoxSize, type Step } from '@/lib/box';
import { popSrc } from '@/lib/box-art';
import {
  boxFullNote,
  fillLastLabel,
  sizeCard,
  sizeUpButton,
  stepBarDetail,
  stepBarName,
  tallyParts,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { BoxPicture, BoxThumb } from '../BoxPicture';
import type { Rise } from './hooks';
import type { Drops } from './motion';
import type { Note, State } from './state';

/* The builder's pieces (components/BoxBuilder.tsx): plain components, no state of their own. */

/**
 * A size card's face: the empty box to scale, its name and from-price, and the "Your box" tag on the current size. The button's
 * name is the card's text, "Box of 12, from €30.00" (#27 item 1): the commas are there for it, unseen but inline (an out-of-flow
 * hidden span would add a space before them). The tag comes last in the name and straddles the card's top border, out of the flow,
 * so it moves nothing.
 */
export function SizeCardBody({ size, t, locale, current }: { size: BoxSize; t: BoxWords; locale: Locale; current?: boolean }) {
  const card = sizeCard(size, t, locale);
  return (
    <>
      <span className="box__thumb">
        <BoxThumb size={size} />
      </span>
      <span className="box__cardtext">
        <span className="box__cardname">
          {card.name}
          <span className="box__comma">,</span>
        </span>{' '}
        <span className="box__cardprice">
          {card.price}
          {current && <span className="box__comma">,</span>}
        </span>
      </span>
      {current && (
        <>
          {' '}
          <span className="box__tag">{t.box.yourBoxTag}</span>
        </>
      )}
    </>
  );
}

/**
 * The step bar (#25, #27 item 4). Each step is a pill: its button's name is #27's ("Step 2: Fill it, 7 of 12") and holds the visible
 * label ("2 Fill it") in order; the detail shown beside it (7/12) is aria-hidden and outside the button, its words being in the
 * name; the button's hit area covers the whole pill. Unreached steps are aria-disabled and show no detail.
 */
export function StepBar({ s, t, locale, rise = '', onStep }: { s: State; t: BoxWords; locale: Locale; rise?: Rise; onStep: (step: Step) => void }) {
  const reach = reachableSteps(s.box, s.furthest);
  return (
    <nav className={`box__steps${rise}`} aria-label={t.box.steps.aria}>
      <ol role="list">
        {([1, 2, 3] as const).map((step) => {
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
                <b>{step}</b> <span>{t.box.steps.labels[step - 1]}</span>
              </button>
              {detail && <small aria-hidden="true">{detail}</small>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type Flash = State['flash'];

/** The running price (box-text's tally, the money in the display face), and the price flash beside it */
export function Tally({ box, t, locale, flash, full }: { box: Box; t: BoxWords; locale: Locale; flash: Flash; full: boolean }) {
  const { before, price, after } = tallyParts(box, t, locale);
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

export function FullNote({ box, flavour, t, onSizeUp }: { box: Box; flavour: FlavourId; t: BoxWords; onSizeUp: () => void }) {
  const next = nextSize(box.size);
  return (
    <p className="box__note box__note--full" data-note="full">
      <span>{boxFullNote(box, flavour, t)}</span>
      {next && (
        <button type="button" className="box__textbtn" onClick={onSizeUp}>
          {sizeUpButton(next, t)}
        </button>
      )}
    </p>
  );
}

/** An undo note (#27 item 13; ruling 11): its text and Undo, untimed */
export function UndoNote({ note, t, onUndo }: { note: Exclude<Note, { kind: 'full' }>; t: BoxWords; onUndo: () => void }) {
  return (
    <p className="box__note" data-note={note.kind}>
      <span>{note.text}</span>
      <button type="button" className="box__textbtn" onClick={onUndo}>
        {t.box.undo}
      </button>
    </p>
  );
}

interface ShortcutsProps {
  box: Box;
  t: BoxWords;
  open: boolean;
  onToggle: () => void;
  onClose: () => void;
  onFill: (flavour: FlavourId) => void;
  onMix: () => void;
  onClear: () => void;
  fillRef: RefObject<HTMLButtonElement | null>;
  clearRef: RefObject<HTMLButtonElement | null>;
}

/**
 * The three shortcuts (#25, #27 item 5). "Fill the rest with…" is a disclosure: its chooser follows it in the reading and Tab order,
 * and the stylesheet shows it under the row. Escape, on the chooser or its button, closes it. Clear is a text button at the row's end.
 */
export function Shortcuts({ box, t, open, onToggle, onClose, onFill, onMix, onClear, fillRef, clearRef }: ShortcutsProps) {
  const active = activeControls(box);
  const shown = open && active.fillRest;
  const escape = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && shown) {
      e.preventDefault();
      onClose();
    }
  };
  return (
    <div className="box__shortcuts">
      <button
        type="button"
        className="box__ghost"
        ref={fillRef}
        aria-expanded={shown}
        aria-controls="box-chooser"
        aria-disabled={active.fillRest ? undefined : 'true'}
        onClick={onToggle}
        onKeyDown={escape}
      >
        {t.box.shortcuts.fillRest}
      </button>
      <div className="box__chooser" id="box-chooser" role="group" aria-labelledby="box-chooser-label" hidden={!shown} onKeyDown={escape}>
        <span id="box-chooser-label">{fillLastLabel(box, t)}</span>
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
      <button type="button" className="box__ghost" aria-disabled={active.mixRest ? undefined : 'true'} onClick={onMix}>
        {t.box.shortcuts.mixRest}
      </button>
      <button
        type="button"
        className="box__textbtn box__clear"
        ref={clearRef}
        aria-disabled={active.clear ? undefined : 'true'}
        onClick={onClear}
      >
        {t.box.shortcuts.clear}
      </button>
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

/** The phone's pinned strip: a small copy of the box, the count and the price. aria-hidden with nothing focusable (#27 item 15). */
export function Strip({ box, t, locale, shown, drops, flash, full, note, stripRef, onTap }: StripProps) {
  return (
    <div className="box__strip" aria-hidden="true" data-shown={shown ? '' : undefined} ref={stripRef} onClick={onTap}>
      <div className="box__stripin">
        {/* no per-slot size at this scale: a pop a touch larger than its hole shows a pale ring round it */}
        <BoxPicture size={box.size} slots={box.slots} drops={drops} flat className="box__strippic" />
        <Tally box={box} t={t} locale={locale} flash={flash} full={full} />
      </div>
      {note && <p className="box__stripnote">{note}</p>}
    </div>
  );
}
