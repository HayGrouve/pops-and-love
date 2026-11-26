import { expect, test } from '@playwright/test';
import { flavourIds, type FlavourId } from '../../dictionaries';
import { addPop, clearBox, emptyBox, takeOutSlot, type Box, type BoxSize } from '../../lib/box';
import { clearSavedBox, loadBox, restoredStep, SAVED_BOX_KEY, saveBox, type StorageLike } from '../../lib/box-storage';

/*
 * The saved box (#29, #31 "box-storage.spec.ts"): one localStorage entry, `pops-box`, kept 24 hours from the last change. Storage is
 * a fake (a Map), time is a number passed in. Records are written out by hand.
 */
const R: FlavourId = 'raspberry';
const C: FlavourId = 'caramel';
const L: FlavourId = 'lemon';
const V: FlavourId = 'vanilla';
const _ = null;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const T = Date.UTC(2026, 10, 25, 9, 0, 0);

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

function boxOf(size: BoxSize, ...pops: FlavourId[]): Box {
  return pops.reduce((box, flavour) => addPop(box, flavour).box, emptyBox(size));
}
const record = (storage: FakeStorage) => JSON.parse(storage.getItem(SAVED_BOX_KEY) ?? 'null');
function plant(storage: FakeStorage, value: unknown) {
  storage.setItem(SAVED_BOX_KEY, typeof value === 'string' ? value : JSON.stringify(value));
}

test('the key is pops-box', () => {
  expect(SAVED_BOX_KEY).toBe('pops-box');
});

test.describe('write then read', () => {
  test('gives back the same box: version, size, slots with gaps, add order, furthest step, last change', () => {
    const storage = new FakeStorage();
    // R 0, L 1, C 2, then slot 1 out: a gap, add order R C
    const box = takeOutSlot(boxOf(6, R, L, C), 1);
    saveBox(storage, { box, furthest: 2 }, { now: T, changed: true });
    expect(record(storage)).toEqual({ v: 1, size: 6, slots: [R, _, C, _, _, _], order: [0, 2], step: 2, changed: T });
    expect(loadBox(storage, T + HOUR)).toEqual({ box, furthest: 2, step: 2, removed: [] });
  });

  test('the record never holds prices, flavour names, the language or the summary', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R, R, R, L, L, L), furthest: 3 }, { now: T, changed: true });
    const raw = storage.getItem(SAVED_BOX_KEY) ?? '';
    expect(Object.keys(JSON.parse(raw)).sort()).toEqual(['changed', 'order', 'size', 'slots', 'step', 'v']);
    for (const absent of ['Raspberry', 'Малина', 'Lemon', 'Лимон', '290', '2.9', '€', 'Price', 'Цена', '"bg"', '"en"', 'locale']) {
      expect(raw, absent).not.toContain(absent);
    }
  });
});

test.describe('expiry: 24 hours from the last change', () => {
  test('kept at 23 h 59 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR + 59 * MINUTE)?.box.slots).toEqual([R, _, _, _, _, _]);
  });

  test('deleted on read after 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('reading doesn’t restart the clock', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    expect(loadBox(storage, T + 23 * HOUR)).not.toBeNull();
    expect(record(storage).changed).toBe(T);
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)).toBeNull();
  });

  test('the exact boundary: kept 1 ms before 24 h, deleted at 24 h', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    expect(loadBox(storage, T + 24 * HOUR - 1)).not.toBeNull();
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a save that changed nothing in the box (only the step) keeps the last change’s time', () => {
    const storage = new FakeStorage();
    const box = boxOf(6, R, R, R, L, L, L);
    saveBox(storage, { box, furthest: 2 }, { now: T, changed: true });
    saveBox(storage, { box, furthest: 3 }, { now: T + 2 * HOUR, changed: false });
    expect(record(storage)).toMatchObject({ step: 3, changed: T });
    expect(loadBox(storage, T + 24 * HOUR)).toBeNull();
  });

  test('a save that changed nothing, with no record yet, starts the clock now', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: false });
    expect(record(storage).changed).toBe(T);
  });

  test('a last change in the future (a wrong clock) is a bad record; up to 5 min ahead is tolerated', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2, changed: T + 4 * MINUTE });
    expect(loadBox(storage, T)).not.toBeNull();
    plant(storage, { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2, changed: T + 6 * MINUTE });
    expect(loadBox(storage, T)).toBeNull();
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a change does: saved again at 23 h, it is kept at 24 h 1 min', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    saveBox(storage, { box: boxOf(6, R, L), furthest: 2 }, { now: T + 23 * HOUR, changed: true });
    expect(loadBox(storage, T + 24 * HOUR + MINUTE)?.box.slots).toEqual([R, L, _, _, _, _]);
  });
});

test.describe('an empty box deletes the entry', () => {
  test('no size chosen', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    saveBox(storage, null, { now: T, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('nothing left after Clear', () => {
    const storage = new FakeStorage();
    const box = boxOf(12, R, L);
    saveBox(storage, { box, furthest: 2 }, { now: T, changed: true });
    saveBox(storage, { box: clearBox(box).box, furthest: 2 }, { now: T + MINUTE, changed: true });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('"Start over" deletes it', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: boxOf(6, R), furthest: 2 }, { now: T, changed: true });
    clearSavedBox(storage);
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });
});

test.describe('a flavour no longer on the menu', () => {
  test('its pops come out, the gaps stay, the box opens on step 2, and it is named', () => {
    const storage = new FakeStorage();
    // a full 6 that reached step 3: R L L C V L, added in slot order
    plant(storage, { v: 1, size: 6, slots: [R, L, L, C, V, L], order: [0, 1, 2, 3, 4, 5], step: 3, changed: T });
    const menu = flavourIds.filter((id) => id !== 'lemon');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [R, _, _, C, V, _], order: [0, 3, 4] });
    expect(restored?.step).toBe(2);
    expect(restored?.removed).toEqual(['lemon']);
  });

  test('several, and ids never on the menu, are all named; the record is rewritten without them, keeping its time', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, 'pistachio', L, _, C, _], order: [2, 0, 1, 4], step: 2, changed: T });
    const menu = flavourIds.filter((id) => id !== 'lemon');
    const restored = loadBox(storage, T + HOUR, menu);
    expect(restored?.box).toEqual({ size: 6, slots: [R, _, _, _, C, _], order: [0, 4] });
    expect(restored?.removed).toEqual(['pistachio', 'lemon']);
    expect(record(storage)).toEqual({ v: 1, size: 6, slots: [R, _, _, _, C, _], order: [0, 4], step: 2, changed: T });
  });
});

test.describe('a flavour no longer on the menu: edge cases', () => {
  test('every pop off the menu: an empty box on step 2, the record deleted', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [L, L, _, _, _, _], order: [0, 1], step: 2, changed: T });
    const restored = loadBox(storage, T + HOUR, flavourIds.filter((id) => id !== 'lemon'));
    expect(restored).toEqual({ box: emptyBox(6), furthest: 2, step: 2, removed: ['lemon'] });
    expect(storage.getItem(SAVED_BOX_KEY)).toBeNull();
  });

  test('a flavour-shaped id that was never on the menu, even a prototype key, is just removed', () => {
    const storage = new FakeStorage();
    plant(storage, { v: 1, size: 6, slots: [R, 'constructor', _, _, _, _], order: [0, 1], step: 2, changed: T });
    expect(loadBox(storage, T + HOUR)?.removed).toEqual(['constructor']);
  });
});

test.describe('bad records are deleted silently, and the section starts at step 1', () => {
  const bad: [string, unknown][] = [
    ['an unknown version', { v: 2, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2, changed: T }],
    ['an unknown size', { v: 1, size: 8, slots: [R, _, _, _, _, _, _, _], order: [0], step: 2, changed: T }],
    ['garbage JSON', '{"v":1,"size":6,'],
    ['not an object', '"pops"'],
    ['slots that don’t fit the size', { v: 1, size: 6, slots: [R, _, _], order: [0], step: 2, changed: T }],
    ['an add order that doesn’t match the slots', { v: 1, size: 6, slots: [R, L, _, _, _, _], order: [0], step: 2, changed: T }],
    ['an add order naming an empty slot', { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [1], step: 2, changed: T }],
    ['an unknown step', { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 4, changed: T }],
    ['no time', { v: 1, size: 6, slots: [R, _, _, _, _, _], order: [0], step: 2 }],
    ['a slot that isn’t a flavour id', { v: 1, size: 6, slots: [7, _, _, _, _, _], order: [0], step: 2, changed: T }],
    ['an empty box', { v: 1, size: 6, slots: [_, _, _, _, _, _], order: [], step: 2, changed: T }],
    ['a slot id that isn’t shaped like a flavour id', { v: 1, size: 6, slots: ['__proto__', _, _, _, _, _], order: [0], step: 2, changed: T }],
    ['a slot id with capitals or spaces', { v: 1, size: 6, slots: ['Lemon tart', _, _, _, _, _], order: [0], step: 2, changed: T }],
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
    expect(() => saveBox(throwing('setItem'), { box, furthest: 2 }, { now: T, changed: true })).not.toThrow();
    expect(addPop(box, L).box.slots).toEqual([R, L, _, _, _, _]);
  });

  test('removeItem throws: no exception on a bad record, on an empty box or on Start over', () => {
    expect(loadBox(throwing('removeItem'), T)).toBeNull();
    expect(() => saveBox(throwing('removeItem'), null, { now: T, changed: true })).not.toThrow();
    expect(() => clearSavedBox(throwing('removeItem'))).not.toThrow();
  });
});

test.describe('which step a restored box opens on', () => {
  const full = boxOf(6, R, R, R, L, L, L);
  test('a full box that reached step 3 → step 3', () => {
    expect(restoredStep(full, 3)).toBe(3);
  });
  test('a full box that never reached step 3 → step 2', () => {
    expect(restoredStep(full, 2)).toBe(2);
  });
  test('a part-filled box → step 2', () => {
    expect(restoredStep(boxOf(6, R), 3)).toBe(2);
  });
  test('through loadBox', () => {
    const storage = new FakeStorage();
    saveBox(storage, { box: full, furthest: 3 }, { now: T, changed: true });
    expect(loadBox(storage, T + HOUR)?.step).toBe(3);
  });
});
