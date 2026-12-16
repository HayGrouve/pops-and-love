import { flavourIds, type FlavourId } from '@/dictionaries';
import { DEFAULT_SHORTCUT_SHAPE, startBox, type Box, type Pop, type Slot, type Step } from '@/lib/box';
import type { Locale } from '@/lib/i18n';
import { boxSummary, type BoxWords } from '@/lib/box-text';
import { noHandover, todayIn, type Handover, type HandoverRules } from '@/lib/handover';
import type { PopShape } from '@/lib/pop-shape';
import type { Drops, Entry } from './motion';

/* Plain data, changed only through BoxBuilder's commit() */

export type Note =
  /** `pop` didn't fit */
  | { kind: 'full'; pop: Pop }
  /** Undo goes back to `resizedFrom` */
  | { kind: 'size'; text: string; undo: Box }
  /** The bin becomes Undo */
  | { kind: 'clear'; text: string; undo: Box }
  /** `changed`: the saved box's time, for Undo */
  | { kind: 'start-over'; text: string; undo: { box: Box; step: Step; furthest: Step; handover: Handover; changed: number | null } };

/** What a commit filled and emptied, for motion */
export interface SlotChange {
  key: number;
  added: number[];
  removed: { slot: number; pop: Pop }[];
}

/** `help`: a second line under it */
export interface Said {
  text: string;
  help: string | null;
}

export interface State {
  box: Box;
  step: Step;
  furthest: Step;
  handover: Handover;
  /** The day in Bulgaria the screen was last drawn for: what a date is too soon against. Every commit() brings it up to date. */
  today: string;
  /** The flavour showing its pop shapes */
  open: FlavourId | null;
  note: Note | null;
  /** The box before the slider moved: each size is worked out from it, so going back up puts back what going down took out */
  resizedFrom: Box | null;
  restored: string | null;
  tools: boolean;
  chooser: boolean;
  shortcutShape: PopShape;
  flash: { text: string; up: boolean; key: number } | null;
  /** What Send or Copy did */
  said: Said | null;
  change: SlotChange | null;
  /** A slot keeps its drop while its pop stays */
  drops: Drops;
  /** For "Your box"'s settle */
  entry: Entry;
}

export const start: State = {
  box: startBox,
  step: 'fill',
  furthest: 'fill',
  handover: noHandover,
  today: todayIn(),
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

/** None for a size change, which lays every pop in again */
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

/** One message for the screen, Send, Copy and WhatsApp */
export function summaryOf(s: Pick<State, 'box' | 'handover' | 'today'>, handoverRules: HandoverRules, t: BoxWords, locale: Locale): string | null {
  return boxSummary(s.box, t, locale, undefined, { handover: { handover: s.handover, rules: handoverRules, today: s.today } });
}
