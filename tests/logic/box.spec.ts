import { expect, test } from '@playwright/test';
import type { FlavourId } from '../../dictionaries';
import {
  activeControls,
  addPop,
  boxSizes,
  canGoTo,
  DEFAULT_SHORTCUT_SHAPE,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  flavourCounts,
  hasSamplePrice,
  isBoxSize,
  mixRest,
  nextSize,
  openingStep,
  popCounts,
  reachableSteps,
  sizeUpAndAdd,
  staggerDelays,
  startBox,
  stepForBox,
  takeOutPop,
  takeOutSlot,
  type Box,
  type BoxSize,
  type Pop,
} from './frozen';
import type { PopShape } from '../../lib/pop-shape';

/*
 * The box's rules as plain state changes (#25 "Rules", #27, #30 "Many pops at once", #31 "box.spec.ts", and the box-size rework:
 * every even size from 6 to 24, pops in three pop shapes, one slot each). Pops are written as a letter, R Raspberry, B Blueberry,
 * C Salted caramel, S Strawberry & cream, V Vanilla bean, L Lemon, for a cake pop; with d for a disc (Ld) or c for a cakesicle
 * (Lc); _ an empty slot.
 */
const letters: Record<string, FlavourId> = { R: 'raspberry', B: 'blueberry', C: 'caramel', S: 'strawberry', V: 'vanilla', L: 'lemon' };
const shapes: Record<string, PopShape> = { '': 'cakepop', d: 'disc', c: 'cakesicle' };
const R = 'R', B = 'B', C = 'C', S = 'S', V = 'V', L = 'L', _ = '_';

/** "Ld" → a Lemon disc */
function pop(code: string): Pop {
  return { flavour: letters[code[0]], shape: shapes[code.slice(1)] };
}
/** The box's slots written back as codes */
function show(box: Box): string[] {
  return box.slots.map((p) => (p ? `${Object.keys(letters).find((k) => letters[k] === p.flavour)}${p.shape === 'cakepop' ? '' : p.shape[0]}` : _));
}
function add(box: Box, ...codes: string[]): Box {
  return codes.map(pop).reduce((b, p) => addPop(b, p.flavour, p.shape).box, box);
}
const boxOf = (size: BoxSize, ...codes: string[]) => add(emptyBox(size), ...codes);
const times = (code: string, n: number): string[] => Array<string>(n).fill(code);

test.describe('box sizes', () => {
  test('every even number from 6 to 24; the section opens on an empty 6', () => {
    expect(boxSizes).toEqual([6, 8, 10, 12, 14, 16, 18, 20, 22, 24]);
    expect([5, 7, 25, 26, 0, '12', null].map((size) => isBoxSize(size))).toEqual([false, false, false, false, false, false, false]);
    expect(startBox).toEqual(emptyBox(6));
  });

  test('the next size up is two more, and a 24 has none', () => {
    expect(boxSizes.map((size) => nextSize(size))).toEqual([8, 10, 12, 14, 16, 18, 20, 22, 24, null]);
  });
});

test.describe('adding and taking out', () => {
  test('a pop goes into the first empty slot whatever its shape; taking one out leaves a gap; the next pop fills it', () => {
    let box = boxOf(6, R, 'Bd', 'Cc');
    expect(show(box)).toEqual([R, 'Bd', 'Cc', _, _, _]);
    box = takeOutSlot(box, 1);
    expect(show(box)).toEqual([R, _, 'Cc', _, _, _]);
    box = add(box, L);
    expect(show(box)).toEqual([R, L, 'Cc', _, _, _]);
    box = add(box, 'Vc');
    expect(show(box)).toEqual([R, L, 'Cc', 'Vc', _, _]);
  });

  test('− takes out the newest pop of that flavour and that pop shape, wherever it sits', () => {
    // R into 0, Rl into 1, R into 2; slot 0 out; a new R fills slot 0 and is now the newest cake pop R
    let box = takeOutSlot(boxOf(6, R, 'Rc', R), 0);
    box = add(box, R);
    expect(show(box)).toEqual([R, 'Rc', R, _, _, _]);
    expect(show(takeOutPop(box, 'raspberry', 'cakepop'))).toEqual([_, 'Rc', R, _, _, _]);
    expect(show(takeOutPop(box, 'raspberry', 'cakesicle'))).toEqual([R, _, R, _, _, _]);
  });

  test('− with none of that pop changes nothing; tapping an empty slot changes nothing', () => {
    const box = boxOf(6, R, B);
    expect(takeOutPop(box, 'lemon', 'cakepop')).toBe(box);
    expect(takeOutPop(box, 'raspberry', 'disc')).toBe(box);
    expect(takeOutSlot(box, 4)).toBe(box);
  });

  test('adding to a full box changes nothing and offers the next size up', () => {
    const six = boxOf(6, ...times(L, 6));
    expect(addPop(six, 'raspberry', 'disc')).toEqual({ box: six, full: true, nextSize: 8 });
    const twelve = boxOf(12, ...times('Ld', 12));
    expect(addPop(twelve, 'raspberry', 'cakepop')).toEqual({ box: twelve, full: true, nextSize: 14 });
    const twentyFour = boxOf(24, ...times('Lc', 24));
    expect(addPop(twentyFour, 'raspberry', 'cakesicle')).toEqual({ box: twentyFour, full: true, nextSize: null });
  });

  test('"Make it a box of 8" keeps every pop and adds the pop that didn’t fit', () => {
    const box = sizeUpAndAdd(boxOf(6, ...times(L, 6)), 'raspberry', 'cakesicle');
    expect(box?.size).toBe(8);
    expect(show(box as Box)).toEqual([L, L, L, L, L, L, 'Rc', _]);
  });

  test('a 24 has no size up', () => {
    expect(sizeUpAndAdd(boxOf(24, ...times(L, 24)), 'raspberry', 'cakepop')).toBeNull();
  });
});

test.describe('counting', () => {
  test('per flavour (any pop shape) and per flavour and pop shape', () => {
    const box = boxOf(12, R, 'Rd', 'Rc', R, 'Ld');
    expect(flavourCounts(box)).toEqual({ raspberry: 4, blueberry: 0, caramel: 0, strawberry: 0, vanilla: 0, lemon: 1 });
    expect(popCounts(box).raspberry).toEqual({ disc: 1, cakepop: 2, cakesicle: 1 });
    expect(popCounts(box).lemon).toEqual({ disc: 1, cakepop: 0, cakesicle: 0 });
    expect(popCounts(box).vanilla).toEqual({ disc: 0, cakepop: 0, cakesicle: 0 });
  });

  test('a box with a stand-in price in it (any disc or cakesicle, while those are placeholders) is a sample', () => {
    expect(hasSamplePrice(boxOf(6, R, L))).toBe(false);
    expect(hasSamplePrice(boxOf(6, R, 'Ld'))).toBe(true);
    expect(hasSamplePrice(emptyBox(6))).toBe(false);
  });
});

test.describe('changing size', () => {
  test('size down takes out the newest pops that no longer fit, newest first, and lays the rest in again in the order added', () => {
    const before = boxOf(12, R, R, B, C, S, V, 'Vd', L, 'Lc');
    const { box, removed } = changeSize(before, 6);
    expect(box.size).toBe(6);
    expect(show(box)).toEqual([R, R, B, C, S, V]);
    expect(removed).toEqual([pop('Lc'), pop(L), pop('Vd')]);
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
    const before = takeOutSlot(boxOf(6, R, B, 'Cc'), 1);
    const { box, removed } = changeSize(before, 14);
    expect(removed).toEqual([]);
    expect(show(box)).toEqual([R, 'Cc', ...times(_, 12)]);
    expect(changeSize(before, 6).box).toBe(before);
  });

  test('from the box before a slider drag: down to 6 and back up to 12 puts every pop back', () => {
    const origin = boxOf(12, ...times(R, 4), ...times('Ld', 6));
    const down = changeSize(origin, 6);
    expect(down.removed).toHaveLength(4);
    // the builder works each step out from the origin, so going back up loses nothing
    expect(changeSize(origin, 12).box).toBe(origin);
    expect(show(changeSize(origin, 10).box)).toEqual([R, R, R, R, 'Ld', 'Ld', 'Ld', 'Ld', 'Ld', 'Ld']);
  });

  test('Undo restores the exact box: slots, gaps and add order', () => {
    let before = takeOutSlot(boxOf(12, R, B, C, S, V, L, R, B), 2);
    before = add(before, 'Ld');
    const snapshot = structuredClone(before);
    const { box } = changeSize(before, 6);
    expect(box).not.toEqual(before);
    // the box it was given is untouched: it is the Undo snapshot
    expect(before).toEqual(snapshot);
    const undo = before;
    // the restored box still knows its newest pop: − on Lemon disc takes out the one in slot 2
    expect(show(takeOutPop(undo, 'lemon', 'disc'))).toEqual([R, B, _, S, V, L, R, B, _, _, _, _]);
  });
});

test.describe('shortcuts', () => {
  test('they fill and mix in cake pops until the visitor picks another pop shape', () => {
    expect(DEFAULT_SHORTCUT_SHAPE).toBe('cakepop');
  });

  test('"Fill the rest with Lemon" fills every empty slot with Lemon, in the pop shape given', () => {
    const before = takeOutSlot(boxOf(12, R, B), 0);
    const snapshot = structuredClone(before);
    const box = fillRest(before, 'lemon', 'disc');
    expect(show(box)).toEqual(['Ld', B, ...times('Ld', 10)]);
    expect(before).toEqual(snapshot);
  });

  test('"Mix the rest evenly" on an empty 6: one of each, in flavour-guide order', () => {
    expect(show(mixRest(emptyBox(6), 'cakepop'))).toEqual([R, B, C, S, V, L]);
  });

  test('"Mix the rest evenly" on an empty 12 in discs: two of each', () => {
    expect(show(mixRest(emptyBox(12), 'disc'))).toEqual(['Rd', 'Bd', 'Cd', 'Sd', 'Vd', 'Ld', 'Rd', 'Bd', 'Cd', 'Sd', 'Vd', 'Ld']);
  });

  test('"Mix the rest evenly" on an empty 24: four of each', () => {
    expect(show(mixRest(emptyBox(24), 'cakepop'))).toEqual([
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
    ]);
  });

  test('"Mix the rest evenly" on a 16: as even as 16 allows, the first in the guide getting the extra', () => {
    expect(show(mixRest(emptyBox(16), 'cakepop'))).toEqual([R, B, C, S, V, L, R, B, C, S, V, L, R, B, C, S]);
  });

  test('"Mix the rest evenly" counts the pops already in whatever their shape', () => {
    // 3 Raspberry (one cakesicle) and 4 Lemon (two discs) in a 12: 5 empty go to Blueberry, caramel, Strawberry, Vanilla, then Blueberry
    const box = mixRest(boxOf(12, R, 'Rc', R, L, 'Ld', L, 'Ld'), 'cakepop');
    expect(show(box)).toEqual([R, 'Rc', R, L, 'Ld', L, 'Ld', B, C, S, V, B]);
  });

  test('"Mix the rest evenly" on a 6 with gaps fills the gaps', () => {
    const before = takeOutSlot(boxOf(6, L, L, L), 1);
    expect(show(mixRest(before, 'cakesicle'))).toEqual([L, 'Rc', L, 'Bc', 'Cc', 'Sc']);
  });

  test('"Mix the rest evenly" on a 24 with 6 Raspberry and 6 caramel: three each of the other four', () => {
    const box = mixRest(boxOf(24, ...times(R, 6), ...times(C, 6)), 'cakepop');
    expect(show(box)).toEqual([
      R, R, R, R, R, R,
      C, C, C, C, C, C,
      B, S, V, L, B, S,
      V, L, B, S, V, L,
    ]);
  });

  test('Clear empties the box; Undo restores it', () => {
    const before = takeOutSlot(boxOf(12, R, B, C, L), 1);
    const snapshot = structuredClone(before);
    const box = clearBox(before);
    expect(box).toEqual(emptyBox(12));
    expect(before).toEqual(snapshot);
  });
});

test.describe('what is active when', () => {
  test('an empty box: add, Fill and Mix; no Clear, no "See your box", no −', () => {
    const active = activeControls(emptyBox(6));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: false, seeYourBox: false });
    expect(Object.values(active.takeOut).flatMap(Object.values).some(Boolean)).toBe(false);
  });

  test('a part-filled box: everything but "See your box"; − only for the pops in it, by flavour and pop shape', () => {
    const active = activeControls(boxOf(6, R, 'Lc'));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: true, seeYourBox: false });
    expect(active.takeOut.raspberry).toEqual({ disc: false, cakepop: true, cakesicle: false });
    expect(active.takeOut.lemon).toEqual({ disc: false, cakepop: false, cakesicle: true });
    expect(active.takeOut.vanilla).toEqual({ disc: false, cakepop: false, cakesicle: false });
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

  test('the step bar: filling always; "Your box" whenever the box is full, as "See your box"', () => {
    expect(reachableSteps(emptyBox(6))).toEqual(['fill']);
    expect(reachableSteps(boxOf(6, R))).toEqual(['fill']);
    expect(reachableSteps(boxOf(6, ...times(R, 6)))).toEqual(['fill', 'done']);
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
  test('canGoTo: filling always; "Your box" for a full box', () => {
    expect(canGoTo(emptyBox(6), 'fill')).toBe(true);
    expect(canGoTo(boxOf(6, R), 'done')).toBe(false);
    expect(canGoTo(boxOf(6, ...times(R, 6)), 'done')).toBe(true);
  });
  test('openingStep, the one rule: "Your box" only for a full box that had reached it', () => {
    expect(openingStep(boxOf(6, ...times(R, 6)), 'done')).toBe('done');
    expect(openingStep(boxOf(6, ...times(R, 6)), 'fill')).toBe('fill');
    expect(openingStep(boxOf(6, ...times(R, 5)), 'done')).toBe('fill');
  });
  test('stepForBox: "Your box" only for a full box that reached it; else filling', () => {
    expect(stepForBox(boxOf(6, R), 'done', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(R, 6)), 'fill', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(R, 6)), 'done', 'done')).toBe('done');
    expect(stepForBox(emptyBox(12), 'fill', 'fill')).toBe('fill');
  });
});
