import { expect, test } from '@playwright/test';
import type { FlavourId } from '../../dictionaries';
import {
  activeControls,
  addPop,
  boxSizes,
  canGoTo,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  flavourCounts,
  hasSamplePrice,
  isBoxSize,
  mixRest,
  nextSize,
  popCounts,
  reachableSteps,
  shortcutSize,
  sizeUpAndAdd,
  staggerDelays,
  startBox,
  stepForBox,
  takeOutPop,
  takeOutSlot,
  type Box,
  type BoxSize,
  type Pop,
} from '../../lib/box';
import type { PopSize } from '../../lib/pop-size';

/*
 * The box's rules as plain state changes (#25 "Rules", #27, #30 "Many pops at once", #31 "box.spec.ts", and the box-size rework:
 * every even size from 6 to 24, pops in three pop sizes, one slot each). Pops are written as a letter, R Raspberry, B Blueberry,
 * C Salted caramel, S Strawberry & cream, V Vanilla bean, L Lemon, for a Classic pop; with m for a Mini (Lm) or l for a Large (Ll);
 * _ an empty slot.
 */
const letters: Record<string, FlavourId> = { R: 'raspberry', B: 'blueberry', C: 'caramel', S: 'strawberry', V: 'vanilla', L: 'lemon' };
const sizes: Record<string, PopSize> = { '': 'classic', m: 'mini', l: 'large' };
const R = 'R', B = 'B', C = 'C', S = 'S', V = 'V', L = 'L', _ = '_';

/** "Lm" → a Mini Lemon */
function pop(code: string): Pop {
  return { flavour: letters[code[0]], size: sizes[code.slice(1)] };
}
/** The box's slots written back as codes */
function show(box: Box): string[] {
  return box.slots.map((p) => (p ? `${Object.keys(letters).find((k) => letters[k] === p.flavour)}${p.size === 'classic' ? '' : p.size[0]}` : _));
}
function add(box: Box, ...codes: string[]): Box {
  return codes.map(pop).reduce((b, p) => addPop(b, p.flavour, p.size).box, box);
}
const boxOf = (size: BoxSize, ...codes: string[]) => add(emptyBox(size), ...codes);
const times = (code: string, n: number): string[] => Array<string>(n).fill(code);

test.describe('box sizes', () => {
  test('every even number from 6 to 24; the section opens on an empty 6', () => {
    expect(boxSizes).toEqual([6, 8, 10, 12, 14, 16, 18, 20, 22, 24]);
    expect([5, 7, 25, 26, 0, '12', null].map(isBoxSize)).toEqual([false, false, false, false, false, false, false]);
    expect(startBox).toEqual(emptyBox(6));
  });

  test('the next size up is two more, and a 24 has none', () => {
    expect(boxSizes.map(nextSize)).toEqual([8, 10, 12, 14, 16, 18, 20, 22, 24, null]);
  });
});

test.describe('adding and taking out', () => {
  test('a pop goes into the first empty slot whatever its size; taking one out leaves a gap; the next pop fills it', () => {
    let box = boxOf(6, R, 'Bm', 'Cl');
    expect(show(box)).toEqual([R, 'Bm', 'Cl', _, _, _]);
    box = takeOutSlot(box, 1);
    expect(show(box)).toEqual([R, _, 'Cl', _, _, _]);
    box = add(box, L);
    expect(show(box)).toEqual([R, L, 'Cl', _, _, _]);
    box = add(box, 'Vl');
    expect(show(box)).toEqual([R, L, 'Cl', 'Vl', _, _]);
  });

  test('− takes out the newest pop of that flavour and that pop size, wherever it sits', () => {
    // R into 0, Rl into 1, R into 2; slot 0 out; a new R fills slot 0 and is now the newest Classic R
    let box = takeOutSlot(boxOf(6, R, 'Rl', R), 0);
    box = add(box, R);
    expect(show(box)).toEqual([R, 'Rl', R, _, _, _]);
    expect(show(takeOutPop(box, 'raspberry', 'classic'))).toEqual([_, 'Rl', R, _, _, _]);
    expect(show(takeOutPop(box, 'raspberry', 'large'))).toEqual([R, _, R, _, _, _]);
  });

  test('− with none of that pop changes nothing; tapping an empty slot changes nothing', () => {
    const box = boxOf(6, R, B);
    expect(takeOutPop(box, 'lemon', 'classic')).toBe(box);
    expect(takeOutPop(box, 'raspberry', 'mini')).toBe(box);
    expect(takeOutSlot(box, 4)).toBe(box);
  });

  test('adding to a full box changes nothing and offers the next size up', () => {
    const six = boxOf(6, ...times(L, 6));
    expect(addPop(six, 'raspberry', 'mini')).toEqual({ box: six, full: true, nextSize: 8 });
    const twelve = boxOf(12, ...times('Lm', 12));
    expect(addPop(twelve, 'raspberry', 'classic')).toEqual({ box: twelve, full: true, nextSize: 14 });
    const twentyFour = boxOf(24, ...times('Ll', 24));
    expect(addPop(twentyFour, 'raspberry', 'large')).toEqual({ box: twentyFour, full: true, nextSize: null });
  });

  test('"Make it a box of 8" keeps every pop and adds the pop that didn’t fit', () => {
    const box = sizeUpAndAdd(boxOf(6, ...times(L, 6)), 'raspberry', 'large');
    expect(box?.size).toBe(8);
    expect(show(box as Box)).toEqual([L, L, L, L, L, L, 'Rl', _]);
  });

  test('a 24 has no size up', () => {
    expect(sizeUpAndAdd(boxOf(24, ...times(L, 24)), 'raspberry', 'classic')).toBeNull();
  });
});

test.describe('counting', () => {
  test('per flavour (any pop size) and per flavour and pop size', () => {
    const box = boxOf(12, R, 'Rm', 'Rl', R, 'Lm');
    expect(flavourCounts(box)).toEqual({ raspberry: 4, blueberry: 0, caramel: 0, strawberry: 0, vanilla: 0, lemon: 1 });
    expect(popCounts(box).raspberry).toEqual({ mini: 1, classic: 2, large: 1 });
    expect(popCounts(box).lemon).toEqual({ mini: 1, classic: 0, large: 0 });
    expect(popCounts(box).vanilla).toEqual({ mini: 0, classic: 0, large: 0 });
  });

  test('a box with a stand-in price in it (any Mini or Large, while those are placeholders) is a sample', () => {
    expect(hasSamplePrice(boxOf(6, R, L))).toBe(false);
    expect(hasSamplePrice(boxOf(6, R, 'Lm'))).toBe(true);
    expect(hasSamplePrice(emptyBox(6))).toBe(false);
  });
});

test.describe('changing size', () => {
  test('size down takes out the newest pops that no longer fit, newest first, and lays the rest in again in the order added', () => {
    const before = boxOf(12, R, R, B, C, S, V, 'Vm', L, 'Ll');
    const { box, removed, undo } = changeSize(before, 6);
    expect(box.size).toBe(6);
    expect(show(box)).toEqual([R, R, B, C, S, V]);
    expect(removed).toEqual([pop('Ll'), pop(L), pop('Vm')]);
    expect(undo).toBe(before);
  });

  test('size down by two, to any even size', () => {
    const before = boxOf(10, ...times(R, 9));
    const { box, removed } = changeSize(before, 8);
    expect(box.size).toBe(8);
    expect(show(box)).toEqual(times(R, 8));
    expect(removed).toEqual([pop(R)]);
  });

  test('size down closes gaps: the pops keep their add order from the first slot', () => {
    // R 0, B 1, C 2; slot 1 out; S fills 1; then V, L, L, R into 3–6. Add order: R C S V L L R
    let before = takeOutSlot(boxOf(12, R, B, C), 1);
    before = add(before, S, V, L, L, R);
    expect(show(before)).toEqual([R, S, C, V, L, L, R, _, _, _, _, _]);
    const { box, removed } = changeSize(before, 6);
    expect(show(box)).toEqual([R, C, S, V, L, L]);
    expect(removed).toEqual([pop(R)]);
  });

  test('a pop that replaced another counts as newest', () => {
    // a full 12, slot 0 out, a Lemon fills slot 0: going down to 6, that first-slot Lemon is the first to come out
    let before = boxOf(12, R, B, C, S, V, L, R, B, C, S, V, L);
    before = add(takeOutSlot(before, 0), L);
    const { box, removed } = changeSize(before, 6);
    expect(removed.map((p) => p.flavour)).toEqual(['lemon', 'lemon', 'vanilla', 'strawberry', 'caramel', 'blueberry']);
    expect(show(box)).toEqual([B, C, S, V, L, R]);
  });

  test('size up keeps every pop; the same size changes nothing at all', () => {
    const before = takeOutSlot(boxOf(6, R, B, 'Cl'), 1);
    const { box, removed } = changeSize(before, 14);
    expect(removed).toEqual([]);
    expect(show(box)).toEqual([R, 'Cl', ...times(_, 12)]);
    expect(changeSize(before, 6).box).toBe(before);
  });

  test('from the box before a slider drag: down to 6 and back up to 12 puts every pop back', () => {
    const origin = boxOf(12, ...times(R, 4), ...times('Lm', 6));
    const down = changeSize(origin, 6);
    expect(down.removed).toHaveLength(4);
    // the builder works each step out from the origin, so going back up loses nothing
    expect(changeSize(origin, 12).box).toBe(origin);
    expect(show(changeSize(origin, 10).box)).toEqual([R, R, R, R, 'Lm', 'Lm', 'Lm', 'Lm', 'Lm', 'Lm']);
  });

  test('Undo restores the exact box: slots, gaps and add order', () => {
    let before = takeOutSlot(boxOf(12, R, B, C, S, V, L, R, B), 2);
    before = add(before, 'Lm');
    const { box, undo } = changeSize(before, 6);
    expect(box).not.toEqual(before);
    expect(undo).toEqual(before);
    // the restored box still knows its newest pop: − on Mini Lemon takes out the one in slot 2
    expect(show(takeOutPop(undo, 'lemon', 'mini'))).toEqual([R, B, _, S, V, L, R, B, _, _, _, _]);
  });
});

test.describe('shortcuts', () => {
  test('they use the newest pop’s pop size, or Classic in an empty box', () => {
    expect(shortcutSize(emptyBox(6))).toBe('classic');
    expect(shortcutSize(boxOf(6, 'Rm', 'Ll'))).toBe('large');
    expect(shortcutSize(boxOf(6, 'Ll', 'Rm'))).toBe('mini');
    // the newest is by add order, not by slot: a Large into the gap at slot 0 is the newest
    expect(shortcutSize(add(takeOutSlot(boxOf(6, R, 'Bm'), 0), 'Vl'))).toBe('large');
  });

  test('"Fill the rest with Lemon" fills every empty slot with Lemon, in the pop size given', () => {
    const before = takeOutSlot(boxOf(12, R, B), 0);
    const { box, undo } = fillRest(before, 'lemon', 'mini');
    expect(show(box)).toEqual(['Lm', B, ...times('Lm', 10)]);
    expect(undo).toBe(before);
  });

  test('"Mix the rest evenly" on an empty 6: one of each, in flavour-guide order', () => {
    expect(show(mixRest(emptyBox(6), 'classic').box)).toEqual([R, B, C, S, V, L]);
  });

  test('"Mix the rest evenly" on an empty 12 in Minis: two of each', () => {
    expect(show(mixRest(emptyBox(12), 'mini').box)).toEqual(['Rm', 'Bm', 'Cm', 'Sm', 'Vm', 'Lm', 'Rm', 'Bm', 'Cm', 'Sm', 'Vm', 'Lm']);
  });

  test('"Mix the rest evenly" on an empty 24: four of each', () => {
    expect(show(mixRest(emptyBox(24), 'classic').box)).toEqual([
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
    ]);
  });

  test('"Mix the rest evenly" on a 16: as even as 16 allows, the first in the guide getting the extra', () => {
    expect(show(mixRest(emptyBox(16), 'classic').box)).toEqual([R, B, C, S, V, L, R, B, C, S, V, L, R, B, C, S]);
  });

  test('"Mix the rest evenly" counts the pops already in whatever their size', () => {
    // 3 Raspberry (one Large) and 4 Lemon (two Mini) in a 12: 5 empty go to Blueberry, caramel, Strawberry, Vanilla, then Blueberry
    const { box } = mixRest(boxOf(12, R, 'Rl', R, L, 'Lm', L, 'Lm'), 'classic');
    expect(show(box)).toEqual([R, 'Rl', R, L, 'Lm', L, 'Lm', B, C, S, V, B]);
  });

  test('"Mix the rest evenly" on a 6 with gaps fills the gaps', () => {
    const before = takeOutSlot(boxOf(6, L, L, L), 1);
    expect(show(mixRest(before, 'large').box)).toEqual([L, 'Rl', L, 'Bl', 'Cl', 'Sl']);
  });

  test('"Mix the rest evenly" on a 24 with 6 Raspberry and 6 caramel: three each of the other four', () => {
    const { box } = mixRest(boxOf(24, ...times(R, 6), ...times(C, 6)), 'classic');
    expect(show(box)).toEqual([
      R, R, R, R, R, R,
      C, C, C, C, C, C,
      B, S, V, L, B, S,
      V, L, B, S, V, L,
    ]);
  });

  test('Clear empties the box; Undo restores it', () => {
    const before = takeOutSlot(boxOf(12, R, B, C, L), 1);
    const { box, undo } = clearBox(before);
    expect(box).toEqual(emptyBox(12));
    expect(undo).toBe(before);
  });
});

test.describe('what is active when', () => {
  test('an empty box: add, Fill and Mix; no Clear, no "See your box", no −', () => {
    const active = activeControls(emptyBox(6));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: false, seeYourBox: false });
    expect(Object.values(active.takeOut).flatMap(Object.values).some(Boolean)).toBe(false);
  });

  test('a part-filled box: everything but "See your box"; − only for the pops in it, by flavour and pop size', () => {
    const active = activeControls(boxOf(6, R, 'Ll'));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: true, seeYourBox: false });
    expect(active.takeOut.raspberry).toEqual({ mini: false, classic: true, large: false });
    expect(active.takeOut.lemon).toEqual({ mini: false, classic: false, large: true });
    expect(active.takeOut.vanilla).toEqual({ mini: false, classic: false, large: false });
  });

  test('a full box: no add, no Fill, no Mix; Clear and "See your box"', () => {
    expect(activeControls(boxOf(6, ...times(V, 6)))).toMatchObject({
      add: false,
      fillRest: false,
      mixRest: false,
      clear: true,
      seeYourBox: true,
    });
  });

  test('the step bar: filling always; "Your box" once reached, and only with a full box', () => {
    const part = boxOf(6, R);
    const full = boxOf(6, ...times(R, 6));
    expect(reachableSteps(emptyBox(6), 'fill')).toEqual(['fill']);
    expect(reachableSteps(full, 'fill')).toEqual(['fill']);
    expect(reachableSteps(full, 'done')).toEqual(['fill', 'done']);
    expect(reachableSteps(part, 'done')).toEqual(['fill']);
  });
});

test.describe('stagger', () => {
  test('Fill and Mix: 28 ms apart, the whole spread capped at 360 ms', () => {
    expect(staggerDelays(1, 'drop')).toEqual([0]);
    expect(staggerDelays(6, 'drop')).toEqual([0, 28, 56, 84, 112, 140]);
    // 18 empty slots in a 24: 28 × 17 gaps = 476 ms would pass the cap, so 360 / 17 ≈ 21.18 ms apart and the last at 360 ms.
    // (#30's example says 20 ms, which is 360 / 18; its formula min(28, 360 / (n − 1)) and "the whole spread capped at 360 ms" win.)
    const eighteen = staggerDelays(18, 'drop');
    expect(eighteen[17]).toBeCloseTo(360, 6);
    expect(eighteen[1]).toBeCloseTo(21.176, 3);
  });

  test('Clear: 15 ms apart in reverse slot order, capped at 200 ms', () => {
    expect(staggerDelays(6, 'lift')).toEqual([75, 60, 45, 30, 15, 0]);
    const twentyFour = staggerDelays(24, 'lift');
    expect(twentyFour[0]).toBeCloseTo(200, 6);
    expect(twentyFour[23]).toBe(0);
    expect(twentyFour[22]).toBeCloseTo(8.696, 3);
  });
});

test.describe('where the builder may go', () => {
  test('canGoTo: filling always; "Your box" once reached with a full box, or the first time for a full box', () => {
    expect(canGoTo(emptyBox(6), 'fill', 'fill')).toBe(true);
    expect(canGoTo(boxOf(6, R), 'fill', 'done')).toBe(false);
    expect(canGoTo(boxOf(6, ...times(R, 6)), 'fill', 'done')).toBe(true);
    expect(canGoTo(boxOf(6, ...times(R, 5)), 'done', 'done')).toBe(false);
  });
  test('stepForBox: "Your box" only for a full box that reached it; else filling', () => {
    expect(stepForBox(boxOf(6, R), 'done', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(R, 6)), 'fill', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(R, 6)), 'done', 'done')).toBe('done');
    expect(stepForBox(emptyBox(12), 'fill', 'fill')).toBe('fill');
  });
});
