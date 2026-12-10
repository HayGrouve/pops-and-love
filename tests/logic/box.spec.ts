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
 * every even size from 6 to 24, pops in three pop shapes, one slot each). Pops are written as a letter, C Cocoa, V Vanilla,
 * B Brownie, R Red velvet, F Funfetti, O Oreo, for a cake pop; with d for a disc (Od) or c for a cakesicle
 * (Oc); _ an empty slot.
 */
const letters: Record<string, FlavourId> = { C: 'cocoa', V: 'vanilla', B: 'brownie', R: 'redvelvet', F: 'funfetti', O: 'oreo' };
const shapes: Record<string, PopShape> = { '': 'cakepop', d: 'disc', c: 'cakesicle' };
const C = 'C', V = 'V', B = 'B', R = 'R', F = 'F', O = 'O', _ = '_';

/** "Od" → an Oreo disc */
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
    let box = boxOf(6, C, 'Vd', 'Bc');
    expect(show(box)).toEqual([C, 'Vd', 'Bc', _, _, _]);
    box = takeOutSlot(box, 1);
    expect(show(box)).toEqual([C, _, 'Bc', _, _, _]);
    box = add(box, O);
    expect(show(box)).toEqual([C, O, 'Bc', _, _, _]);
    box = add(box, 'Fc');
    expect(show(box)).toEqual([C, O, 'Bc', 'Fc', _, _]);
  });

  test('− takes out the newest pop of that flavour and that pop shape, wherever it sits', () => {
    // C into 0, Rl into 1, C into 2; slot 0 out; a new C fills slot 0 and is now the newest cake pop C
    let box = takeOutSlot(boxOf(6, C, 'Cc', C), 0);
    box = add(box, C);
    expect(show(box)).toEqual([C, 'Cc', C, _, _, _]);
    expect(show(takeOutPop(box, 'cocoa', 'cakepop'))).toEqual([_, 'Cc', C, _, _, _]);
    expect(show(takeOutPop(box, 'cocoa', 'cakesicle'))).toEqual([C, _, C, _, _, _]);
  });

  test('− with none of that pop changes nothing; tapping an empty slot changes nothing', () => {
    const box = boxOf(6, C, V);
    expect(takeOutPop(box, 'oreo', 'cakepop')).toBe(box);
    expect(takeOutPop(box, 'cocoa', 'disc')).toBe(box);
    expect(takeOutSlot(box, 4)).toBe(box);
  });

  test('adding to a full box changes nothing and offers the next size up', () => {
    const six = boxOf(6, ...times(O, 6));
    expect(addPop(six, 'cocoa', 'disc')).toEqual({ box: six, full: true, nextSize: 8 });
    const twelve = boxOf(12, ...times('Od', 12));
    expect(addPop(twelve, 'cocoa', 'cakepop')).toEqual({ box: twelve, full: true, nextSize: 14 });
    const twentyFour = boxOf(24, ...times('Oc', 24));
    expect(addPop(twentyFour, 'cocoa', 'cakesicle')).toEqual({ box: twentyFour, full: true, nextSize: null });
  });

  test('"Make it a box of 8" keeps every pop and adds the pop that didn’t fit', () => {
    const box = sizeUpAndAdd(boxOf(6, ...times(O, 6)), 'cocoa', 'cakesicle');
    expect(box?.size).toBe(8);
    expect(show(box as Box)).toEqual([O, O, O, O, O, O, 'Cc', _]);
  });

  test('a 24 has no size up', () => {
    expect(sizeUpAndAdd(boxOf(24, ...times(O, 24)), 'cocoa', 'cakepop')).toBeNull();
  });
});

test.describe('counting', () => {
  test('per flavour (any pop shape) and per flavour and pop shape', () => {
    const box = boxOf(12, C, 'Cd', 'Cc', C, 'Od');
    expect(flavourCounts(box)).toEqual({ cocoa: 4, vanilla: 0, brownie: 0, redvelvet: 0, funfetti: 0, oreo: 1 });
    expect(popCounts(box).cocoa).toEqual({ disc: 1, cakepop: 2, cakesicle: 1 });
    expect(popCounts(box).oreo).toEqual({ disc: 1, cakepop: 0, cakesicle: 0 });
    expect(popCounts(box).funfetti).toEqual({ disc: 0, cakepop: 0, cakesicle: 0 });
  });

  test('a box with a stand-in price in it (any disc or cakesicle, while those are placeholders) is a sample', () => {
    expect(hasSamplePrice(boxOf(6, C, O))).toBe(false);
    expect(hasSamplePrice(boxOf(6, C, 'Od'))).toBe(true);
    expect(hasSamplePrice(emptyBox(6))).toBe(false);
  });
});

test.describe('changing size', () => {
  test('size down takes out the newest pops that no longer fit, newest first, and lays the rest in again in the order added', () => {
    const before = boxOf(12, C, C, V, B, R, F, 'Fd', O, 'Oc');
    const { box, removed } = changeSize(before, 6);
    expect(box.size).toBe(6);
    expect(show(box)).toEqual([C, C, V, B, R, F]);
    expect(removed).toEqual([pop('Oc'), pop(O), pop('Fd')]);
  });

  test('size down by two, to any even size', () => {
    const before = boxOf(10, ...times(C, 9));
    const { box, removed } = changeSize(before, 8);
    expect(box.size).toBe(8);
    expect(show(box)).toEqual(times(C, 8));
    expect(removed).toEqual([pop(C)]);
  });

  test('size down closes gaps: the pops keep their add order from the first slot', () => {
    // C 0, V 1, B 2; slot 1 out; R fills 1; then F, O, O, C into 3–6. Add order: C B R F O O C
    let before = takeOutSlot(boxOf(12, C, V, B), 1);
    before = add(before, R, F, O, O, C);
    expect(show(before)).toEqual([C, R, B, F, O, O, C, _, _, _, _, _]);
    const { box, removed } = changeSize(before, 6);
    expect(show(box)).toEqual([C, B, R, F, O, O]);
    expect(removed).toEqual([pop(C)]);
  });

  test('a pop that replaced another counts as newest', () => {
    // a full 12, slot 0 out, an Oreo fills slot 0: going down to 6, that first-slot Oreo is the first to come out
    let before = boxOf(12, C, V, B, R, F, O, C, V, B, R, F, O);
    before = add(takeOutSlot(before, 0), O);
    const { box, removed } = changeSize(before, 6);
    expect(removed.map((p) => p.flavour)).toEqual(['oreo', 'oreo', 'funfetti', 'redvelvet', 'brownie', 'vanilla']);
    expect(show(box)).toEqual([V, B, R, F, O, C]);
  });

  test('size up keeps every pop; the same size changes nothing at all', () => {
    const before = takeOutSlot(boxOf(6, C, V, 'Bc'), 1);
    const { box, removed } = changeSize(before, 14);
    expect(removed).toEqual([]);
    expect(show(box)).toEqual([C, 'Bc', ...times(_, 12)]);
    expect(changeSize(before, 6).box).toBe(before);
  });

  test('from the box before a slider drag: down to 6 and back up to 12 puts every pop back', () => {
    const origin = boxOf(12, ...times(C, 4), ...times('Od', 6));
    const down = changeSize(origin, 6);
    expect(down.removed).toHaveLength(4);
    // the builder works each step out from the origin, so going back up loses nothing
    expect(changeSize(origin, 12).box).toBe(origin);
    expect(show(changeSize(origin, 10).box)).toEqual([C, C, C, C, 'Od', 'Od', 'Od', 'Od', 'Od', 'Od']);
  });

  test('Undo restores the exact box: slots, gaps and add order', () => {
    let before = takeOutSlot(boxOf(12, C, V, B, R, F, O, C, V), 2);
    before = add(before, 'Od');
    const snapshot = structuredClone(before);
    const { box } = changeSize(before, 6);
    expect(box).not.toEqual(before);
    // the box it was given is untouched: it is the Undo snapshot
    expect(before).toEqual(snapshot);
    const undo = before;
    // the restored box still knows its newest pop: − on Oreo disc takes out the one in slot 2
    expect(show(takeOutPop(undo, 'oreo', 'disc'))).toEqual([C, V, _, R, F, O, C, V, _, _, _, _]);
  });
});

test.describe('shortcuts', () => {
  test('they fill and mix in cake pops until the visitor picks another pop shape', () => {
    expect(DEFAULT_SHORTCUT_SHAPE).toBe('cakepop');
  });

  test('"Fill the rest with Oreo" fills every empty slot with Oreo, in the pop shape given', () => {
    const before = takeOutSlot(boxOf(12, C, V), 0);
    const snapshot = structuredClone(before);
    const box = fillRest(before, 'oreo', 'disc');
    expect(show(box)).toEqual(['Od', V, ...times('Od', 10)]);
    expect(before).toEqual(snapshot);
  });

  test('"Mix the rest evenly" on an empty 6: one of each, in flavour-guide order', () => {
    expect(show(mixRest(emptyBox(6), 'cakepop'))).toEqual([C, V, B, R, F, O]);
  });

  test('"Mix the rest evenly" on an empty 12 in discs: two of each', () => {
    expect(show(mixRest(emptyBox(12), 'disc'))).toEqual(['Cd', 'Vd', 'Bd', 'Rd', 'Fd', 'Od', 'Cd', 'Vd', 'Bd', 'Rd', 'Fd', 'Od']);
  });

  test('"Mix the rest evenly" on an empty 24: four of each', () => {
    expect(show(mixRest(emptyBox(24), 'cakepop'))).toEqual([
      C, V, B, R, F, O,
      C, V, B, R, F, O,
      C, V, B, R, F, O,
      C, V, B, R, F, O,
    ]);
  });

  test('"Mix the rest evenly" on a 16: as even as 16 allows, the first in the guide getting the extra', () => {
    expect(show(mixRest(emptyBox(16), 'cakepop'))).toEqual([C, V, B, R, F, O, C, V, B, R, F, O, C, V, B, R]);
  });

  test('"Mix the rest evenly" counts the pops already in whatever their shape', () => {
    // 3 Cocoa (one cakesicle) and 4 Oreo (two discs) in a 12: 5 empty go to Vanilla, brownie, Red velvet, Funfetti, then Vanilla
    const box = mixRest(boxOf(12, C, 'Cc', C, O, 'Od', O, 'Od'), 'cakepop');
    expect(show(box)).toEqual([C, 'Cc', C, O, 'Od', O, 'Od', V, B, R, F, V]);
  });

  test('"Mix the rest evenly" on a 6 with gaps fills the gaps', () => {
    const before = takeOutSlot(boxOf(6, O, O, O), 1);
    expect(show(mixRest(before, 'cakesicle'))).toEqual([O, 'Cc', O, 'Vc', 'Bc', 'Rc']);
  });

  test('"Mix the rest evenly" on a 24 with 6 Cocoa and 6 brownie: three each of the other four', () => {
    const box = mixRest(boxOf(24, ...times(C, 6), ...times(B, 6)), 'cakepop');
    expect(show(box)).toEqual([
      C, C, C, C, C, C,
      B, B, B, B, B, B,
      V, R, F, O, V, R,
      F, O, V, R, F, O,
    ]);
  });

  test('Clear empties the box; Undo restores it', () => {
    const before = takeOutSlot(boxOf(12, C, V, B, O), 1);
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
    const active = activeControls(boxOf(6, C, 'Oc'));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: true, seeYourBox: false });
    expect(active.takeOut.cocoa).toEqual({ disc: false, cakepop: true, cakesicle: false });
    expect(active.takeOut.oreo).toEqual({ disc: false, cakepop: false, cakesicle: true });
    expect(active.takeOut.funfetti).toEqual({ disc: false, cakepop: false, cakesicle: false });
  });

  test('a full box: no add, no Fill, no Mix; Clear and "See your box"', () => {
    expect(activeControls(boxOf(6, ...times(F, 6)))).toMatchObject({
      add: false,
      fillRest: false,
      mixRest: false,
      clear: true,
      seeYourBox: true,
    });
  });

  test('the step bar: filling always; "Your box" whenever the box is full, as "See your box"', () => {
    expect(reachableSteps(emptyBox(6))).toEqual(['fill']);
    expect(reachableSteps(boxOf(6, C))).toEqual(['fill']);
    expect(reachableSteps(boxOf(6, ...times(C, 6)))).toEqual(['fill', 'done']);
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
    expect(canGoTo(boxOf(6, C), 'done')).toBe(false);
    expect(canGoTo(boxOf(6, ...times(C, 6)), 'done')).toBe(true);
  });
  test('openingStep, the one rule: "Your box" only for a full box that had reached it', () => {
    expect(openingStep(boxOf(6, ...times(C, 6)), 'done')).toBe('done');
    expect(openingStep(boxOf(6, ...times(C, 6)), 'fill')).toBe('fill');
    expect(openingStep(boxOf(6, ...times(C, 5)), 'done')).toBe('fill');
  });
  test('stepForBox: "Your box" only for a full box that reached it; else filling', () => {
    expect(stepForBox(boxOf(6, C), 'done', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(C, 6)), 'fill', 'done')).toBe('fill');
    expect(stepForBox(boxOf(6, ...times(C, 6)), 'done', 'done')).toBe('done');
    expect(stepForBox(emptyBox(12), 'fill', 'fill')).toBe('fill');
  });
});
