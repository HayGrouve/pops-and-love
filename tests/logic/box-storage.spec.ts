import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, clearBox, emptyBox, openingStep as restoredStep, takeOutSlot, type Box, type BoxSize, type Pop } from '../../lib/box';
import { clearSavedBox, loadBox, SAVED_BOX_KEY, saveBox, type StorageLike } from '../../lib/box-storage';
import type { PopSize } from '../../lib/pop-size';

/*
 * The saved box (#29, #31 "box-storage.spec.ts"): one localStorage entry, `pops-box`, kept 24 hours from the last change. Storage is
 * a fake (a Map), time is a number passed in. Records are written out by hand: version 2 stores each slot as [flavour, pop size];
 * version 1 (the three-step flow's) stored a flavour id per slot and steps 1 to 3, and is migrated.
 */
const R: FlavourId = 'raspberry';
const C: FlavourId = 'caramel';
const L: FlavourId = 'lemon';
const V: FlavourId = 'vanilla';
const _ = null;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const T = Date.UTC(2026, 10, 25, 9, 0, 0);

/** A pop in the box (`size` Classic unless given), and the same pop as a stored slot */
const pop = (flavour: FlavourId, size: PopSize = 'classic'): Pop => ({ flavour, size });
const stored = (flavour: string, size: PopSize = 'classic') => [flavour, size];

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

/** Classic pops unless a Pop is given */
function boxOf(size: BoxSize, ...pops: (FlavourId | Pop)[]): Box {
  return pops
    .map((p) => (typeof p === 'string' ? pop(p) : p))
    .reduce((box, p) => addPop(box, p.flavour, p.size).box, emptyBox(size));
}
const record = (storage: FakeStorage) => JSON.parse(storage.getItem(SAVED_BOX_KEY) ?? 'null');
function plant(storage: FakeStorage, value: unknown) {
  storage.setItem(SAVED_BOX_KEY, typeof value === 'string' ? value : JSON.stringify(value));
}
/** A version-2 record with one Classic Raspberry in a box of 6, filling, changed at T; `with` changes any field */
const v2 = (fields: Record<string, unknown> = {}) => ({
  v: 2,
  size: 6,
  slots: [stored(R), _, _, _, _, _],
  order: [0],
  step: 'fill',
  changed: T,
  ...fields,
});

test('the key is pops-box', () => {
  expect(SAVED_BOX_KEY).toBe('pops-box');
});

test.describe('write then read', () => {
  test('gives back the same box: version, size, slots with gaps and pop sizes, add order, furthest step, last change', () => {
    const storage = new FakeStorage();
    // R 0, Large L 1, Mini C 2, then slot 1 out: a gap, add order R C
    const box = takeOutSlot(boxOf(6, R, pop(L, 'large'), pop(C, 'mini')), 1);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    expect(record(storage)).toEqual({
      v: 2,
      size: 6,
      slots: [stored(R), _, stored(C, 'mini'), _, _, _],
      order: [0, 2],
      step: 'fill',
      changed: T,
    });
    expect(loadBox(storage, T + HOUR)).toEqual({ box, furthest: 'fill', step: 'fill', removed: [], droppedSizes: false });
  });

  test('every box size from 6 to 24 round-trips', () => {
    for (const size of [6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const) {
      const storage = new FakeStorage();
      const box = boxOf(size, pop(R, 'large'), L);
      saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
      expect(loadBox(storage, T)?.box, String(size)).toEqual(box);
    }
  });

  test('the record never holds prices, flavour or pop size names, the language or the summary', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R, R, R, L, L, pop(L, 'mini')), furthest: 'done' }, { now: T, changed: true });
    const raw = storage.getItem(SAVED_BOX_KEY) ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['changed', 'order', 'size', 'slots', 'step', 'v']);
    const absent = ['Raspberry', 'Малина', 'Lemon', 'Лимон', 'Classic', 'Мини', '290', '2.9', '€', 'Price', 'Цена', '"bg"', '"en"', 'locale'];
    for (const text of absent) expect(raw, text).not.toContain(text);
  });
});

test.describe('a version-1 record (the three-step flow) is migrated, not dropped', () => {
  test('its pops become Classic, its size stays, step 2 becomes filling; rewritten as version 2 with its time', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 12, slots: [R, _, L, ...Array(9).fill(_)], order: [2, 0], step: 2, changed: T });
    const restored = loadBox(storage, T + HOUR);
    expect(restored).toEqual({
      box: { size: 12, slots: [pop(R), _, pop(L), ...Array(9).fill(_)], order: [2, 0] },
      furthest: 'fill',
      step: 'fill',
      removed: [],
      droppedSizes: false,
    });
    expect(record(storage)).toEqual({
      v: 2,
      size: 12,
      slots: [stored(R), _, stored(L), ...Array(9).fill(_)],
      order: [2, 0],
      step: 'fill',
      changed: T,
    });
  });

  test('a full box that reached step 3 opens on "Your box"; step 1 becomes filling', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, R, R, L, L, L], order: [0, 1, 2, 3, 4, 5], step: 3, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'done', step: 'done' });
    plant(storage, { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 1, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'fill', step: 'fill' });
  });

  test('step 3 with a box that isn’t full (a hand-edited or half-saved record) opens on filling', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, R, _, _, _, _], order: [0, 1], step: 3, changed: T });
    expect(loadBox(storage, T)).toMatchObject({ furthest: 'done', step: 'fill' });
  });

  test('a last change in the future is a bad record, as for version 2', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2, changed: T + 6 * MINUTE });
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a box of 24 keeps its size', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 24, slots: [V, ...Array(23).fill(_)], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T)?.box.size).toBe(24);
  });

  test('its clock carries on: still expired 24 h after its last change', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('flavours no longer on the menu still come out, named', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, L, _, _, _, _], order: [0, 1], step: 2, changed: T });
    const restored = loadBox(storage, T, flavourIds.filter((id) => id !== 'lemon'));
    expect(restored).toMatchObject({ removed: ['lemon'], step: 'fill' });
    expect(record(storage)).toEqual(v2());
  });

  test('a version-1 record that doesn’t hold together is still a bad record (an 8 never existed then)', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 8, slots: [R, ...Array(7).fill(_)], order: [0], step: 2, changed: T });
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('expiry: 24 hours from the last change', () => {
  test('kept at 23 h 59 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR + 59 * MINUTE)?.box.slots).toEqual([pop(R), _, _, _, _, _]);
  });

  test('deleted on read after 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('reading doesn’t restart the clock', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR)).not.toBeNull();
    expect(record(storage).changed).toBe(T);
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
  });

  test('the exact boundary: kept 1 ms before 24 h, deleted at 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR - 1)).not.toBeNull();
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a save that changed nothing in the box (only the step) keeps the last change’s time', () => {
    const storage = new FakeStorage();
    const box = boxOf(6, R, R, R, L, L, L);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box, furthest: 'done' }, { now: T + 2 * HOUR, changed: false });
    expect(record(storage)).toMatchObject({ step: 'done', changed: T });
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
  });

  test('a save that changed nothing, with no record yet, starts the clock now', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: false });
    expect(record(storage).changed).toBe(T);
  });

  test('a last change in the future (a wrong clock) is a bad record; up to 5 min ahead is tolerated', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ changed: T + 4 * MINUTE }));
    expect(loadBox(storage, T)).not.toBeNull();
    plant(storage, v2({ changed: T + 6 * MINUTE }));
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a change does: saved again at 23 h, it is kept at 24 h 1 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box: boxOf(6, R, L), furthest: 'fill' }, { now: T + 23 * HOUR, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)?.box.slots).toEqual([pop(R), pop(L), _, _, _, _]);
  });
});

test.describe('an empty box deletes the entry', () => {
  test('no box', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, null, { now: T, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('nothing left after Clear', () => {
    const storage = new FakeStorage();
    const box = boxOf(12, R, L);
    saveBox(storage, { box, furthest: 'fill' }, { now: T, changed: true });
    saveBox(storage, { box: clearBox(box).box, furthest: 'fill' }, { now: T + MINUTE, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('"Start over" deletes it', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 'fill' }, { now: T, changed: true });
    clearSavedBox(storage);
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a flavour no longer on the menu', () => {
  test('its pops come out, the gaps stay, the box opens on the fill step, and it is named', () => {
    const storage = new FakeStorage();
    // a full 6 that reached "Your box": R L L C V L, added in slot order, one Lemon a Large
    const slots = [stored(R), stored(L), stored(L, 'large'), stored(C, 'mini'), stored(V), stored(L)];
    plant(storage, v2({ slots, order: [0, 1, 2, 3, 4, 5], step: 'done' }));
    const menu = flavourIds.filter((id) => id !== 'lemon');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [pop(R), _, _, pop(C, 'mini'), pop(V), _], order: [0, 3, 4] });
    expect(restored?.step).toBe('fill');
    expect(restored?.removed).toEqual(['lemon']);
  });

  test('several, and ids never on the menu, are all named; the record is rewritten without them, keeping its time', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(R), stored('pistachio'), stored(L), _, stored(C), _], order: [2, 0, 1, 4] }));
    const menu = flavourIds.filter((id) => id !== 'lemon');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [pop(R), _, _, _, pop(C), _], order: [0, 4] });
    expect(restored?.removed).toEqual(['pistachio', 'lemon']);
    expect(record(storage)).toEqual(v2({ slots: [stored(R), _, _, _, stored(C), _], order: [0, 4] }));
  });
});

test.describe('a pop size no longer on the menu', () => {
  test('only its pops come out, leaving gaps; the box opens on filling; the record is rewritten without them', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(R), stored(L, 'huge' as PopSize), stored(C, 'mini'), _, _, _], order: [0, 1, 2], step: 'done' }));
    const restored = loadBox(storage, T + HOUR);
    expect(restored).toEqual({
      box: { size: 6, slots: [pop(R), _, pop(C, 'mini'), _, _, _], order: [0, 2] },
      furthest: 'done',
      step: 'fill',
      removed: [],
      droppedSizes: true,
    });
    expect(record(storage)).toEqual(v2({ slots: [stored(R), _, stored(C, 'mini'), _, _, _], order: [0, 2], step: 'done' }));
  });

  test('every pop of an unknown size: an empty box, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(R, 'huge' as PopSize), _, _, _, _, _] }));
    expect(loadBox(storage, T)).toMatchObject({ box: emptyBox(6), droppedSizes: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a flavour no longer on the menu: edge cases', () => {
  test('every pop off the menu: an empty box on the fill step, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(L), stored(L), _, _, _, _], order: [0, 1] }));
    const restored = loadBox(storage, T + HOUR, flavourIds.filter((id) => id !== 'lemon'));
    expect(restored).toEqual({ box: emptyBox(6), furthest: 'fill', step: 'fill', removed: ['lemon'], droppedSizes: false });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a flavour-shaped id that was never on the menu, even a prototype key, is just removed', () => {
    const storage = new FakeStorage();
    plant(storage, v2({ slots: [stored(R), stored('constructor'), _, _, _, _], order: [0, 1] }));
    expect(loadBox(storage, T + HOUR)?.removed).toEqual(['constructor']);
  });
});

test.describe('bad records are deleted silently, and the section opens on an empty box', () => {
  const bad: [string, unknown][] = [
    ['an unknown version', v2({ v: 3 })],
    ['an odd size', v2({ size: 7, slots: [stored(R), _, _, _, _, _, _] })],
    ['a size past 24', v2({ size: 26, slots: [stored(R), ...Array(25).fill(_)] })],
    ['garbage JSON', '{"v":2,"size":6,'],
    ['not an object', '"pops"'],
    ['slots that don’t fit the size', v2({ slots: [stored(R), _, _] })],
    ['an add order that doesn’t match the slots', v2({ slots: [stored(R), stored(L), _, _, _, _] })],
    ['an add order naming an empty slot', v2({ order: [1] })],
    ['an unknown step', v2({ step: 3 })],
    ['a version-1 step number in a version-2 record', v2({ step: 2 })],
    ['no time', v2({ changed: undefined })],
    ['a slot that isn’t a flavour id', v2({ slots: [[7, 'classic'], _, _, _, _, _] })],
    ['a slot that is a bare flavour id (version 1’s shape)', v2({ slots: [R, _, _, _, _, _] })],
    ['a pop size id that isn’t a word', v2({ slots: [stored(R, 'Huge size' as PopSize), _, _, _, _, _] })],
    ['a slot with no pop size', v2({ slots: [[R], _, _, _, _, _] })],
    ['an empty box', v2({ slots: [_, _, _, _, _, _], order: [] })],
    ['a slot id that isn’t shaped like a flavour id', v2({ slots: [stored('__proto__'), _, _, _, _, _] })],
    ['a slot id with capitals or spaces', v2({ slots: [stored('Lemon tart'), _, _, _, _, _] })],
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
    const box = boxOf(6, R);
    expect(() => saveBox(throwing('setItem'), { box, furthest: 'fill' }, { now: T, changed: true })).not.toThrow();
    expect(addPop(box, L, 'classic').box.slots).toEqual([pop(R), pop(L), _, _, _, _]);
  });

  test('removeItem throws: no exception on a bad record, on an empty box or on Start over', () => {
    expect(loadBox(throwing('removeItem'), T)).toBeNull();
    expect(() => saveBox(throwing('removeItem'), null, { now: T, changed: true })).not.toThrow();
    expect(() => clearSavedBox(throwing('removeItem'))).not.toThrow();
  });
});

test.describe('which step a restored box opens on', () => {
  const full = boxOf(6, R, R, R, L, L, L);
  test('a full box that reached "Your box" → "Your box"', () => {
    expect(restoredStep(full, 'done')).toBe('done');
  });
  test('a full box that never reached it → filling', () => {
    expect(restoredStep(full, 'fill')).toBe('fill');
  });
  test('a part-filled box → filling', () => {
    expect(restoredStep(boxOf(6, R), 'done')).toBe('fill');
  });
  test('through loadBox', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: full, furthest: 'done' }, { now: T, changed: true });
    expect(loadBox(storage, T + HOUR)?.step).toBe('done');
  });
});
