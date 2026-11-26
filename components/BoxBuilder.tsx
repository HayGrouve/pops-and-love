'use client';

/*
 * Create your box: the builder (#25 flow C, #27, #24, #29 and the build spec #33). Three steps in one section: choose the box size,
 * fill it (the box beside the flavour rows on wide screens; stacked on phones with a pinned strip and button), and your box, with
 * its box summary and the ways to send it.
 *
 * Server-rendered as the no-script version (the heading, the three sizes as plain text, "Turn on JavaScript…"); once hydrated it
 * swaps in the live step 1, then restores a saved box (#29) without moving the page. The hidden build (production before the
 * prices are confirmed) never ships this file: next.config.ts swaps in BoxBuilderHidden.tsx.
 *
 * How it changes: every action works out the next state with lib/box (pure), then commit() renders it at once (flushSync), saves
 * it, moves focus where #27 says and sends one message to the polite live region #box-live. Taps never wait on anything.
 * Motion (#30, slice 5; components/box/motion.ts) only decorates: commit() works out which pops drop in (and their stagger), copies
 * the pops that leave so they can lift out, copies the old box for a size change's crossfade, and sends every step change through
 * the View Transition swap, whose update callback renders the latest state, moves focus and makes any scroll in the same task.
 * The pieces: components/box/ (state, hooks, parts, steps), lib/box (rules), lib/box-text (words), lib/box-storage (the record).
 */

import { useCallback, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { FlavourId } from '@/dictionaries';
import {
  addPop,
  canGoTo,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  flavourCounts,
  isEmpty,
  isFull,
  mixRest,
  sizeUpAndAdd,
  stepForBox,
  takeOutFlavour,
  takeOutSlot,
  type Box,
  type BoxSize,
  type Step,
} from '@/lib/box';
import { boxArt } from '@/lib/box-art';
import { clearSavedBox, saveBox, storedChange, type RestoredBox } from '@/lib/box-storage';
import {
  boxFullNote,
  boxSummary,
  clearNote,
  didntOpenNote,
  fillRestMessage,
  mixRestMessage,
  offMenuLine,
  popMessage,
  priceFlash,
  priceNoteText,
  sizeDownNote,
  sizeUpMessage,
  stepHeading,
  undoMessage,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { storage, useAnnouncer, useHydrated, usePreloadPops, useRise, useSavedBox, useSend, useStrip } from './box/hooks';
import {
  captureBox,
  captureLeaving,
  CROSSFADE_MS,
  dropDelays,
  playCrossfade,
  playLeaving,
  reducedMotion,
  DropLayers,
  StepSwap,
} from './box/motion';
import { StepBar, UndoNote } from './box/parts';
import { cents, slotChange, start, type Note, type State } from './box/state';
import { NoScriptSizes, StepDone, StepFill, StepSize } from './box/Steps';
import './box/box.css';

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
}

/** The chosen size's shadow and lip pictures, fetched as the size is chosen so the first pop has them (its box picture is in the page) */
function preloadSize(size: BoxSize) {
  for (const src of [boxArt[size].shadow, boxArt[size].rim]) new Image().src = src;
}

export interface BoxBuilderProps {
  locale: Locale;
  mode: 'sample' | 'live';
  t: BoxWords;
}

export function BoxBuilder({ locale, mode, t }: BoxBuilderProps) {
  const hydrated = useHydrated();
  const [state, setState] = useState<State>(start);
  const ref = useRef<State>(start);
  const announce = useAnnouncer();
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  const fillButton = useRef<HTMLButtonElement>(null);
  const plus = useRef<Partial<Record<FlavourId, HTMLButtonElement | null>>>({});
  /** state.change's key: counted here, not from the last change, so it never repeats (slice 5 keys motion on it) */
  const changes = useRef(0);
  const steps = useRef<StepSwap | null>(null);
  const layers = useRef<DropLayers | null>(null);
  const priceNote = priceNoteText(mode, t);
  const setPlus = useCallback((flavour: FlavourId, button: HTMLButtonElement | null) => {
    plus.current[flavour] = button;
  }, []);

  /** Renders the next state at once, saves it, moves focus and speaks (see the top of the file); motion is laid over it after */
  const commit = useCallback(
    (next: State, options: CommitOptions = {}) => {
      const before = ref.current;
      const delta = cents(next.box) - cents(before.box);
      if (next.box !== before.box) {
        // the flash says what a change cost; none from another tab, and none as the box empties (it shows the from-price then)
        const flash =
          !options.remote && delta !== 0 && before.box && next.box && !isEmpty(next.box)
            ? { text: priceFlash(delta, locale) ?? '', up: delta > 0, key: (before.flash?.key ?? 0) + 1 }
            : null;
        next = { ...next, flash, change: slotChange(before.box, next.box, (changes.current += 1)) };
      } else if (next.step !== before.step) next = { ...next, flash: null };

      /* What moves (#30): worked out before the render, while the old pops and box are still drawn */
      const stepChange = next.step !== before.step;
      const moving = !options.remote && !reducedMotion();
      const morph = stepChange && !options.remote && StepSwap.morphs(root.current);
      let leaving: ReturnType<typeof captureLeaving> = [];
      let resized: ReturnType<typeof captureBox> = null;
      let drops = new Map(before.drops);
      if (stepChange || options.remote || !next.box || !before.box) drops = new Map();
      else if (next.box !== before.box) {
        if (next.box.size !== before.box.size) {
          // a size change on the same step: every pop is laid in afresh under the old box's fading copy; pops that come in with it
          // (the "Make it a box of 24" pop, the pops an Undo brings back) drop once the crossfade is over
          drops = new Map();
          if (moving) {
            resized = captureBox(stage.current);
            const added = next.box.order.length - before.box.order.length;
            if (added > 0) drops = new Map(dropDelays(next.box.order.slice(-added), CROSSFADE_MS));
          }
        } else if (next.change) {
          for (const { slot } of next.change.removed) drops.delete(slot);
          if (moving) {
            leaving = captureLeaving(root.current, next.change.removed);
            for (const [slot, delay] of dropDelays(next.change.added)) drops.set(slot, delay);
          }
        }
      }
      next = { ...next, drops, entry: stepChange ? (options.remote ? null : morph ? 'morph' : 'swap') : before.entry };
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
        steps.current ??= new StepSwap();
        steps.current.swap(
          root.current,
          // on step 1 the box is the empty box on the card of the size being chosen (or the one coming back)
          { step: before.step, size: before.step === 1 ? (next.box?.size ?? null) : (before.box?.size ?? null) },
          () => {
            render();
            focus();
            return { step: ref.current.step, size: ref.current.box?.size ?? null };
          },
          morph,
        );
      } else {
        render();
        playLeaving(leaving);
        playCrossfade(resized, stage.current);
        // the drops this change started: the box's layers stay promoted until the last is over
        const started = [...drops].filter(([slot, delay]) => before.drops.get(slot) !== delay || resized).map(([, delay]) => delay);
        if (moving && started.length) (layers.current ??= new DropLayers()).hold(stage.current, started);
        focus();
      }

      if (!options.remote && (next.box !== before.box || next.furthest !== before.furthest)) {
        const store = storage();
        const saved = next.box ? { box: next.box, furthest: next.furthest } : null;
        if (store) saveBox(store, saved, { now: options.at ?? Date.now(), changed: !!options.changed });
      }
      if (options.say && !options.remote) announce(options.say);
    },
    [announce, locale],
  );

  /* -- The saved box: restored once hydrated, quietly, on its step (#29); other tabs followed, silently -- */
  useSavedBox(
    (saved: RestoredBox) => {
      const line = (saved.removed.length > 0 && offMenuLine(saved.removed, t, locale)) || t.box.restored;
      const next: State = { ...start, box: saved.box, step: saved.step, furthest: saved.furthest, restored: line };
      // a return, not an action: it appears as it was, with no drop and no settle (the section's own reveal is all that moves)
      ref.current = next;
      setState(next);
      announce(line);
    },
    (saved: RestoredBox | null) => {
      const s = ref.current;
      const box = saved ? saved.box : s.box && emptyBox(s.box.size);
      const furthest = saved ? saved.furthest : s.furthest;
      const step = stepForBox(box, furthest, s.step);
      commit({ ...s, box, furthest, step, note: null, chooser: false, said: null, restored: null }, { remote: true });
    },
  );

  usePreloadPops(root);
  const rise = useRise(root, hydrated);

  const fullNote = state.note?.kind === 'full' ? state.note.flavour : null;
  const strip = useStrip(state.step === 2 && state.box !== null, fullNote, { stage, panel, strip: stripRef });

  const sending = useSend(() => {
    const note = didntOpenNote(t, locale);
    if (note && ref.current.step === 3) commit({ ...ref.current, said: note }, { say: note });
  });

  /* -- Actions -- */

  /** A box change: notes go (#27 items 12, 13; #29 item 11) */
  const changed = (s: State, box: Box): State => ({ ...s, box, note: null, restored: null, chooser: false, said: null });

  function add(flavour: FlavourId) {
    const s = ref.current;
    if (!s.box) return;
    const result = addPop(s.box, flavour);
    if (result.full) {
      commit({ ...s, note: { kind: 'full', flavour }, chooser: false }, { say: boxFullNote(s.box, flavour, t) });
      return;
    }
    commit(changed(s, result.box), { changed: true, say: popMessage(result.box, flavour, t, locale) });
  }

  function takeOut(flavour: FlavourId) {
    const s = ref.current;
    if (!s.box || flavourCounts(s.box)[flavour] === 0) return;
    const box = takeOutFlavour(s.box, flavour);
    commit(changed(s, box), { changed: true, say: popMessage(box, flavour, t, locale) });
  }

  function tapSlot(slot: number) {
    const s = ref.current;
    const flavour = s.box?.slots[slot];
    if (!s.box || !flavour) return;
    const box = takeOutSlot(s.box, slot);
    commit(changed(s, box), { changed: true, say: popMessage(box, flavour, t, locale) });
  }

  function sizeUp(flavour: FlavourId) {
    const s = ref.current;
    const box = s.box && sizeUpAndAdd(s.box, flavour);
    if (!box) return;
    preloadSize(box.size);
    commit(changed(s, box), { changed: true, say: sizeUpMessage(box, flavour, t, locale), focus: plus.current[flavour] });
  }

  function toggleChooser() {
    const s = ref.current;
    if (!s.box || isFull(s.box)) return;
    commit({ ...s, chooser: !s.chooser });
  }

  function closeChooser() {
    commit({ ...ref.current, chooser: false }, { focus: fillButton.current });
  }

  function fill(flavour: FlavourId) {
    const s = ref.current;
    if (!s.box || isFull(s.box)) return;
    const { box } = fillRest(s.box, flavour);
    commit(changed(s, box), { changed: true, say: fillRestMessage(s.box, box, flavour, t, locale), focus: fillButton.current });
  }

  function mix() {
    const s = ref.current;
    if (!s.box || isFull(s.box)) return;
    const { box } = mixRest(s.box);
    commit(changed(s, box), { changed: true, say: mixRestMessage(s.box, box, t, locale) });
  }

  function clear() {
    const s = ref.current;
    if (!s.box || isEmpty(s.box)) return;
    const text = clearNote(s.box, t) ?? '';
    const { box } = clearBox(s.box);
    commit({ ...changed(s, box), note: { kind: 'clear', text, undo: s.box } }, { changed: true, say: text });
  }

  function undo() {
    const s = ref.current;
    const note = s.note;
    if (!note || note.kind === 'full') return;
    if (note.kind === 'start-over') {
      const { box, step, furthest, changed: at } = note.undo;
      commit(
        { ...s, box, step, furthest, note: null },
        { changed: true, at, say: undoMessage('start-over', box, t, locale), focus: 'heading' },
      );
      return;
    }
    const kind = note.kind;
    commit(changed(s, note.undo), {
      changed: true,
      say: undoMessage(kind, note.undo, t, locale),
      focus: kind === 'clear' ? clearButton.current : 'heading',
    });
  }

  /** Step 1: a size card. The box is made, kept or resized, and the fill step opens. */
  function chooseSize(size: BoxSize) {
    const s = ref.current;
    preloadSize(size);
    let box: Box;
    let note: Note | null = null;
    let say: string | null = null;
    if (!s.box) box = emptyBox(size);
    else if (s.box.size === size) box = s.box;
    else {
      const change = changeSize(s.box, size);
      box = change.box;
      say = sizeDownNote(size, change.removed, t);
      if (say) note = { kind: 'size', text: say, undo: s.box };
    }
    const same = box === s.box;
    sending.cancel();
    commit(
      { ...s, box, step: 2, furthest: s.furthest < 2 ? 2 : s.furthest, note, restored: same ? s.restored : null, chooser: false, said: null },
      { changed: !same, say, focus: 'heading' },
    );
  }

  /** The step bar, "See your box", "Change flavours", "Change size": steps already reached, or step 3 for a full box */
  function goTo(step: Step) {
    const s = ref.current;
    if (step === s.step || !canGoTo(s.box, s.furthest, step)) return;
    sending.cancel();
    commit({ ...s, step, furthest: step > s.furthest ? step : s.furthest, note: null, chooser: false, said: null }, { focus: 'heading' });
  }

  function startOver() {
    const s = ref.current;
    if (!s.box) return;
    const store = storage();
    const at = store && storedChange(store);
    if (store) clearSavedBox(store);
    sending.cancel();
    const text = t.box.live.startedOver;
    commit(
      { ...start, note: { kind: 'start-over', text, undo: { box: s.box, step: s.step, furthest: s.furthest, changed: at } } },
      { say: text, focus: 'heading' },
    );
  }

  /* -- Step 3: sending (#24, #27). Nothing here changes the box or its saved record. -- */

  function say(text: string) {
    commit({ ...ref.current, said: text }, { say: text });
  }

  /** Both ways of copying failed: the summary is selected and focused, so Ctrl+C or the phone's Copy menu works at once */
  function copyFailed() {
    const block = summary.current;
    if (block) {
      block.focus();
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    say(t.box.finish.copyFailed);
  }

  async function send() {
    const s = ref.current;
    const text = s.box && boxSummary(s.box, t, locale);
    if (!text) return;
    await sending.send(text, (ok) => (ok ? say(t.box.finish.copiedSend) : copyFailed()));
  }

  async function copy() {
    const s = ref.current;
    const text = s.box && boxSummary(s.box, t, locale);
    if (!text) return;
    await sending.copy(text, (ok) => (ok ? say(t.box.finish.copied) : copyFailed()));
  }

  /* -- Rendering -- */

  const s = state;
  const box = s.box;
  const title = s.step === 1 || !box ? stepHeading(1, null, t) : stepHeading(s.step, box, t);

  if (!hydrated) {
    return (
      <div className="box__in" ref={root}>
        <div className="box__head">
          <h2 id="box-title" tabIndex={-1}>
            {title}
          </h2>
        </div>
        <NoScriptSizes t={t} locale={locale} priceNote={priceNote} mode={mode} />
      </div>
    );
  }

  return (
    <div className="box__in" ref={root} data-step={s.step}>
      {s.restored && (
        <p className={`box__note box__note--restored${rise}`} data-note="restored">
          <span>{s.restored}</span>
          <button type="button" className="box__textbtn" onClick={startOver}>
            {t.box.startOver}
          </button>
        </p>
      )}
      <div className="box__head">
        <StepBar s={s} t={t} locale={locale} rise={rise} onStep={goTo} />
        <h2 id="box-title" tabIndex={-1} ref={heading} className={rise.trim() || undefined} data-rise="">
          {title}
        </h2>
      </div>
      {s.note && (s.note.kind === 'size' || s.note.kind === 'start-over') && <UndoNote note={s.note} t={t} onUndo={undo} />}

      {(s.step === 1 || !box) && (
        <StepSize box={box} t={t} locale={locale} priceNote={priceNote} mode={mode} rise={rise} onChoose={chooseSize} />
      )}
      {s.step === 2 && box && (
        <StepFill
          s={s}
          box={box}
          t={t}
          locale={locale}
          priceNote={priceNote}
          mode={mode}
          strip={strip}
          rise={rise}
          drops={s.drops}
          stageRef={stage}
          panelRef={panel}
          stripRef={stripRef}
          fillRef={fillButton}
          clearRef={clearButton}
          plusRef={setPlus}
          on={{
            add,
            takeOut,
            tapSlot,
            sizeUp,
            toggleChooser,
            closeChooser,
            fill,
            mix,
            clear,
            undo,
            seeYourBox: () => goTo(3),
            stripTap: () => stage.current?.scrollIntoView({ block: 'start', behavior: reducedMotion() ? 'instant' : 'smooth' }),
          }}
        />
      )}
      {s.step === 3 && box && (
        <StepDone
          s={s}
          box={box}
          t={t}
          locale={locale}
          priceNote={priceNote}
          mode={mode}
          summaryRef={summary}
          rise={rise}
          present={s.entry}
          on={{ send, copy, changeFlavours: () => goTo(2), changeSize: () => goTo(1) }}
        />
      )}
    </div>
  );
}
