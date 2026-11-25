'use client';

/* eslint-disable @next/next/no-img-element -- small decorative pop discs from lib/box-art.ts; see components/BoxPicture.tsx */

/*
 * Create your box: the builder (#25 flow C, #27, #24, #29 and the build spec #33). Three steps in one section: choose the box size,
 * fill it (the box on the left and the flavours on the right on wide screens; stacked on phones with a pinned strip and button),
 * and your box, with its box summary and the ways to send it.
 *
 * Server-rendered as the no-script version (the heading, the three sizes as plain text, "Turn on JavaScript…"); once hydrated it
 * swaps in the live step 1, then restores a saved box (#29) without moving the page.
 *
 * How it changes: every action works out the next state from lib/box (pure), then commit() renders it at once (flushSync), saves
 * it, moves focus where #27 says and sends one message to the polite live region #box-live. Taps never wait on anything. Motion
 * (slice 5) hooks in at the same places: commit() for drops and lifts (each pop and shadow carries data-slot), goTo() for the step
 * morph (wrap its DOM swap in a View Transition; focus already moves in the same task), and the strip's `shown` state for its slide.
 */

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { flavourIds, type FlavourId } from '@/dictionaries';
import {
  activeControls,
  addPop,
  boxSizes,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  flavourCounts,
  isEmpty,
  isFull,
  mixRest,
  nextSize,
  popCount,
  popsCents,
  reachableSteps,
  sizeUpAndAdd,
  takeOutFlavour,
  takeOutSlot,
  type Box,
  type BoxSize,
  type Step,
} from '@/lib/box';
import { boxArt, popSrc } from '@/lib/box-art';
import { clearSavedBox, loadBox, saveBox, SAVED_BOX_KEY, type StorageLike } from '@/lib/box-storage';
import {
  addLabel,
  boxFullNote,
  boxLabel,
  boxSummary,
  clearNote,
  didntOpenNote,
  fillLastLabel,
  fillRestMessage,
  flavourRowPrice,
  mixRestMessage,
  offMenuLine,
  popMessage,
  priceFlash,
  priceNoteText,
  sizeCard,
  sizeDownNote,
  sizeUpButton,
  sizeUpMessage,
  stepBarName,
  stepHeading,
  takeOutLabel,
  tally,
  toGoLabel,
  undoMessage,
  type BoxWords,
} from '@/lib/box-text';
import type { Locale } from '@/lib/i18n';
import { formatPrice, fromPrice } from '@/lib/prices';
import { CONTACT, ORDER_CHANNELS, telUrl, viberChatUrl, whatsappUrl } from '@/lib/site';
import { BoxPicture, BoxThumb } from './BoxPicture';
import { Icon } from './Icon';

/** #box-live: only the last message within this window is spoken; the region is emptied at once, so a repeat is heard again */
const ANNOUNCE_MS = 400;
/** Send on Viber: still on the page this long after the tap means Viber didn't open */
const DIDNT_OPEN_MS = 2000;
/** The layout that stacks step 2 (phones and portrait tablets): the pinned strip and bottom button belong to it */
const STACKED = '(max-width: 899px)';

type Note =
  /** The box-full note, after the row whose + was pressed */
  | { kind: 'full'; flavour: FlavourId }
  /** The size-down undo note, under the step-2 heading */
  | { kind: 'size'; text: string; undo: Box }
  /** Clear's undo note, after the shortcuts */
  | { kind: 'clear'; text: string; undo: Box }
  /** "Start over"'s undo note, under the step-1 heading (spec ruling 11) */
  | { kind: 'start-over'; text: string; undo: { box: Box; step: Step; furthest: Step } };

interface State {
  /** Null until a size is chosen */
  box: Box | null;
  step: Step;
  /** The furthest step reached */
  furthest: Step;
  note: Note | null;
  /** The saved box's line ("Your box is where you left it." or the off-menu line), until the first change or "Start over" */
  restored: string | null;
  /** "Fill the rest with…" open */
  chooser: boolean;
  /** The price flash, a new key for every change */
  flash: { text: string; up: boolean; key: number } | null;
  /** Step 3's visible note after Send, Copy or a failed copy (plain text; #box-live says it) */
  said: string | null;
}

const start: State = { box: null, step: 1, furthest: 1, note: null, restored: null, chooser: false, flash: null, said: null };

interface CommitOptions {
  /** The box itself changed (a pop in or out, a size change): restarts the saved box's clock */
  changed?: boolean;
  /** What #box-live says */
  say?: string | null;
  /** Where focus goes: the step's heading (and the section into view), or an element */
  focus?: 'heading' | HTMLElement | null;
  /** A change from another tab: not saved back, not announced, no flash */
  remote?: boolean;
}

/** localStorage, or null where touching it throws (blocked site data) */
function storage(): StorageLike | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

const cents = (box: Box | null) => (box ? popsCents(box) : 0);

/** The chosen size's shadow and lip pictures, fetched as the size is chosen so the first pop has them (its box picture is in the page) */
function preloadSize(size: BoxSize) {
  for (const src of [boxArt[size].shadow, boxArt[size].rim]) new Image().src = src;
}

/** Hydrated: false while the server's HTML is still what's on screen (and without scripts), true from the first client render after */
const subscribeNothing = () => () => {};
function useHydrated() {
  return useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );
}

/** One polite live region (#27 item 10): emptied at once, set once the presses stop, so a burst says only its last message */
function useAnnouncer() {
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return useCallback((text: string) => {
    const region = document.getElementById('box-live');
    if (!region) return;
    region.textContent = '';
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      region.textContent = text;
    }, ANNOUNCE_MS);
  }, []);
}

/** How long the Clipboard API may take before the textarea is tried: some browsers leave the promise pending (a permission prompt
    that never shows), and the tap's user activation, which the textarea's copy needs, lasts only a few seconds */
const CLIPBOARD_MS = 800;

/** Copies text inside the tap: the Clipboard API, then a hidden textarea. False when both fail. */
async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      let timer = 0;
      const late = new Promise<never>((_, reject) => {
        timer = window.setTimeout(() => reject(new Error('clipboard timed out')), CLIPBOARD_MS);
      });
      try {
        await Promise.race([navigator.clipboard.writeText(text), late]);
      } finally {
        clearTimeout(timer);
      }
      return true;
    }
  } catch {
    // refused or stuck (no permission, an in-app browser): try the textarea
  }
  const before = document.activeElement as HTMLElement | null;
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.setAttribute('aria-hidden', 'true');
  area.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(area);
  let ok = false;
  try {
    area.focus({ preventScroll: true });
    area.select();
    area.setSelectionRange(0, text.length);
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  area.remove();
  before?.focus({ preventScroll: true });
  return ok;
}

interface Props {
  locale: Locale;
  mode: 'sample' | 'live';
  t: BoxWords;
}

export function BoxBuilder({ locale, mode, t }: Props) {
  const hydrated = useHydrated();
  const [state, setState] = useState<State>(start);
  const ref = useRef<State>(start);
  const announce = useAnnouncer();
  const root = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const summary = useRef<HTMLParagraphElement>(null);
  const clearButton = useRef<HTMLButtonElement>(null);
  const fillButton = useRef<HTMLButtonElement>(null);
  const plus = useRef<Partial<Record<FlavourId, HTMLButtonElement | null>>>({});
  const sendTimer = useRef(0);
  const [stripShown, setStripShown] = useState(false);
  const priceNote = priceNoteText(mode, t);

  /** Renders the next state at once, saves it, moves focus and speaks (see the top of the file) */
  const commit = useCallback(
    (next: State, options: CommitOptions = {}) => {
      const before = ref.current;
      const delta = cents(next.box) - cents(before.box);
      if (!options.remote && delta !== 0 && next.box && before.box) {
        next = { ...next, flash: { text: priceFlash(delta, locale) ?? '', up: delta > 0, key: (before.flash?.key ?? 0) + 1 } };
      } else if (next.box !== before.box || next.step !== before.step) {
        next = { ...next, flash: null };
      }
      ref.current = next;
      flushSync(() => setState(next));
      if (!options.remote && (next.box !== before.box || next.furthest !== before.furthest)) {
        const store = storage();
        if (store) {
          const saved = next.box ? { box: next.box, furthest: next.furthest } : null;
          saveBox(store, saved, { now: Date.now(), changed: !!options.changed });
        }
      }
      if (options.focus === 'heading') {
        const h = heading.current;
        h?.focus({ preventScroll: true });
        const section = root.current?.closest('section');
        const top = section?.getBoundingClientRect().top ?? 0;
        if (section && (top < -1 || top > innerHeight * 0.3)) section.scrollIntoView({ block: 'start', behavior: 'instant' });
      } else if (options.focus) {
        options.focus.focus();
      }
      if (options.say && !options.remote) announce(options.say);
    },
    [announce, locale],
  );

  /* -- The saved box: restore once hydrated, follow other tabs -- */
  useEffect(() => {
    const store = storage();
    const restored = store && loadBox(store, Date.now());
    if (!restored) return;
    const line = (restored.removed.length > 0 && offMenuLine(restored.removed, t, locale)) || t.box.restored;
    const next: State = {
      ...start,
      box: restored.box,
      step: restored.step,
      furthest: restored.furthest,
      restored: line,
    };
    ref.current = next;
    setState(next); // eslint-disable-line react-hooks/set-state-in-effect -- the saved box exists only on the client: read once after hydration
    announce(line);
  }, [announce, locale, t]);

  useEffect(() => {
    function remote(e: StorageEvent) {
      if (e.key !== null && e.key !== SAVED_BOX_KEY) return;
      const store = storage();
      const saved = store && loadBox(store, Date.now());
      const s = ref.current;
      let box: Box | null;
      let furthest = s.furthest;
      if (saved) {
        box = saved.box;
        furthest = saved.furthest;
      } else {
        box = s.box ? emptyBox(s.box.size) : null;
      }
      const step: Step = !box ? 1 : s.step === 3 && !(isFull(box) && furthest === 3) ? 2 : s.step;
      commit({ ...s, box, furthest, step, note: null, chooser: false, said: null, restored: null }, { remote: true });
    }
    addEventListener('storage', remote);
    return () => removeEventListener('storage', remote);
  }, [commit]);

  /* -- Pictures: the 18 pops are fetched while step 1 is near the screen, so the first tap never shows an empty hole -- */
  useEffect(() => {
    const section = root.current?.closest('section');
    if (!section) return;
    const kept: HTMLImageElement[] = [];
    const load = () => {
      for (const id of flavourIds)
        for (const src of popSrc[id]) {
          const img = new Image();
          img.decoding = 'async';
          img.src = src;
          kept.push(img);
        }
    };
    if (!('IntersectionObserver' in window)) {
      load();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        load();
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(section);
    return () => io.disconnect();
  }, []);

  /* -- The phone's pinned strip (#25): shown once most of the big box has scrolled up, while the flavours are still on screen -- */
  const stacked = state.step === 2 && state.box !== null;
  useEffect(() => {
    if (!stacked) return;
    const query = matchMedia(STACKED);
    let raf = 0;
    let shown = false;
    function measure() {
      raf = 0;
      const box = stage.current?.querySelector('.boxpic');
      const list = panel.current;
      if (!query.matches || !box || !list) {
        if (shown) setStripShown((shown = false));
        return;
      }
      const r = box.getBoundingClientRect();
      const seen = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
      const flavoursOn = list.getBoundingClientRect().bottom > 180;
      if (!shown && r.top < 0 && seen < 1 / 3 && flavoursOn) setStripShown((shown = true));
      else if (shown && (seen > 1 / 2 || !flavoursOn)) setStripShown((shown = false));
    }
    const on = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    addEventListener('scroll', on, { passive: true });
    addEventListener('resize', on, { passive: true });
    measure();
    return () => {
      removeEventListener('scroll', on);
      removeEventListener('resize', on);
      cancelAnimationFrame(raf);
      setStripShown(false);
    };
  }, [stacked]);

  useEffect(() => () => clearTimeout(sendTimer.current), []);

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
      const { box, step, furthest } = note.undo;
      commit({ ...s, box, step, furthest, note: null }, { changed: true, say: undoMessage('start-over', box, t, locale), focus: 'heading' });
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
    const sameBox = box === s.box;
    commit(
      {
        ...s,
        box,
        step: 2,
        furthest: s.furthest < 2 ? 2 : s.furthest,
        note,
        restored: sameBox ? s.restored : null,
        chooser: false,
        said: null,
      },
      { changed: !sameBox, say, focus: 'heading' },
    );
  }

  /** The step bar, "See your box", "Change flavours", "Change size": steps already reached only */
  function goTo(step: Step) {
    const s = ref.current;
    // "See your box" reaches step 3 the first time; otherwise only steps already reached
    const ok = reachableSteps(s.box, s.furthest).includes(step) || (step === 3 && !!s.box && isFull(s.box));
    if (step === s.step || !ok) return;
    clearTimeout(sendTimer.current);
    commit(
      { ...s, step, furthest: step > s.furthest ? step : s.furthest, note: null, chooser: false, said: null },
      { focus: 'heading' },
    );
  }

  function startOver() {
    const s = ref.current;
    if (!s.box) return;
    const store = storage();
    if (store) clearSavedBox(store);
    const text = t.box.live.startedOver;
    commit(
      {
        ...start,
        note: { kind: 'start-over', text, undo: { box: s.box, step: s.step, furthest: s.furthest } },
      },
      { say: text, focus: 'heading' },
    );
  }

  /* -- Step 3: sending (#24, #27). Nothing here changes the box or its saved record. -- */

  function copyFailed(text: string) {
    const block = summary.current;
    if (block) {
      block.focus({ preventScroll: false });
      const range = document.createRange();
      range.selectNodeContents(block);
      const selection = getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    commit({ ...ref.current, said: text }, { say: text });
  }

  async function send() {
    const s = ref.current;
    const text = s.box && boxSummary(s.box, t, locale);
    if (!text) return;
    clearTimeout(sendTimer.current);
    const copied = await copyText(text);
    if (copied) commit({ ...ref.current, said: t.box.finish.copiedSend }, { say: t.box.finish.copiedSend });
    else copyFailed(t.box.finish.copyFailed);
    // If the page is hidden or loses focus in the next 2 s, Viber took over; otherwise say what else there is
    let left = false;
    const away = () => {
      left = true;
    };
    const visibility = () => {
      if (document.hidden) left = true;
    };
    document.addEventListener('visibilitychange', visibility);
    addEventListener('blur', away);
    addEventListener('pagehide', away);
    location.href = viberChatUrl();
    sendTimer.current = window.setTimeout(() => {
      document.removeEventListener('visibilitychange', visibility);
      removeEventListener('blur', away);
      removeEventListener('pagehide', away);
      const note = didntOpenNote(t, locale);
      // a failed copy keeps its line: the selected summary is the way on
      if (left || !copied || !note || ref.current.step !== 3) return;
      commit({ ...ref.current, said: note }, { say: note });
    }, DIDNT_OPEN_MS);
  }

  async function copy() {
    const s = ref.current;
    const text = s.box && boxSummary(s.box, t, locale);
    if (!text) return;
    clearTimeout(sendTimer.current);
    if (await copyText(text)) commit({ ...ref.current, said: t.box.finish.copied }, { say: t.box.finish.copied });
    else copyFailed(t.box.finish.copyFailed);
  }

  /* -- Rendering -- */

  const s = state;
  const box = s.box;
  const title = s.step === 1 || !box ? stepHeading(1, null, t) : stepHeading(s.step, box, t);

  const undoNote = (note: Note) =>
    note.kind === 'full' ? null : (
      <p className="box__note" data-note={note.kind}>
        <span>{note.text}</span>
        <button type="button" className="box__textbtn" onClick={undo}>
          {t.box.undo}
        </button>
      </p>
    );

  if (!hydrated) {
    // Without scripts (and until hydration): the sizes as plain text and the line (#27 item 19)
    return (
      <div className="box__in" ref={root}>
        <h2 id="box-title" tabIndex={-1}>
          {title}
        </h2>
        <ul className="box__sizes" role="list">
          {boxSizes.map((size) => (
            <li key={size} className="box__size">
              <div className="box__card">
                <SizeCardBody size={size} t={t} locale={locale} />
              </div>
            </li>
          ))}
        </ul>
        {priceNote && <p className={`box__pricenote box__pricenote--${mode}`}>{priceNote}</p>}
        <noscript>
          <p className="box__noscript">{t.box.noScript}</p>
        </noscript>
      </div>
    );
  }

  return (
    <div className="box__in" ref={root} data-step={s.step}>
      {s.restored && (
        <p className="box__note box__note--restored" data-note="restored">
          <span>{s.restored}</span>
          <button type="button" className="box__textbtn" onClick={startOver}>
            {t.box.startOver}
          </button>
        </p>
      )}
      <StepBar s={s} t={t} locale={locale} onStep={goTo} />
      <h2 id="box-title" tabIndex={-1} ref={heading}>
        {title}
      </h2>
      {s.note && (s.note.kind === 'size' || s.note.kind === 'start-over') && undoNote(s.note)}

      {(s.step === 1 || !box) && (
        <div className="box__step" key="1">
          <div className="box__sizes" role="group" aria-label={t.box.sizeGroup}>
            {boxSizes.map((size) => {
              const current = box?.size === size;
              return (
                <div key={size} className="box__size">
                  <button
                    type="button"
                    className="box__card"
                    aria-current={current ? 'true' : undefined}
                    onClick={() => chooseSize(size)}
                  >
                    <SizeCardBody size={size} t={t} locale={locale} current={current} />
                  </button>
                </div>
              );
            })}
          </div>
          {priceNote && <p className={`box__pricenote box__pricenote--${mode}`}>{priceNote}</p>}
        </div>
      )}

      {s.step === 2 && box && (
        <div className="box__step box__fill" key="2">
          <div className="box__stage" ref={stage}>
            <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} onSlot={tapSlot} className="box__pic" />
            <Tally box={box} t={t} locale={locale} flash={s.flash} />
            {priceNote && <p className={`box__pricenote box__pricenote--${mode}`}>{priceNote}</p>}
          </div>
          <div className="box__panel" ref={panel}>
            <ul className="box__flavours" role="list">
              {flavourIds.map((flavour) => {
                const count = flavourCounts(box)[flavour];
                const active = activeControls(box);
                return (
                  <li key={flavour} className="box__flavour">
                    {/* the row adds on a pointer tap; its only controls are − and + (#27 item 2) */}
                    <div
                      className="box__row"
                      onClick={(e) => {
                        if (e.detail !== 0 && !(e.target as Element).closest('button')) add(flavour);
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
                          onClick={() => takeOut(flavour)}
                        >
                          <span aria-hidden="true">−</span>
                        </button>
                        <span className="box__n">{count}</span>
                        <button
                          type="button"
                          aria-label={addLabel(flavour, t)}
                          aria-disabled={active.add ? undefined : 'true'}
                          ref={(el) => {
                            plus.current[flavour] = el;
                          }}
                          onClick={() => add(flavour)}
                        >
                          <span aria-hidden="true">+</span>
                        </button>
                      </p>
                    </div>
                    {s.note?.kind === 'full' && s.note.flavour === flavour && (
                      <FullNote box={box} flavour={flavour} t={t} onSizeUp={() => sizeUp(flavour)} />
                    )}
                  </li>
                );
              })}
            </ul>
            <Shortcuts
              box={box}
              t={t}
              open={s.chooser}
              onToggle={toggleChooser}
              onClose={closeChooser}
              onFill={fill}
              onMix={mix}
              onClear={clear}
              fillRef={fillButton}
              clearRef={clearButton}
            />
            {s.note?.kind === 'clear' && undoNote(s.note)}
            <div className="box__next">
              <button
                type="button"
                className="btn box__go"
                aria-disabled={isFull(box) ? undefined : 'true'}
                onClick={() => isFull(box) && goTo(3)}
              >
                {toGoLabel(box, t)}
              </button>
            </div>
          </div>
          <Strip
            box={box}
            t={t}
            locale={locale}
            shown={stripShown}
            flash={s.flash}
            note={s.note?.kind === 'full' ? boxFullNote(box, s.note.flavour, t) : null}
            onTap={() => stage.current?.scrollIntoView({ block: 'start', behavior: 'instant' })}
          />
        </div>
      )}

      {s.step === 3 && box && (
        <div className="box__step box__done" key="3">
          <div className="box__stage">
            <BoxPicture size={box.size} slots={box.slots} label={boxLabel(box, t)} className="box__pic" />
            <p className="box__bigprice">{formatPrice(popsCents(box), locale)}</p>
            {priceNote && <p className={`box__pricenote box__pricenote--${mode}`}>{priceNote}</p>}
          </div>
          <div className="box__send">
            <p className="box__summary" tabIndex={-1} ref={summary}>
              {boxSummary(box, t, locale)}
            </p>
            <div className="box__lead">
              {ORDER_CHANNELS.some((channel) => channel.id === 'viber') && (
                <button type="button" className="btn" onClick={send}>
                  {t.box.finish.send}
                </button>
              )}
              <p className="box__ahead">{t.box.finish.orderAhead}</p>
            </div>
            <p className="box__alt">
              {ORDER_CHANNELS.some((channel) => channel.id === 'whatsapp') && (
                <a className="box__ghost" href={whatsappUrl(boxSummary(box, t, locale) ?? '')} target="_blank" rel="noopener noreferrer">
                  {t.box.finish.whatsapp}
                </a>
              )}
              <a className="box__ghost" href={telUrl()}>
                <Icon name="phone" />
                <span>
                  {t.box.finish.call}{' '}
                  <span className="box__tel">{CONTACT.telephoneLocal}</span>
                </span>
              </a>
              <button type="button" className="box__textbtn" onClick={copy}>
                {t.box.finish.copy}
              </button>
            </p>
            {s.said && <p className="box__said">{s.said}</p>}
            <p className="box__change">
              <button type="button" className="box__textbtn" onClick={() => goTo(2)}>
                {t.box.finish.changeFlavours}
              </button>
              <button type="button" className="box__textbtn" onClick={() => goTo(1)}>
                {t.box.finish.changeSize}
              </button>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* -- Pieces -- */

/** A size card's face: the empty box to scale, its name and from-price */
function SizeCardBody({ size, t, locale, current }: { size: BoxSize; t: BoxWords; locale: Locale; current?: boolean }) {
  const card = sizeCard(size, t, locale);
  return (
    <>
      <span className="box__thumb">
        <BoxThumb size={size} />
      </span>
      <span className="box__cardtext">
        {/* the name is the card's text, "Box of 12, from €30.00" (#27 item 1): the commas are there for it, unseen but inline (an
            out-of-flow hidden span would add a space before them) */}
        <span className="box__cardname">
          {card.name}
          <span className="box__comma">,</span>
        </span>{' '}
        <span className="box__cardprice">
          {card.price}
          {current && <span className="box__comma">,</span>}
        </span>
        {current && (
          <>
            {' '}
            <span className="box__tag">{t.box.yourBoxTag}</span>
          </>
        )}
      </span>
    </>
  );
}

function StepBar({ s, t, locale, onStep }: { s: State; t: BoxWords; locale: Locale; onStep: (step: Step) => void }) {
  const reach = reachableSteps(s.box, s.furthest);
  const box = s.box;
  const detail = (step: Step): string | null => {
    if (!box) return null;
    if (step === 1) return String(box.size);
    if (step === 2) return `${popCount(box)}/${box.size}`;
    return isFull(box) ? formatPrice(popsCents(box), locale) : null;
  };
  return (
    <nav className="box__steps" aria-label={t.box.steps.aria}>
      <ol role="list">
        {([1, 2, 3] as const).map((step) => {
          const ok = reach.includes(step);
          const more = ok ? detail(step) : null; // an unreached step shows only its number and label
          // The name is #27's ("Step 2: Fill it, 7 of 12"), and holds the visible label ("2 Fill it") in order. The detail shown beside
          // it (7/12) is aria-hidden and outside the button, its words being in the name; the button's hit area covers the whole pill.
          return (
            <li key={step} className={`${s.step === step ? 'is-current' : ''}${ok ? '' : ' is-off'}`}>
              <button
                type="button"
                aria-current={s.step === step ? 'step' : undefined}
                aria-disabled={ok ? undefined : 'true'}
                aria-label={stepBarName(step, box, t, locale)}
                onClick={() => ok && onStep(step)}
              >
                <b>{step}</b> <span>{t.box.steps.labels[step - 1]}</span>
              </button>
              {more && <small aria-hidden="true">{more}</small>}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

type Flash = State['flash'];

/** The running price under the box, and the price flash beside it (aria-hidden: #box-live says the change) */
function Tally({ box, t, locale, flash }: { box: Box; t: BoxWords; locale: Locale; flash: Flash }) {
  const text = tally(box, t, locale);
  const price = formatPrice(isEmpty(box) ? fromPrice(box.size).cents : popsCents(box), locale);
  return (
    <div className={`box__tally${isFull(box) ? ' box__tally--full' : ''}`}>
      <div className="box__tallyline">
        <p className="box__tallytext">{emphasise(text, price)}</p>
        <FlashMark flash={flash} />
      </div>
    </div>
  );
}

function FlashMark({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <span key={flash.key} className={`box__flash${flash.up ? '' : ' box__flash--down'}`} aria-hidden="true">
      {flash.text}
    </span>
  );
}

/** The price in a tally line set in the display face */
function emphasise(text: string, price: string): ReactNode {
  const at = text.indexOf(price);
  if (at === -1) return text;
  return (
    <>
      {text.slice(0, at)}
      <b>{price}</b>
      {text.slice(at + price.length)}
    </>
  );
}

function FullNote({ box, flavour, t, onSizeUp }: { box: Box; flavour: FlavourId; t: BoxWords; onSizeUp: () => void }) {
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

function Shortcuts({ box, t, open, onToggle, onClose, onFill, onMix, onClear, fillRef, clearRef }: ShortcutsProps) {
  const active = activeControls(box);
  const shown = open && active.fillRest;
  return (
    // The chooser follows its button in the reading and Tab order; the stylesheet shows it under the row of three
    <div className="box__shortcuts">
      <button
        type="button"
        className="box__ghost"
        ref={fillRef}
        aria-expanded={shown}
        aria-controls="box-chooser"
        aria-disabled={active.fillRest ? undefined : 'true'}
        onClick={onToggle}
      >
        {t.box.shortcuts.fillRest}
      </button>
      <div
        className="box__chooser"
        id="box-chooser"
        role="group"
        aria-labelledby="box-chooser-label"
        hidden={!shown}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            onClose();
          }
        }}
      >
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
        className="box__ghost"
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
  flash: Flash;
  note: string | null;
  onTap: () => void;
}

/** The phone's pinned strip: a small copy of the box, the count and the price. aria-hidden with nothing focusable (#27 item 15). */
function Strip({ box, t, locale, shown, flash, note, onTap }: StripProps) {
  const price = formatPrice(popsCents(box), locale);
  return (
    <div className="box__strip" aria-hidden="true" data-shown={shown ? '' : undefined} onClick={onTap}>
      <div className="box__stripin">
        <BoxPicture size={box.size} slots={box.slots} className="box__strippic" />
        <div className="box__tallyline">
          <p className="box__tallytext">{isEmpty(box) ? tally(box, t, locale) : emphasise(tally(box, t, locale), price)}</p>
          <FlashMark flash={flash} />
        </div>
      </div>
      {note && <p className="box__stripnote">{note}</p>}
    </div>
  );
}
