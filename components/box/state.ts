import type { FlavourId } from '@/dictionaries';
import { popsCents, type Box, type Step } from '@/lib/box';
import type { Drops, Entry } from './motion';

/* The builder's state (components/BoxBuilder.tsx): plain data, changed only through its commit(). */

export type Note =
  /** The box-full note, after the row whose + was pressed */
  | { kind: 'full'; flavour: FlavourId }
  /** The size-down undo note, at the top of step 2's flavour column */
  | { kind: 'size'; text: string; undo: Box }
  /** Clear's undo: the bin becomes Undo, and `text` shows once under the tools (and is announced) */
  | { kind: 'clear'; text: string; undo: Box }
  /** "Start over"'s undo note, under the step-1 heading (spec ruling 11); `changed` is the saved box's last change, kept for Undo */
  | { kind: 'start-over'; text: string; undo: { box: Box; step: Step; furthest: Step; changed: number | null } };

/**
 * What the last commit did to the slots, for motion (slice 5): the slots that gained a pop, and the pops that left (with their
 * flavour, so a lift-out can draw a copy of a pop no longer in the box). A new key per commit that changed the box.
 */
export interface SlotChange {
  key: number;
  added: number[];
  removed: { slot: number; flavour: FlavourId }[];
}

export interface State {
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
  change: SlotChange | null;
  /** The pops dropping in and their delays (components/box/motion.ts): a slot keeps its entry while its pop stays on this step */
  drops: Drops;
  /** How the step on screen came in (the morph, an instant swap, or quietly), for step 3's settle; set at each step change */
  entry: Entry;
}

export const start: State = {
  box: null,
  step: 1,
  furthest: 1,
  note: null,
  restored: null,
  chooser: false,
  flash: null,
  said: null,
  change: null,
  drops: new Map(),
  entry: null,
};

export const cents = (box: Box | null) => (box ? popsCents(box) : 0);

/** The slots a change filled and emptied, in the same box size (a size change lays every pop in again: no slot-by-slot change) */
export function slotChange(before: Box | null, after: Box | null, key: number): SlotChange | null {
  if (!before || !after || before === after || before.size !== after.size) return null;
  const added: number[] = [];
  const removed: SlotChange['removed'] = [];
  after.slots.forEach((flavour, slot) => {
    const was = before.slots[slot];
    if (was && was !== flavour) removed.push({ slot, flavour: was });
    if (flavour && was !== flavour) added.push(slot);
  });
  return { key, added, removed };
}
