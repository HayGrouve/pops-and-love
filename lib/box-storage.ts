import { flavourIds, type FlavourId } from '@/dictionaries';
import { isBoxSize, isEmpty, isPopSize, openingStep, type Box, type Slot, type Step } from '@/lib/box';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';

/**
 * The saved box (#29): one localStorage entry, `pops-box`, kept 24 hours from the last change. It holds a format version, the box
 * size, each slot as a [flavour id, pop size] pair or empty, the add order, the furthest step reached and the time of the last
 * change; never prices, flavour names, the language or the summary. Every read and write is wrapped, so storage that throws (private
 * mode, blocked site data) just means no saved box. Takes a Storage-like object and the time, so nothing here reads the clock.
 *
 * The clock: only a change to the box (adding or taking out a pop, a size change) restarts the 24 hours. Opening, reading, sending
 * or moving between steps doesn't, so a box can't live forever by being visited. saveBox keeps that rule: say whether the box
 * changed, and it keeps the stored time when it didn't.
 *
 * Versions: 2 is this one. 1 came from the three-step flow (choose a size of 6, 12 or 24; fill it; your box), with one flavour id
 * per slot and steps numbered 1 to 3. A version-1 record is migrated, not dropped: its pops become Classic (the only pop size there
 * was), its size is still a valid one, step 3 becomes "Your box" and steps 1 and 2 filling; it is rewritten as version 2 with its
 * time kept.
 *
 * A known gap, left as it is: a tab still running the three-step flow's code (opened before the deploy and never reloaded) reads any
 * record other than version 1 as a bad record and deletes it, on load and on every storage event. So while such a tab is open
 * beside a tab on the new code, the new tab's first save is deleted by the old one, and the deletion reaches the new tab as an
 * emptied box. Writing the box back would not help: the old tab deletes again on the next event, so the two would bounce the record
 * between them, and a deletion from an old tab can't be told from a real "Start over" in another new tab. It needs a tab left open
 * across the deploy and a second tab, and costs that one box at that moment; a reload of the old tab ends it.
 */

export { SAVED_BOX_KEY };
const VERSION = 2;
/** Kept this long after the last change */
export const SAVED_BOX_MS = 24 * 60 * 60 * 1000;
/** A last change further ahead of `now` than this is a wrong clock or a forged record: deleted, or it would never expire */
const CLOCK_SLACK_MS = 5 * 60 * 1000;
/** What a flavour id looks like (lib/flavours ids): lower-case words joined by hyphens. Anything else in a slot is a bad record. */
const FLAVOUR_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
/** What a pop size id looks like (lib/pop-size): one lower-case word. One no longer on the menu takes only its pop out. */
const POP_SIZE_ID = /^[a-z]+$/;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedBox {
  box: Box;
  /** The furthest step reached */
  furthest: Step;
}

/** When a save happens (ms since the epoch), and whether the box itself changed (a pop in or out, a size change) */
export interface SaveClock {
  now: number;
  changed: boolean;
}

export interface RestoredBox extends SavedBox {
  /** The step to open on: "Your box" for a full box that reached it, otherwise filling */
  step: Step;
  /** Ids of flavours the record held that are no longer on the menu, in slot order; their pops came out, leaving gaps */
  removed: string[];
  /** Pops of a pop size no longer on the menu came out too (leaving gaps), so the box isn't quite as it was left */
  droppedSizes: boolean;
}

/** A stored slot: a flavour id and a pop size id (either perhaps no longer on the menu), or empty */
type StoredSlot = readonly [string, string] | null;

/** The record as stored */
interface SavedBoxRecord {
  v: typeof VERSION;
  size: Box['size'];
  slots: StoredSlot[];
  order: number[];
  step: Step;
  changed: number;
}

/** The three-step flow's record (version 1): a flavour id per slot, steps 1 (size), 2 (fill) and 3 (your box) */
interface RecordV1 {
  v: 1;
  size: 6 | 12 | 24;
  slots: (string | null)[];
  order: number[];
  step: 1 | 2 | 3;
  changed: number;
}

function remove(storage: StorageLike) {
  try {
    storage.removeItem(SAVED_BOX_KEY);
  } catch {
    // storage unavailable: nothing to delete
  }
}

function write(storage: StorageLike, record: SavedBoxRecord) {
  try {
    storage.setItem(SAVED_BOX_KEY, JSON.stringify(record));
  } catch {
    // storage unavailable or full: the box lives in memory only
  }
}

function toRecord({ box, furthest }: SavedBox, changed: number): SavedBoxRecord {
  const slots = box.slots.map((pop): StoredSlot => (pop ? [pop.flavour, pop.size] : null));
  return { v: VERSION, size: box.size, slots, order: [...box.order], step: furthest, changed };
}

/**
 * Saves the box, or deletes the entry when there's no box or nothing in it. With `changed`, the clock restarts at `now`; without
 * (only the furthest step moved), the stored time is kept, or `now` if nothing readable is stored.
 */
export function saveBox(storage: StorageLike, saved: SavedBox | null, clock: SaveClock): void {
  if (!saved || isEmpty(saved.box)) return remove(storage);
  const changed = clock.changed ? clock.now : (storedChange(storage) ?? clock.now);
  write(storage, toRecord(saved, changed));
}

/** "Start over", and the flag-off cleanup: deletes the entry */
export function clearSavedBox(storage: StorageLike): void {
  remove(storage);
}

const isTime = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isFlavourId = (value: unknown): value is string => typeof value === 'string' && FLAVOUR_ID.test(value);

/** The add order holds together with the slots: each filled slot once, nothing else, and at least one pop */
function orderFits(order: unknown, filled: (i: number) => boolean, count: number): order is number[] {
  if (!Array.isArray(order) || new Set(order).size !== order.length) return false;
  if (!order.every((i) => Number.isInteger(i) && filled(i))) return false;
  return order.length === count && order.length > 0;
}

function isRecord(value: unknown): value is SavedBoxRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  if (r.v !== VERSION || !isBoxSize(r.size)) return false;
  if (r.step !== 'fill' && r.step !== 'done') return false;
  if (!isTime(r.changed)) return false;
  const { slots } = r;
  if (!Array.isArray(slots) || slots.length !== r.size) return false;
  const slotOk = (slot: unknown) =>
    slot === null ||
    (Array.isArray(slot) && slot.length === 2 && isFlavourId(slot[0]) && typeof slot[1] === 'string' && POP_SIZE_ID.test(slot[1]));
  if (!slots.every(slotOk)) return false;
  return orderFits(r.order, (i) => slots[i] != null, slots.filter((slot) => slot !== null).length);
}

function isRecordV1(value: unknown): value is RecordV1 {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  if (r.v !== 1 || (r.size !== 6 && r.size !== 12 && r.size !== 24)) return false;
  if (r.step !== 1 && r.step !== 2 && r.step !== 3) return false;
  if (!isTime(r.changed)) return false;
  const { slots } = r;
  if (!Array.isArray(slots) || slots.length !== r.size) return false;
  if (!slots.every((slot) => slot === null || isFlavourId(slot))) return false;
  return orderFits(r.order, (i) => slots[i] != null, slots.filter((slot) => slot !== null).length);
}

/** A version-1 record as version 2: every pop Classic, step 3 "Your box", steps 1 and 2 filling; the same time */
function migrateV1(old: RecordV1): SavedBoxRecord {
  return {
    v: VERSION,
    size: old.size,
    slots: old.slots.map((id): StoredSlot => (id === null ? null : [id, 'classic'])),
    order: old.order,
    step: old.step === 3 ? 'done' : 'fill',
    changed: old.changed,
  };
}

/** The stored record as this version reads it: a version-2 record, a version-1 one migrated, or null for anything else */
function readRecord(parsed: unknown): { record: SavedBoxRecord; migrated: boolean } | null {
  if (isRecord(parsed)) return { record: parsed, migrated: false };
  if (isRecordV1(parsed)) return { record: migrateV1(parsed), migrated: true };
  return null;
}

/** The stored record's time of last change, if there is a readable record ("Start over" keeps it for its Undo) */
export function storedChange(storage: StorageLike): number | null {
  try {
    const raw = storage.getItem(SAVED_BOX_KEY);
    return readRecord(raw === null ? null : JSON.parse(raw))?.record.changed ?? null;
  } catch {
    return null;
  }
}

/**
 * Reads the saved box at `now`. Reading never restarts the clock.
 * - None saved, or storage throws: null.
 * - Expired (24 h or more since the last change), a last change more than 5 min in the future, unreadable JSON, or a record that
 *   doesn't hold together (version, size, slots, add order, step): deleted, null. The section opens on an empty box.
 * - A version-1 record (the three-step flow) is migrated (see the top of the file) and rewritten as version 2, keeping its time.
 * - Pops of flavours no longer in `menu` come out, leaving gaps. Their ids are listed in `removed` (in slot order), the box opens on
 *   the fill step, and the record is rewritten without them, keeping its time. If every pop was off the menu, the box comes back
 *   empty (still on the fill step, so the visitor sees why) and the record is deleted, as for any empty box. An id the dictionaries
 *   can't name makes box-text's offMenuLine return null; the UI then shows the plain restored line.
 * - Pops of a pop size no longer on the menu come out the same way (`droppedSizes`), and the box opens on the fill step.
 */
export function loadBox(storage: StorageLike, now: number, menu: readonly string[] = flavourIds): RestoredBox | null {
  let raw: string | null;
  try {
    raw = storage.getItem(SAVED_BOX_KEY);
  } catch {
    return null;
  }
  if (raw === null) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    parsed = null;
  }
  const read = readRecord(parsed);
  if (!read || now - read.record.changed >= SAVED_BOX_MS || read.record.changed - now > CLOCK_SLACK_MS) {
    remove(storage);
    return null;
  }
  const { record } = read;

  const removed: string[] = [];
  let droppedSizes = false;
  const slots = record.slots.map((slot): Slot => {
    if (slot === null) return null;
    const [id, size] = slot;
    if (!menu.includes(id)) {
      if (!removed.includes(id)) removed.push(id);
      return null;
    }
    if (!isPopSize(size)) {
      droppedSizes = true;
      return null;
    }
    return { flavour: id as FlavourId, size };
  });
  const box: Box = { size: record.size, slots, order: record.order.filter((i) => slots[i] !== null) };
  const furthest = record.step;
  const changed = removed.length > 0 || droppedSizes;
  if (changed) {
    if (isEmpty(box)) remove(storage);
    else write(storage, toRecord({ box, furthest }, record.changed));
  } else if (read.migrated) write(storage, toRecord({ box, furthest }, record.changed));

  return { box, furthest, step: changed ? 'fill' : openingStep(box, furthest), removed, droppedSizes };
}
