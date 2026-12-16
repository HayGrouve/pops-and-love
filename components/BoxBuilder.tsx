'use client';

/*
 * Create your box: the builder (#25 flow C, #27, #24, #29, the build spec #33, and the box-size rework). Two steps in one section:
 * fill the box, where the section opens on an empty box of 6 (a slider sets the box size, any even number from 6 to 24; a tap on a
 * flavour shows its three pop shapes, each with a − count + stepper; the box beside the flavours on wide screens, stacked on phones
 * with a pinned strip and button), and "Your box", with its box summary and the ways to send it.
 *
 * Runs in the browser only: components/BoxLoader.tsx fetches it after the first screen and puts it in the place of the server's
 * fallback (box/BoxFallback.tsx). It opens on the fill step, then restores a saved box (#29) without moving the page.
 *
 * How it changes: every action works out the next state with lib/box (pure), then commit() renders it at once (flushSync), saves
 * it, moves focus where #27 says and sends one message to the polite live region #box-live. Taps never wait on anything.
 * Motion (#30, slice 5; components/box/motion.ts) only decorates: commit() works out which pops drop in (and their stagger), copies
 * the pops that leave so they can lift out, copies the old box for a size change's crossfade, and sends every step change through
 * the View Transition swap, whose update callback renders the latest state, moves focus and makes any scroll in the same task.
 * The pieces: components/box/ (state, hooks, parts, steps), lib/box (rules), lib/box-text (words), lib/box-storage (the record).
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { FlavourId } from '@/dictionaries';
import {
  addPop,
  boxSizes,
  canGoTo,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  isEmpty,
  isFull,
  mixRest,
  popCounts,
  sizeUpAndAdd,
  stepForBox,
  takeOutPop,
  takeOutSlot,
  type Box,
  type BoxSize,
  type Step,
} from '@/lib/box';
import { boxFiles } from '@/lib/box-art';
import { clearSavedBox, saveBox, storedChange, type RestoredBox } from '@/lib/box-storage';
import {
  boxFullMessage,
  clearNote,
  dateNote,
  didntOpenNote,
  fillRestMessage,
  mixRestMessage,
  popMessage,
  priceFlash,
  priceNoteText,
  restoredLine,
  sizeDownMessage,
  sizeDownNote,
  sizeUpMessage,
  stepHeading,
  undoMessage,
  type BoxWords,
} from '@/lib/box-text';
import { noHandover, todayIn, type Handover, type HandoverRules } from '@/lib/handover';
import type { Locale } from '@/lib/i18n';
import type { PopShape } from '@/lib/pop-shape';
import { storage, useAnnouncer, useComeBack, usePreloadPops, useRise, useSavedBox, useSend, useStrip } from './box/hooks';
import { DropLayers, planMotion, reducedMotion, StepSwap } from './box/motion';
import { NoteButton, StepBar, UndoNote } from './box/parts';
import { slotChange, start, summaryOf, type State } from './box/state';
import { StepDone, StepFill } from './box/Steps';
import './box/box.css';

/** One box size's picture and its pops' shadow and lip, fetched as "Make it a box of 14" is pressed, so the pop it puts in drops
    with its shadow and lip */
function preloadBox(size: BoxSize) {
  for (const src of boxFiles(size)) new Image().src = src;
}

/** Every size's box picture and its pops' shadow and lip (about 25 KB a picture), fetched once, as the slider is about to be used
    (focus or a pointer down), so a first fast drag on a slow network never shows pops without their tray */
let warmed = false;
function preloadAllSizes() {
  if (warmed) return;
  warmed = true;
  for (const size of boxSizes) for (const src of boxFiles(size)) new Image().src = src;
}

interface CommitOptions {
  /** The box itself changed (a pop in or out, a size change): restarts the saved box's clock */
  changed?: boolean;
  /** The saved box's last change, when an Undo puts back a box with its own time ("Start over") */
  at?: number | null;
  /** What #box-live says */
  say?: string | null;
  /** Where focus goes: the step's heading (and the section into view), or an element */
  focus?: 'heading' | HTMLElement | null;
  /** A change from another tab: not saved back, not announced, no flash */
  remote?: boolean;
  /** The box the price flash counts from, when not the one just before (a slider drag: the box before it began) */
  flashFrom?: Box;
}

export interface BoxBuilderProps {
  locale: Locale;
  t: BoxWords;
  /** What the owners' facts allow for the day (worked out on the server, components/BoxSection.tsx) */
  handoverRules: HandoverRules;
}

export function BoxBuilder({ locale, t, handoverRules }: BoxBuilderProps) {
  const [state, setState] = useState<State>(start);
  const ref = useRef<State>(start);
  const announce = useAnnouncer();
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  const fillButton = useRef<HTMLButtonElement>(null);
  const plus = useRef<Partial<Record<`${FlavourId}:${PopShape}`, HTMLButtonElement | null>>>({});
  /** state.change's key: counted here, not from the last change, so it never repeats (slice 5 keys motion on it) */
  const changes = useRef(0);
  const steps = useRef<StepSwap | null>(null);
  const layers = useRef<DropLayers | null>(null);
  useEffect(() => () => layers.current?.release(), []);
  const priceNote = priceNoteText(t);
  const setPlus = useCallback((flavour: FlavourId, shape: PopShape, button: HTMLButtonElement | null) => {
    plus.current[`${flavour}:${shape}`] = button;
  }, []);
  const slider = () => sizer.current?.querySelector<HTMLInputElement>('input[type=range]') ?? null;

  /** Renders the next state at once, saves it, moves focus and speaks (see the top of the file); motion is laid over it after */
  const commit = useCallback(
    (next: State, options: CommitOptions = {}) => {
      const before = ref.current;
      next = { ...next, today: todayIn() };
      if (next.box !== before.box) {
        // the flash says what a change cost; none from another tab, and none as the box empties (it shows the cake pop range then)
        const price = options.remote || isEmpty(next.box) ? null : priceFlash(options.flashFrom ?? before.box, next.box, t, locale);
        const flash = price && { ...price, key: (before.flash?.key ?? 0) + 1 };
        next = { ...next, flash, change: slotChange(before.box, next.box, (changes.current += 1)) };
      } else if (next.step !== before.step) next = { ...next, flash: null };

      /* What moves (#30, components/box/motion.ts): worked out before the render, played after it */
      const stepChange = next.step !== before.step;
      const motion = planMotion(before, next, {
        remote: !!options.remote,
        root: root.current,
        stage: stage.current,
        layers: () => (layers.current ??= new DropLayers()),
      });
      next = { ...next, drops: motion.drops, entry: motion.entry };
      ref.current = next;

      const render = () => flushSync(() => setState(ref.current));
      const focus = () => {
        if (options.focus === 'heading') {
          heading.current?.focus({ preventScroll: true });
          // only when the heading has gone up off the screen (a long scroll on a phone): it comes back down, just under the top
          const section = root.current?.closest('section');
          if (section && (heading.current?.getBoundingClientRect().top ?? 0) < 0)
            section.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' });
        } else if (options.focus) options.focus.focus();
      };
      if (stepChange) {
        steps.current ??= new StepSwap(() => heading.current);
        steps.current.swap(
          root.current,
          () => {
            render();
            focus();
          },
          motion.morph,
        );
      } else {
        render();
        motion.play();
        focus();
      }

      if (!options.remote && (next.box !== before.box || next.furthest !== before.furthest || next.handover !== before.handover)) {
        const store = storage();
        const saved = { box: next.box, furthest: next.furthest, handover: next.handover };
        if (store) saveBox(store, saved, { now: options.at ?? Date.now(), changed: !!options.changed });
      }
      // a commit that says something, or says nothing on purpose (null: a change that leaves nothing to say), replaces whatever was
      // about to be said, so a quick ArrowLeft then ArrowRight never speaks the note the first press would have
      if ('say' in options && !options.remote) announce(options.say ?? '');
    },
    [announce, locale, t],
  );

  /* -- The saved box: restored as it mounts, quietly, on its step (#29); other tabs followed, silently -- */
  useSavedBox(
    (saved: RestoredBox) => {
      const line = restoredLine(saved, t, locale);
      const next: State = { ...start, box: saved.box, step: saved.step, furthest: saved.furthest, handover: saved.handover, today: todayIn(), restored: line };
      // a return, not an action: it appears as it was, with no drop and no settle (the section's own reveal is all that moves)
      ref.current = next;
      setState(next);
      announce(line);
    },
    (saved: RestoredBox | null) => {
      const s = ref.current;
      const box = saved ? saved.box : emptyBox(s.box.size);
      const furthest = saved ? saved.furthest : s.furthest;
      const handover = saved ? saved.handover : noHandover;
      const step = stepForBox(box, furthest, s.step);
      commit(
        { ...s, box, furthest, handover, step, note: null, resizedFrom: null, chooser: false, said: null, restored: null },
        { remote: true },
      );
    },
  );

  usePreloadPops(root);
  const rise = useRise(root);

  const fullNote = state.note?.kind === 'full' ? state.note.pop : null;
  const strip = useStrip(state.step === 'fill', fullNote, { stage, panel, strip: stripRef });

  const sending = useSend();

  /* -- Actions -- */

  /** A box change: notes go (#27 items 12, 13; #29 item 11) */
  const changed = (s: State, box: State['box']): State => ({
    ...s,
    box,
    note: null,
    resizedFrom: null,
    restored: null,
    chooser: false,
    said: null,
  });

  /** A tap on a flavour: its pop shapes show, any other flavour's hide; a tap on the open one hides them. The box-full note goes. */
  function toggleFlavour(flavour: FlavourId) {
    const s = ref.current;
    const note = s.note?.kind === 'full' ? null : s.note;
    commit({ ...s, open: s.open === flavour ? null : flavour, note, chooser: false });
  }

  function add(flavour: FlavourId, shape: PopShape) {
    const s = ref.current;
    const result = addPop(s.box, flavour, shape);
    if (result.full) {
      commit({ ...s, note: { kind: 'full', pop: { flavour, shape } }, chooser: false }, { say: boxFullMessage(s.box, t) });
      return;
    }
    commit(changed(s, result.box), { changed: true, say: popMessage(result.box, { flavour, shape }, t, locale) });
  }

  function takeOut(flavour: FlavourId, shape: PopShape) {
    const s = ref.current;
    if (popCounts(s.box)[flavour][shape] === 0) return;
    const box = takeOutPop(s.box, flavour, shape);
    commit(changed(s, box), { changed: true, say: popMessage(box, { flavour, shape }, t, locale) });
  }

  function tapSlot(slot: number) {
    const s = ref.current;
    const pop = s.box.slots[slot];
    if (!pop) return;
    const box = takeOutSlot(s.box, slot);
    commit(changed(s, box), { changed: true, say: popMessage(box, pop, t, locale) });
  }

  /** The box-full note's "Make it a box of 14": two more slots, every pop kept, and the pop that didn't fit goes in */
  function sizeUp() {
    const s = ref.current;
    if (s.note?.kind !== 'full') return;
    const { pop } = s.note;
    const box = sizeUpAndAdd(s.box, pop.flavour, pop.shape);
    if (!box) return;
    preloadBox(box.size);
    commit(changed(s, box), {
      changed: true,
      say: sizeUpMessage(box, pop, t, locale),
      focus: plus.current[`${pop.flavour}:${pop.shape}`],
    });
  }

  /**
   * The slider: a new box size, worked out from the box as it was before the slider started moving (State `resizedFrom`), so
   * dragging down and back up puts back the pops the way down took out. Going smaller than the pops in it takes out the newest, with
   * the undo note under the slider, which says so (and #box-live, once the slider rests); its Undo goes back to that box. Focus stays
   * on the slider; the slider says its own value (aria-valuetext).
   */
  function resize(size: BoxSize) {
    const s = ref.current;
    if (size === s.box.size) return;
    const base = s.resizedFrom ?? s.box;
    const change = changeSize(base, size);
    const text = sizeDownNote(change.removed, t);
    commit(
      { ...changed(s, change.box), resizedFrom: base, note: text ? { kind: 'size', text, undo: base } : null },
      // the flash counts from where the drag began; #box-live says the fuller words (or nothing, ending a note about to be said)
      { changed: true, say: sizeDownMessage(size, change.removed, t), flashFrom: base },
    );
  }

  function toggleChooser() {
    const s = ref.current;
    if (isFull(s.box)) return;
    commit({ ...s, chooser: !s.chooser });
  }

  /** "Fill and mix with": open or closed, focus staying on its header; its chooser closes with it */
  function toggleTools() {
    const s = ref.current;
    commit({ ...s, tools: !s.tools, chooser: false });
  }

  function closeChooser() {
    commit({ ...ref.current, chooser: false }, { focus: fillButton.current });
  }

  /** The shortcuts' pop shape choice (the cake pop until changed) */
  function chooseShortcutShape(shape: PopShape) {
    commit({ ...ref.current, shortcutShape: shape });
  }

  /** "Fill the rest with…" a flavour, in the shortcuts' pop shape */
  function fill(flavour: FlavourId) {
    const s = ref.current;
    if (isFull(s.box)) return;
    const shape = s.shortcutShape;
    const box = fillRest(s.box, flavour, shape);
    commit(changed(s, box), {
      changed: true,
      say: fillRestMessage(s.box, box, { flavour, shape }, t, locale),
      focus: fillButton.current,
    });
  }

  function mix() {
    const s = ref.current;
    if (isFull(s.box)) return;
    const box = mixRest(s.box, s.shortcutShape);
    commit(changed(s, box), { changed: true, say: mixRestMessage(s.box, box, t, locale) });
  }

  function clear() {
    const s = ref.current;
    if (isEmpty(s.box)) return;
    const text = clearNote(s.box, t) ?? '';
    const box = clearBox(s.box);
    commit({ ...changed(s, box), note: { kind: 'clear', text, undo: s.box } }, { changed: true, say: text });
  }

  function undo() {
    const s = ref.current;
    const note = s.note;
    if (!note || note.kind === 'full') return;
    if (note.kind === 'start-over') {
      const { box, step, furthest, handover, changed: at } = note.undo;
      commit(
        { ...s, box, step, furthest, handover, note: null, resizedFrom: null },
        { changed: true, at, say: undoMessage('start-over', box, t, locale), focus: 'heading' },
      );
      return;
    }
    const kind = note.kind;
    commit(changed(s, note.undo), {
      changed: true,
      say: undoMessage(kind, note.undo, t, locale),
      // the Undo button goes with its note: focus goes back to what made the change
      focus: kind === 'clear' ? clearButton.current : slider(),
    });
  }

  /** The step bar and "See your box": filling, or "Your box" for a full box */
  function goTo(step: Step) {
    const s = ref.current;
    if (step === s.step || !canGoTo(s.box, step)) return;
    sending.cancel();
    commit(
      {
        ...s,
        step,
        furthest: step === 'done' ? 'done' : s.furthest,
        note: null,
        resizedFrom: null,
        restored: null,
        chooser: false,
        said: null,
      },
      // nothing to say: the heading takes focus and says where we are; and what was said on the last step goes with it
      { focus: 'heading', say: null },
    );
  }

  /** The restored line's "Start over": an empty box of 6 to fill, with Undo */
  function startOver() {
    const s = ref.current;
    const store = storage();
    const at = store && storedChange(store);
    if (store) clearSavedBox(store);
    sending.cancel();
    const text = t.box.live.startedOver;
    commit(
      { ...start, note: { kind: 'start-over', text, undo: { box: s.box, step: s.step, furthest: s.furthest, handover: s.handover, changed: at } } },
      { say: text, focus: 'heading' },
    );
  }

  /* -- "Your box": the day (lib/handover.ts), saved with the box without restarting its clock -- */

  function changeHandover(handover: Handover) {
    const s = ref.current;
    // a date that can't be the day is said as it is picked; anything else the native control says itself
    const before = noteNow(s);
    const note = noteNow({ handover, today: todayIn() });
    commit({ ...s, handover, said: null }, note !== before ? { say: note } : {});
  }
  const noteNow = ({ handover, today }: Pick<State, 'handover' | 'today'>) => dateNote({ handover, rules: handoverRules, today }, t, locale);

  /** A page left open past midnight: whether the day picked, fine on the screen, has become too soon */
  function dayGone(): boolean {
    const s = ref.current;
    return noteNow(s) === null && noteNow({ handover: s.handover, today: todayIn() }) !== null;
  }
  useComeBack(() => {
    const s = ref.current;
    if (s.step !== 'done' || s.today === todayIn()) return;
    // the date's own note says it, before anything is pressed
    commit(s, dayGone() ? { say: noteNow({ handover: s.handover, today: todayIn() }) } : {});
  });
  const pickDate = (date: string | null) => changeHandover({ ...ref.current.handover, date });

  /* -- "Your box": sending (#24, #27). Nothing here changes the box or its saved record. -- */

  function say(text: string, help: string | null = null) {
    commit({ ...ref.current, said: { text, help } }, { say: help ? `${text} ${help}` : text });
  }

  /** Both ways of copying failed: the summary is selected and focused, so Ctrl+C or the phone's Copy menu works at once */
  function selectSummary() {
    const block = summary.current;
    if (block) {
      const fold = block.closest('details');
      if (fold) fold.open = true;
      block.focus();
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
  }

  /** Before a message leaves: a day that went too soon while the page was open is said once instead, as the message would leave it out */
  function ready(): boolean {
    if (!dayGone()) {
      // the next press goes through, and WhatsApp says nothing of its own: the stop's note must not stay and ask for another press
      const s = ref.current;
      if (s.said?.text === t.box.finish.dayGone) commit({ ...s, said: null }, {});
      return true;
    }
    sending.cancel();
    say(t.box.finish.dayGone);
    return false;
  }

  const summaryNow = () => summaryOf(ref.current, handoverRules, t, locale);

  async function send() {
    if (!ready()) return;
    const text = summaryNow();
    if (!text) return;
    await sending.send(text, (ok) => {
      if (!ok) selectSummary();
      say(ok ? t.box.finish.copiedSend : t.box.finish.notCopiedSend, didntOpenNote(t, locale));
    });
  }

  async function copy() {
    if (!ready()) return;
    const text = summaryNow();
    if (!text) return;
    await sending.copy(text, (ok) => {
      if (!ok) selectSummary();
      say(ok ? t.box.finish.copied : t.box.finish.copyFailed);
    });
  }

  /* -- Rendering -- */

  const s = state;
  const title = stepHeading(s.step, s.box, t);
  /* The one note about the whole box: the restored line, or the undo note of a size change or "Start over". While filling, under
     the slider (so a note that comes as the slider moves never moves the slider); on "Your box", at the top of the right-hand
     column, so the box beside it never moves when it comes or goes. */
  const boxNote = s.restored ? (
    <p className={`box__note box__note--restored${rise}`} data-note="restored">
      <span>{s.restored}</span>
      <NoteButton icon="retry" onClick={startOver}>
        {t.box.startOver}
      </NoteButton>
    </p>
  ) : s.note && (s.note.kind === 'size' || s.note.kind === 'start-over') ? (
    <UndoNote note={s.note} t={t} onUndo={undo} />
  ) : null;

  return (
    <div className="box__in" ref={root} data-step={s.step}>
      <div className="box__head">
        <StepBar s={s} t={t} locale={locale} rise={rise} onStep={goTo} onHint={(text) => commit(ref.current, { say: text })} />
        <h2 id="box-title" tabIndex={-1} ref={heading} className={rise.trim() || undefined} data-rise="">
          {title}
        </h2>
      </div>
      {s.step === 'fill' && (
        <StepFill
          s={s}
          t={t}
          locale={locale}
          priceNote={priceNote}
          strip={strip}
          note={boxNote}
          rise={rise}
          drops={s.drops}
          stageRef={stage}
          panelRef={panel}
          stripRef={stripRef}
          fillRef={fillButton}
          clearRef={clearButton}
          sizeRef={sizer}
          plusRef={setPlus}
          on={{
            size: resize,
            warm: preloadAllSizes,
            toggleFlavour,
            shortcutShape: chooseShortcutShape,
            add,
            takeOut,
            tapSlot,
            sizeUp,
            toggleChooser,
            toggleTools,
            closeChooser,
            fill,
            mix,
            clear,
            undo,
            seeYourBox: () => goTo('done'),
            stripTap: () => {
              const behavior = reducedMotion() ? 'instant' : 'smooth';
              // the strip carrying the box-full note's words (the note itself out of sight): the tap brings the note back
              const away = strip.noteAway && panel.current?.querySelector<HTMLElement>('.box__note--full');
              if (away) away.scrollIntoView({ block: 'center', behavior });
              else stage.current?.scrollIntoView({ block: 'start', behavior });
            },
          }}
        />
      )}
      {s.step === 'done' && (
        <StepDone
          s={s}
          t={t}
          locale={locale}
          priceNote={priceNote}
          summaryRef={summary}
          note={boxNote}
          rise={rise}
          present={s.entry}
          handoverRules={handoverRules}
          on={{ send, copy, ready, date: pickDate }}
        />
      )}
    </div>
  );
}
