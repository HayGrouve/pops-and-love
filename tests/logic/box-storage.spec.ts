import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, clearBox, emptyBox, openingStep as restoredStep, takeOutSlot, type Box, type BoxSize, type Pop } from './frozen';
import { clearSavedBox, loadBox, SAVED_BOX_KEY, saveBox, type StorageLike } from './frozen';
import type { PopShape } from '../../lib/pop-shape';

const none = { date: null };

/*
 * The saved box (#29, #31 "box-storage.spec.ts"): one localStorage entry, `pops-box`, kept 24 hours from the last change. Storage is
 * a fake (a Map), time is a number passed in. Records are written out by hand: version 3 stores each slot as [flavour, pop shape];
 * version 2 (the pop sizes') stored [flavour, pop size] the same way, and version 1 (the three-step flow's) a flavour id per slot
 * and steps 1 to 3; both are migrated (#55).
 */
const C: FlavourId = 'cocoa';
const B: FlavourId = 'brownie';
const O: FlavourId = 'oreo';
const F: FlavourId = 'funfetti';
const _ = null;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const T = Date.UTC(2026, 10, 25, 9, 0, 0);

/** A pop in the box (a cake pop unless `shape` is given), and the same pop as a stored slot */
const pop = (flavour: FlavourId, shape: PopShape = 'cakepop'): Pop => ({ flavour, shape });
const stored = (flavour: string, shape: string = 'cakepop') => [flavour, shape];

class FakeStorage implements StorageLike {
  items = new Map<string, string>();
  getItem(key: string) {
    return this.items.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.items.set(key, value);
  }
  removeItem(key: string) {
    this.items.delete(key);
  }
}

/** Cake pops unless a Pop is given */
function boxOf(size: BoxSize, ...pops: (FlavourId | Pop)[]): Box {
  return pops
    .map((p) => (typeof p === 'string' ? pop(p) : p))
    .reduce((box, p) => addPop(box, p.flavour, p.shape).box, emptyBox(size));
}
const record = (storage: FakeStorage) => JSON.parse(storage.getItem(SAVED_BOX_KEY) ?? 'null');
function plant(storage: FakeStorage, value: unknown) {
  storage.setItem(SAVED_BOX_KEY, typeof value === 'string' ? value : JSON.stringify(value));
}
/** A version-3 record with one Cocoa cake pop in a box of 6, filling, changed at T; `fields` changes any field */
const v3 = (fields: Record<string, unknown> = {}) => ({
  v: 3,
  size: 6,
  slots: [stored(C), _, _, _, _, _],
  order: [0],
  step: 'fill',
  changed: T,
  ...fields,
});

test('the key is pops-box', () => {
  expect(SAVED_BOX_KEY).toBe('pops-box');
});

test.describe('write then read', () => {
  test('the day goes with the box; text typed for a day, or a bad stored one, is left out, the rest kept', () => {
    const storage = new FakeStorage();
    const box = boxOf(6, C);
    saveBox(storage, { box, furthest: 'done', handover: { date: '2026-12-20' } }, { now: T, changed: false });
    expect(record(storage)).toEqual(expect.objectContaining({ date: '2026-12-20' }));
    expect(loadBox(storage, T)?.handover).toEqual({ date: '2026-12-20' });
    saveBox(storage, { box, furthest: 'done', handover: { date: '13/12/2026' } }, { now: T, changed: false });
    expect(record(storage)).not.toHaveProperty('date');
    expect(loadBox(storage, T)?.handover).toEqual(none);
    storage.setItem(SAVED_BOX_KEY, JSON.stringify({ ...record(storage), date: '2026-02-30' }));
    expect(loadBox(storage, T)).toMatchObject({ box, handover: none });
  });

  test('a box saved while "Your box" still asked collect or delivery (until 2026-12-13) opens as it was, its way ignored', () => {
    const storage = new FakeStorage();
    const box = boxOf(6, C, C, C, C, C, C);
    saveBox(storage, { box, furthest: 'done', handover: { date: '2026-12-20' } }, { now: T, changed: false });
    for (const way of ['pickup', 'delivery', 'by drone']) {
      const old = { ...record(storage), way };
      storage.setItem(SAVED_BOX_KEY, JSON.stringify(old));
      // still version 3: the same box, step, day and clock, and nothing of the way
      expect(loadBox(storage, T + HOUR)).toEqual({ box, furthest: 'done', step: 'done', removed: [], droppedSizes: false, handover: { date: '2026-12-20' } });
      // read, not rewritten: the clock and the record stay; the next save leaves the way out
      expect(record(storage)).toEqual(old);
      saveBox(storage, { box, furthest: 'done', handover: { date: '2026-12-20' } }, { now: T + HOUR, changed: false });
      expect(record(storage)).not.toHaveProperty('way');
      expect(record(storage)).toMatchObject({ v: 3, changed: T, date: '2026-12-20' });
    }
  });

  test('gives back the same box: version, size, slots with gaps and pop shapes, add order, furthest step, last change', () => {
    const storage = new FakeStorage();
    // C 0, an Oreo cakesicle 1, a brownie disc 2, then slot 1 out: a gap, add order C B
    const box = takeOutSlot(boxOf(6, C, pop(O, 'cakesicle'), pop(B, 'disc')), 1);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    expect(record(storage)).toEqual({
      v: 3,
      size: 6,
      slots: [stored(C), _, stored(B, 'disc'), _, _, _],
      order: [0, 2],
      step: 'fill',
      changed: T,
    });
    expect(loadBox(storage, T + HOUR)).toEqual({ box, furthest: 'fill', step: 'fill', removed: [], droppedSizes: false, handover: none });
  });

  test('every box size from 6 to 24 round-trips', () => {
    for (const size of [6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const) {
      const storage = new FakeStorage();
      const box = boxOf(size, pop(C, 'cakesicle'), pop(O, 'disc'), O);
      saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
      expect(loadBox(storage, T)?.box, String(size)).toEqual(box);
    }
  });

  test('the record never holds prices, flavour or pop shape names, the language or the summary', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C, C, C, O, pop(O, 'cakesicle'), pop(O, 'disc')), furthest: 'done' }, { now: T, changed: true });
    const raw = storage.getItem(SAVED_BOX_KEY) ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['changed', 'order', 'size', 'slots', 'step', 'v']);
    const absent = ['Cocoa', 'Какао', 'Oreo', 'Орео', 'Cake pop', 'Disc', 'Близалка', 'Ескимо', '290', '2.9', '€', 'Price', 'Цена', '"bg"', '"en"', 'locale'];
    for (const text of absent) expect(raw, text).not.toContain(text);
  });
});

test.describe('a version-1 record (the three-step flow) is migrated, not dropped', () => {
  test('its pops become cake pops, its size stays, step 2 becomes filling; rewritten as version 3 with its time', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 12, slots: [C, _, O, ...Array(9).fill(_)], order: [2, 0], step: 2, changed: T });
    const restored = loadBox(storage, T + HOUR);
    expect(restored).toEqual({
      box: { size: 12, slots: [pop(C), _, pop(O), ...Array(9).fill(_)], order: [2, 0] },
      furthest: 'fill',
      step: 'fill',
      removed: [],
      droppedSizes: false,
      handover: none,
    });
    expect(record(storage)).toEqual({
      v: 3,
      size: 12,
      slots: [stored(C), _, stored(O), ...Array(9).fill(_)],
      order: [2, 0],
      step: 'fill',
      changed: T,
    });
  });

  test('a full box that reached step 3 opens on "Your box"; step 1 becomes filling', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [C, C, C, O, O, O], order: [0, 1, 2, 3, 4, 5], step: 3, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'done', step: 'done' });
    plant(storage, { v: 1, size: 6, slots: [C, _, _, _, _, _], order: [0], step: 1, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'fill', step: 'fill' });
  });

  test('step 3 with a box that isn’t full (a hand-edited or half-saved record) opens on filling', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [C, C, _, _, _, _], order: [0, 1], step: 3, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'done', step: 'fill' });
  });

  test('a last change in the future is a bad record, as for version 3', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [C, _, _, _, _, _], order: [0], step: 2, changed: T + 6 * MINUTE });
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a box of 24 keeps its size', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 24, slots: [F, ...Array(23).fill(_)], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T)?.box.size).toBe(24);
  });

  test('its clock carries on: still expired 24 h after its last change', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [C, _, _, _, _, _], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('flavours no longer on the menu still come out, named', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [C, O, _, _, _, _], order: [0, 1], step: 2, changed: T });
    const restored = loadBox(storage, T, flavourIds.filter((id) => id !== 'oreo'));
    expect(restored).toMatchObject({ removed: ['oreo'], step: 'fill' });
    expect(record(storage)).toEqual(v3());
  });

  test('a version-1 record that doesn’t hold together is still a bad record (an 8 never existed then)', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 8, slots: [C, ...Array(7).fill(_)], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('expiry: 24 hours from the last change', () => {
  test('kept at 23 h 59 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR + 59 * MINUTE)?.box.slots).toEqual([pop(C), _, _, _, _, _]);
  });

  test('deleted on read after 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('reading doesn’t restart the clock', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR)).not.toBeNull();
    expect(record(storage).changed).toBe(T);
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
  });

  test('the exact boundary: kept 1 ms before 24 h, deleted at 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR - 1)).not.toBeNull();
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a save that changed nothing in the box (only the step) keeps the last change’s time', () => {
    const storage = new FakeStorage();
    const box = boxOf(6, C, C, C, O, O, O);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box, furthest: 'done' }, { now: T + 2 * HOUR, changed: false });
    expect(record(storage)).toMatchObject({ step: 'done', changed: T });
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
  });

  test('a save that changed nothing, with no record yet, starts the clock now', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: false });
    expect(record(storage).changed).toBe(T);
  });

  test('a last change in the future (a wrong clock) is a bad record; up to 5 min ahead is tolerated', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ changed: T + 4 * MINUTE }));
    expect(loadBox(storage, T)).not.toBeNull();
    plant(storage, v3({ changed: T + 6 * MINUTE }));
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a change does: saved again at 23 h, it is kept at 24 h 1 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box: boxOf(6, C, O), furthest: 'fill' }, { now: T + 23 * HOUR, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)?.box.slots).toEqual([pop(C), pop(O), _, _, _, _]);
  });
});

test.describe('an empty box deletes the entry', () => {
  test('no box', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, null, { now: T, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('nothing left after Clear', () => {
    const storage = new FakeStorage();
    const box = boxOf(12, C, O);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box: clearBox(box), furthest: 'fill' }, { now: T + MINUTE, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('"Start over" deletes it', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, C), furthest: 'fill' }, { now: T, changed: true });
    clearSavedBox(storage);
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a flavour no longer on the menu', () => {
  test('its pops come out, the gaps stay, the box opens on the fill step, and it is named', () => {
    const storage = new FakeStorage();
    // a full 6 that reached "Your box": C O O B F O, added in slot order, one Oreo a cakesicle and the brownie a disc
    const slots = [stored(C), stored(O), stored(O, 'cakesicle'), stored(B, 'disc'), stored(F), stored(O)];
    plant(storage, v3({ slots, order: [0, 1, 2, 3, 4, 5], step: 'done' }));
    const menu = flavourIds.filter((id) => id !== 'oreo');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [pop(C), _, _, pop(B, 'disc'), pop(F), _], order: [0, 3, 4] });
    expect(restored?.step).toBe('fill');
    expect(restored?.removed).toEqual(['oreo']);
  });

  test('several, and ids never on the menu, are all named; the record is rewritten without them, keeping its time', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(C), stored('pistachio'), stored(O), _, stored(B), _], order: [2, 0, 1, 4] }));
    const menu = flavourIds.filter((id) => id !== 'oreo');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [pop(C), _, _, _, pop(B), _], order: [0, 4] });
    expect(restored?.removed).toEqual(['pistachio', 'oreo']);
    expect(record(storage)).toEqual(v3({ slots: [stored(C), _, _, _, stored(B), _], order: [0, 4] }));
  });
});

test.describe('a box saved before the flavours changed (2026-12-11)', () => {
  test('the five that left come out with the real menu and are named; vanilla, still on it, stays', () => {
    const storage = new FakeStorage();
    const slots = [stored('raspberry'), stored('blueberry', 'disc'), stored('caramel'), stored('strawberry', 'cakesicle'), stored('vanilla', 'disc'), stored('lemon')];
    plant(storage, v3({ slots, order: [0, 1, 2, 3, 4, 5], step: 'done' }));
    const restored = loadBox(storage, T + HOUR);
    expect(restored?.box).toEqual({ size: 6, slots: [_, _, _, _, pop('vanilla', 'disc'), _], order: [4] });
    expect(restored?.step).toBe('fill');
    expect(restored?.removed).toEqual(['raspberry', 'blueberry', 'caramel', 'strawberry', 'lemon']);
  });
});

test.describe('a version-2 record (the pop sizes) is migrated: a Classic is a cake pop, a Mini or a Large comes out with the note', () => {
  /** A version-2 record: the same layout, each slot's second id a pop size */
  const v2 = (fields: Record<string, unknown> = {}) => ({ ...v3(), v: 2, slots: [stored(C, 'classic'), _, _, _, _, _], ...fields });

  test('Classic pops come back as cake pops, on their step; rewritten as version 3 with their time, nothing said', () => {
    const storage = new FakeStorage();
    const slots = [stored(C, 'classic'), stored(C, 'classic'), stored(O, 'classic'), stored(O, 'classic'), stored(F, 'classic'), stored(B, 'classic')];
    plant(storage, v2({ slots, order: [5, 0, 1, 2, 3, 4], step: 'done' }));
    expect(loadBox(storage, T + HOUR)).toEqual({
      box: { size: 6, slots: [pop(C), pop(C), pop(O), pop(O), pop(F), pop(B)], order: [5, 0, 1, 2, 3, 4] },
      furthest: 'done',
      step: 'done',
      removed: [],
      droppedSizes: false,
      handover: none,
    });
    expect(record(storage)).toEqual(
      v3({ slots: [stored(C), stored(C), stored(O), stored(O), stored(F), stored(B)], order: [5, 0, 1, 2, 3, 4], step: 'done' }),
    );
  });

  test('Mini and Large pops come out, leaving gaps (`droppedSizes`, the note); the box opens on filling; the record is rewritten', () => {
    const storage = new FakeStorage();
    const slots = [stored(C, 'classic'), stored(O, 'large'), stored(B, 'mini'), stored(F, 'classic'), _, _];
    plant(storage, v2({ slots, order: [0, 1, 2, 3], step: 'done', changed: T - HOUR }));
    expect(loadBox(storage, T + HOUR)).toEqual({
      box: { size: 6, slots: [pop(C), _, _, pop(F), _, _], order: [0, 3] },
      furthest: 'done',
      step: 'fill',
      removed: [],
      droppedSizes: true,
      handover: none,
    });
    // a Large is never turned into a cakesicle, nor a Mini into a disc: they are gone, and the time is the record's own
    expect(record(storage)).toEqual(v3({ slots: [stored(C), _, _, stored(F), _, _], order: [0, 3], step: 'done', changed: T - HOUR }));
  });

  test('a box of only Minis and Larges: an empty box with the note, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(C, 'mini'), stored(O, 'large'), _, _, _, _], order: [1, 0] }));
    expect(loadBox(storage, T)).toEqual({ box: emptyBox(6), furthest: 'fill', step: 'fill', removed: [], droppedSizes: true, handover: none });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a flavour off the menu and a Large in the same box: both come out, both said', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(C, 'classic'), stored(O, 'classic'), stored(F, 'large'), _, _, _], order: [0, 1, 2] }));
    const restored = loadBox(storage, T, flavourIds.filter((id) => id !== 'oreo'));
    expect(restored).toMatchObject({ box: { slots: [pop(C), _, _, _, _, _], order: [0] }, removed: ['oreo'], droppedSizes: true, handover: none });
    expect(record(storage)).toEqual(v3());
  });

  test('its clock carries on: still expired 24 h after its last change', () => {
    const storage = new FakeStorage();
    plant(storage, v2());
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a version-2 record that doesn’t hold together is still a bad record', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ order: [1] }));
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a pop shape id that isn’t one of the three', () => {
  test('only its pops come out, leaving gaps; the box opens on filling; the record is rewritten without them', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(C), stored(O, 'huge'), stored(B, 'disc'), _, _, _], order: [0, 1, 2], step: 'done' }));
    const restored = loadBox(storage, T + HOUR);
    expect(restored).toEqual({
      box: { size: 6, slots: [pop(C), _, pop(B, 'disc'), _, _, _], order: [0, 2] },
      furthest: 'done',
      step: 'fill',
      removed: [],
      droppedSizes: true,
      handover: none,
    });
    expect(record(storage)).toEqual(v3({ slots: [stored(C), _, stored(B, 'disc'), _, _, _], order: [0, 2], step: 'done' }));
  });

  test('a version-3 record’s `classic`, `mini` or `large` is no pop shape either (only version 2 maps a Classic)', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(C, 'classic'), stored(O, 'mini'), stored(F), _, _, _], order: [0, 1, 2] }));
    expect(loadBox(storage, T)).toMatchObject({ box: { slots: [_, _, pop(F), _, _, _], order: [2] }, droppedSizes: true, handover: none });
  });

  test('every pop of an unknown shape: an empty box, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(C, 'huge'), _, _, _, _, _] }));
    expect(loadBox(storage, T)).toMatchObject({ box: emptyBox(6), droppedSizes: true, handover: none });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a flavour no longer on the menu: edge cases', () => {
  test('every pop off the menu: an empty box on the fill step, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(O), stored(O), _, _, _, _], order: [0, 1] }));
    const restored = loadBox(storage, T + HOUR, flavourIds.filter((id) => id !== 'oreo'));
    expect(restored).toEqual({ box: emptyBox(6), furthest: 'fill', step: 'fill', removed: ['oreo'], droppedSizes: false, handover: none });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a flavour-shaped id that was never on the menu, even a prototype key, is just removed', () => {
    const storage = new FakeStorage();
    plant(storage, v3({ slots: [stored(C), stored('constructor'), _, _, _, _], order: [0, 1] }));
    expect(loadBox(storage, T + HOUR)?.removed).toEqual(['constructor']);
  });
});

test.describe('bad records are deleted silently, and the section opens on an empty box', () => {
  const bad: [string, unknown][] = [
    ['an unknown version', v3({ v: 4 })],
    ['an odd size', v3({ size: 7, slots: [stored(C), _, _, _, _, _, _] })],
    ['a size past 24', v3({ size: 26, slots: [stored(C), ...Array(25).fill(_)] })],
    ['garbage JSON', '{"v":3,"size":6,'],
    ['not an object', '"pops"'],
    ['slots that don’t fit the size', v3({ slots: [stored(C), _, _] })],
    ['an add order that doesn’t match the slots', v3({ slots: [stored(C), stored(O), _, _, _, _] })],
    ['an add order naming an empty slot', v3({ order: [1] })],
    ['an unknown step', v3({ step: 3 })],
    ['a version-1 step number in a version-3 record', v3({ step: 2 })],
    ['no time', v3({ changed: undefined })],
    ['a slot that isn’t a flavour id', v3({ slots: [[7, 'cakepop'], _, _, _, _, _] })],
    ['a slot that is a bare flavour id (version 1’s shape)', v3({ slots: [C, _, _, _, _, _] })],
    ['a pop shape id that isn’t a word', v3({ slots: [stored(C, 'Cake pop'), _, _, _, _, _] })],
    ['a slot with no pop shape', v3({ slots: [[C], _, _, _, _, _] })],
    ['an empty box', v3({ slots: [_, _, _, _, _, _], order: [] })],
    ['a slot id that isn’t shaped like a flavour id', v3({ slots: [stored('__proto__'), _, _, _, _, _] })],
    ['a slot id with capitals or spaces', v3({ slots: [stored('Oreo tart'), _, _, _, _, _] })],
  ];
  for (const [name, value] of bad) {
    test(name, () => {
      const storage = new FakeStorage();
      plant(storage, value);
      expect(loadBox(storage, T + HOUR)).toBeNull();
      expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
    });
  }

  test('nothing saved', () => {
    expect(loadBox(new FakeStorage(), T)).toBeNull();
  });
});

test.describe('storage that throws (Safari private mode, blocked site data)', () => {
  const throwing = (method: keyof StorageLike): StorageLike => {
    const storage = new FakeStorage();
    plant(storage, '{garbage');
    storage[method] = () => {
      throw new DOMException('The operation is insecure.', 'SecurityError');
    };
    return storage;
  };

  test('getItem throws: no box, no exception', () => {
    expect(loadBox(throwing('getItem'), T)).toBeNull();
  });

  test('setItem throws: no exception, and the box itself is untouched', () => {
    const box = boxOf(6, C);
    expect(() => saveBox(throwing('setItem'), { box, furthest: 'fill' }, { now: T, changed: true })).not.toThrow();
    expect(addPop(box, O, 'cakepop').box.slots).toEqual([pop(C), pop(O), _, _, _, _]);
  });

  test('removeItem throws: no exception on a bad record, on an empty box or on Start over', () => {
    expect(loadBox(throwing('removeItem'), T)).toBeNull();
    expect(() => saveBox(throwing('removeItem'), null, { now: T, changed: true })).not.toThrow();
    expect(() => clearSavedBox(throwing('removeItem'))).not.toThrow();
  });
});

test.describe('which step a restored box opens on', () => {
  const full = boxOf(6, C, C, C, O, O, O);
  test('a full box that reached "Your box" → "Your box"', () => {
    expect(restoredStep(full, 'done')).toBe('done');
  });
  test('a full box that never reached it → filling', () => {
    expect(restoredStep(full, 'fill')).toBe('fill');
  });
  test('a part-filled box → filling', () => {
    expect(restoredStep(boxOf(6, C), 'done')).toBe('fill');
  });
  test('through loadBox', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: full, furthest: 'done' }, { now: T, changed: true });
    expect(loadBox(storage, T + HOUR)?.step).toBe('done');
  });
});
