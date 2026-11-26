import { flavourIds, type FlavourId } from '@/dictionaries';
import { isBoxSize, isEmpty, isFull, type Box, type Step } from '@/lib/box';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';

/**
 * The saved box (#29): one localStorage entry, `pops-box`, kept 24 hours from the last change. It holds a format version, the box
 * size, each slot as a flavour id or empty, the add order, the furthest step reached and the time of the last change; never prices,
 * flavour names, the language or the summary. Every read and write is wrapped, so storage that throws (private mode, blocked site
 * data) just means no saved box. Takes a Storage-like object and the time, so nothing here reads the clock.
 *
 * The clock: only a change to the box (adding or taking out a pop, a size change) restarts the 24 hours. Opening, reading, sending
 * or moving between steps doesn't, so a box can't live forever by being visited. saveBox keeps that rule: say whether the box
 * changed, and it keeps the stored time when it didn't.
 */

export { SAVED_BOX_KEY };
const VERSION = 1;
/** Kept this long after the last change */
export const SAVED_BOX_MS = 24 * 60 * 60 * 1000;
/** A last change further ahead of `now` than this is a wrong clock or a forged record: deleted, or it would never expire */
const CLOCK_SLACK_MS = 5 * 60 * 1000;
/** What a flavour id looks like (lib/flavours ids): lower-case words joined by hyphens. Anything else in a slot is a bad record. */
const FLAVOUR_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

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
  /** The step to open on: 3 for a full box that reached it, otherwise 2 */
  step: 2 | 3;
  /** Ids of flavours the record held that are no longer on the menu, in slot order; their pops came out, leaving gaps */
  removed: string[];
}

/** The record as stored */
interface SavedBoxRecord {
  v: typeof VERSION;
  size: Box['size'];
  slots: (string | null)[];
  order: number[];
  step: Step;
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
  return { v: VERSION, size: box.size, slots: [...box.slots], order: [...box.order], step: furthest, changed };
}

/** The stored record's time of last change, if there is a readable record ("Start over" keeps it for its Undo) */
export function storedChange(storage: StorageLike): number | null {
  try {
    const raw = storage.getItem(SAVED_BOX_KEY);
    const parsed: unknown = raw === null ? null : JSON.parse(raw);
    return isRecord(parsed) ? parsed.changed : null;
  } catch {
    return null;
  }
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

/** The step a restored box opens on: step 3 only for a full box that reached it */
export function restoredStep(box: Box, furthest: Step): 2 | 3 {
  return furthest === 3 && isFull(box) ? 3 : 2;
}

function isRecord(value: unknown): value is SavedBoxRecord {
  if (typeof value !== 'object' || value === null) return false;
  const r = value as Record<string, unknown>;
  if (r.v !== VERSION || !isBoxSize(r.size)) return false;
  if (r.step !== 1 && r.step !== 2 && r.step !== 3) return false;
  if (typeof r.changed !== 'number' || !Number.isFinite(r.changed)) return false;
  const { slots, order } = r;
  if (!Array.isArray(slots) || slots.length !== r.size) return false;
  if (!slots.every((slot) => slot === null || (typeof slot === 'string' && FLAVOUR_ID.test(slot)))) return false;
  if (!Array.isArray(order) || new Set(order).size !== order.length) return false;
  if (!order.every((i) => Number.isInteger(i) && slots[i] != null)) return false;
  return order.length === slots.filter((slot) => slot !== null).length && order.length > 0;
}

/**
 * Reads the saved box at `now`. Reading never restarts the clock.
 * - None saved, or storage throws: null.
 * - Expired (24 h or more since the last change), a last change more than 5 min in the future, unreadable JSON, or a record that
 *   doesn't hold together (version, size, slots, add order, step): deleted, null. The section starts at step 1.
 * - Pops of flavours no longer in `menu` come out, leaving gaps. Their ids are listed in `removed` (in slot order), the box opens on
 *   step 2, and the record is rewritten without them, keeping its time. If every pop was off the menu, the box comes back empty
 *   (still on step 2, so the visitor sees why) and the record is deleted, as for any empty box. An id the dictionaries can't name
 *   makes box-text's offMenuLine return null; the UI then shows the plain restored line.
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
  if (!isRecord(parsed) || now - parsed.changed >= SAVED_BOX_MS || parsed.changed - now > CLOCK_SLACK_MS) {
    remove(storage);
    return null;
  }

  const removed: string[] = [];
  const slots = parsed.slots.map((slot) => {
    if (slot === null || menu.includes(slot)) return slot as FlavourId | null;
    if (!removed.includes(slot)) removed.push(slot);
    return null;
  });
  const box: Box = { size: parsed.size, slots, order: parsed.order.filter((i) => slots[i] !== null) };
  const furthest: Step = parsed.step === 1 ? 2 : parsed.step;
  if (removed.length > 0) {
    if (isEmpty(box)) remove(storage);
    else write(storage, toRecord({ box, furthest }, parsed.changed));
  }

  return { box, furthest, step: removed.length > 0 ? 2 : restoredStep(box, furthest), removed };
}
