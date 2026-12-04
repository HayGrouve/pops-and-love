import { flavourIds, type FlavourId } from '@/dictionaries';
import { DEFAULT_SHORTCUT_SHAPE, startBox, type Box, type Pop, type Slot, type Step } from '@/lib/box';
import type { Locale } from '@/lib/i18n';
import { boxSummary, type BoxWords } from '@/lib/box-text';
import { noHandover, type Handover, type HandoverRules } from '@/lib/handover';
import type { PopShape } from '@/lib/pop-shape';
import type { Drops, Entry } from './motion';

/* The builder's state (components/BoxBuilder.tsx): plain data, changed only through its commit(). */

export type Note =
  /** The box-full note, under the flavour whose + was pressed; `pop` is the pop that didn't fit */
  | { kind: 'full'; pop: Pop }
  /** The size-down undo note, under the box size slider. `undo` is the box from before the slider started moving (State
      `resizedFrom`), so Undo puts back the size it had then. */
  | { kind: 'size'; text: string; undo: Box }
  /** Clear's undo: the bin becomes Undo, and `text` shows once under the tools (and is announced) */
  | { kind: 'clear'; text: string; undo: Box }
  /** "Start over"'s undo note (spec ruling 11); `changed` is the saved box's last change, kept for Undo */
  | { kind: 'start-over'; text: string; undo: { box: Box; step: Step; furthest: Step; handover: Handover; changed: number | null } };

/**
 * What the last commit did to the slots, for motion (slice 5): the slots that gained a pop, and the pops that left (with the pop,
 * so a lift-out can draw a copy of a pop no longer in the box). A new key per commit that changed the box.
 */
export interface SlotChange {
  key: number;
  added: number[];
  removed: { slot: number; pop: Pop }[];
}

export interface State {
  box: Box;
  step: Step;
  /** The furthest step reached */
  furthest: Step;
  /** The day and the way to get it, picked on "Your box" (lib/handover.ts), saved with the box */
  handover: Handover;
  /** The flavour whose pop shapes are showing (one at a time), or none */
  open: FlavourId | null;
  note: Note | null;
  /**
   * The box as it was before the slider started moving, while it is the only thing that has changed the box since: each new size is
   * worked out from it, so going down and back up again puts back the pops the way down took out, and a size note's Undo goes back
   * to it. Any other change to the box ends it.
   */
  resizedFrom: Box | null;
  /** The saved box's line ("Your box is where you left it." or the off-menu line), until the first change or "Start over" */
  restored: string | null;
  /** "Fill and mix with" open (closed on every load), and its "Fill the rest with…" */
  tools: boolean;
  chooser: boolean;
  /** The pop shape the shortcuts fill and mix with: the cake pop until the visitor picks another (shown on the shortcuts) */
  shortcutShape: PopShape;
  /** The price flash, a new key for every change */
  flash: { text: string; up: boolean; key: number } | null;
  /** "Your box"'s visible note after Send, Copy or a failed copy (plain text; #box-live says it) */
  said: string | null;
  change: SlotChange | null;
  /** The pops dropping in and their delays (components/box/motion.ts): a slot keeps its entry while its pop stays on this step */
  drops: Drops;
  /** How the step on screen came in (the morph, an instant swap, or quietly), for "Your box"'s settle; set at each step change */
  entry: Entry;
}

/** The section as it opens: an empty box of 6, filling, with the first flavour's pop shapes showing */
export const start: State = {
  box: startBox,
  step: 'fill',
  furthest: 'fill',
  handover: noHandover,
  open: flavourIds[0],
  note: null,
  resizedFrom: null,
  restored: null,
  tools: false,
  chooser: false,
  shortcutShape: DEFAULT_SHORTCUT_SHAPE,
  flash: null,
  said: null,
  change: null,
  drops: new Map(),
  entry: null,
};

const samePop = (a: Slot | undefined, b: Slot | undefined) => a?.flavour === b?.flavour && a?.shape === b?.shape;

/** The slots a change filled and emptied, in the same box size (a size change lays every pop in again: no slot-by-slot change) */
export function slotChange(before: Box, after: Box, key: number): SlotChange | null {
  if (before === after || before.size !== after.size) return null;
  const added: number[] = [];
  const removed: SlotChange['removed'] = [];
  after.slots.forEach((pop, slot) => {
    const was = before.slots[slot];
    if (samePop(was, pop)) return;
    if (was) removed.push({ slot, pop: was });
    if (pop) added.push(slot);
  });
  return { key, added, removed };
}

/** The message: what "Your box" shows and what Send, Copy and WhatsApp send, from one place so they never differ */
export function summaryOf(s: Pick<State, 'box' | 'handover'>, handoverRules: HandoverRules, t: BoxWords, locale: Locale): string | null {
  return boxSummary(s.box, t, locale, undefined, { handover: { handover: s.handover, rules: handoverRules } });
}
