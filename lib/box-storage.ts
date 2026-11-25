import { flavourIds, type FlavourId } from '@/dictionaries';
import { isBoxSize, isEmpty, isFull, type Box, type Step } from '@/lib/box';

/**
 * The saved box (#29): one localStorage entry, `pops-box`, kept 24 hours from the last change. It holds a format version, the box
 * size, each slot as a flavour id or empty, the add order, the furthest step reached and the time of the last change; never prices,
 * flavour names, the language or the summary. Every read and write is wrapped, so storage that throws (private mode, blocked site
 * data) just means no saved box. Takes a Storage-like object and the time, so nothing here reads the clock.
 */

export const SAVED_BOX_KEY = 'pops-box';
const VERSION = 1;
/** Kept this long after the last change (adding or taking out a pop, or a size change; not reading or sending) */
export const SAVED_BOX_MS = 24 * 60 * 60 * 1000;

export type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface SavedBox {
  box: Box;
  /** The furthest step reached */
  furthest: Step;
  /** When the box last changed (ms since the epoch). Pass the old time when only the step moved, so the clock doesn't restart. */
  changedAt: number;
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

/** Saves the box, or deletes the entry when there's no box or nothing in it */
export function saveBox(storage: StorageLike, saved: SavedBox | null): void {
  if (!saved || isEmpty(saved.box)) return remove(storage);
  const { box, furthest, changedAt } = saved;
  write(storage, { v: VERSION, size: box.size, slots: [...box.slots], order: [...box.order], step: furthest, changed: changedAt });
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
  if (!slots.every((slot) => slot === null || (typeof slot === 'string' && slot.length > 0))) return false;
  if (!Array.isArray(order) || new Set(order).size !== order.length) return false;
  if (!order.every((i) => Number.isInteger(i) && slots[i] != null)) return false;
  return order.length === slots.filter((slot) => slot !== null).length && order.length > 0;
}

/**
 * Reads the saved box at `now`. Null when there is none; an expired, unreadable or invalid record is deleted on the way. Pops of
 * flavours no longer in `menu` come out (gaps stay), are listed in `removed`, and the record is rewritten without them, keeping its
 * time. Reading never restarts the clock.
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
  if (!isRecord(parsed) || now - parsed.changed >= SAVED_BOX_MS) {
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
  if (removed.length > 0) saveBox(storage, { box, furthest, changedAt: parsed.changed });

  return { box, furthest, changedAt: parsed.changed, step: removed.length > 0 ? 2 : restoredStep(box, furthest), removed };
}
