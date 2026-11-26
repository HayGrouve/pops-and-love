import { expect, test } from '@playwright/test';
import type { FlavourId } from '../../dictionaries';
import {
  activeControls,
  addPop,
  canGoTo,
  changeSize,
  clearBox,
  emptyBox,
  fillRest,
  mixRest,
  reachableSteps,
  sizeUpAndAdd,
  staggerDelays,
  stepForBox,
  takeOutFlavour,
  takeOutSlot,
  type Box,
  type BoxSize,
} from '../../lib/box';

/*
 * The box's rules as plain state changes (#25 "Rules", #27, #30 "Many pops at once", #31 "box.spec.ts"). Slots are written out by
 * hand: R Raspberry, B Blueberry, C Salted caramel, S Strawberry & cream, V Vanilla bean, L Lemon, _ an empty slot.
 */
const R: FlavourId = 'raspberry';
const B: FlavourId = 'blueberry';
const C: FlavourId = 'caramel';
const S: FlavourId = 'strawberry';
const V: FlavourId = 'vanilla';
const L: FlavourId = 'lemon';
const _ = null;

function add(box: Box, ...pops: FlavourId[]): Box {
  return pops.reduce((b, flavour) => addPop(b, flavour).box, box);
}
const boxOf = (size: BoxSize, ...pops: FlavourId[]) => add(emptyBox(size), ...pops);
const times = (flavour: FlavourId, n: number): FlavourId[] => Array<FlavourId>(n).fill(flavour);

test.describe('adding and taking out', () => {
  test('a pop goes into the first empty slot; taking one out leaves a gap; the next pop fills it', () => {
    let box = boxOf(6, R, B, C);
    expect(box.slots).toEqual([R, B, C, _, _, _]);
    box = takeOutSlot(box, 1);
    expect(box.slots).toEqual([R, _, C, _, _, _]);
    box = add(box, L);
    expect(box.slots).toEqual([R, L, C, _, _, _]);
    box = add(box, V);
    expect(box.slots).toEqual([R, L, C, V, _, _]);
  });

  test('− takes out that flavour’s newest pop, wherever it sits', () => {
    // R into 0, B into 1, R into 2; slot 0 out; a new R fills slot 0 and is now the newest R
    let box = takeOutSlot(boxOf(6, R, B, R), 0);
    box = add(box, R);
    expect(box.slots).toEqual([R, B, R, _, _, _]);
    expect(takeOutFlavour(box, R).slots).toEqual([_, B, R, _, _, _]);
  });

  test('− with none of that flavour changes nothing; tapping an empty slot changes nothing', () => {
    const box = boxOf(6, R, B);
    expect(takeOutFlavour(box, L)).toEqual(box);
    expect(takeOutSlot(box, 4)).toEqual(box);
  });

  test('adding to a full box changes nothing and offers the next size up', () => {
    const six = boxOf(6, ...times(L, 6));
    expect(addPop(six, R)).toEqual({ box: six, full: true, nextSize: 12 });
    const twelve = boxOf(12, ...times(L, 12));
    expect(addPop(twelve, R)).toEqual({ box: twelve, full: true, nextSize: 24 });
    const twentyFour = boxOf(24, ...times(L, 24));
    expect(addPop(twentyFour, R)).toEqual({ box: twentyFour, full: true, nextSize: null });
  });

  test('"Make it a box of 12" keeps every pop and adds the tapped flavour', () => {
    const box = sizeUpAndAdd(boxOf(6, ...times(L, 6)), R);
    expect(box?.size).toBe(12);
    expect(box?.slots).toEqual([L, L, L, L, L, L, R, _, _, _, _, _]);
  });

  test('a 24 has no size up', () => {
    expect(sizeUpAndAdd(boxOf(24, ...times(L, 24)), R)).toBeNull();
  });
});

test.describe('changing size', () => {
  test('size down takes out the newest pops that no longer fit, newest first, and lays the rest in again in the order added', () => {
    const before = boxOf(12, R, R, B, C, S, V, V, L, L);
    const { box, removed, undo } = changeSize(before, 6);
    expect(box.size).toBe(6);
    expect(box.slots).toEqual([R, R, B, C, S, V]);
    expect(removed).toEqual([L, L, V]);
    expect(undo).toEqual(before);
  });

  test('size down closes gaps: the pops keep their add order from the first slot', () => {
    // R 0, B 1, C 2; slot 1 out; S fills 1; then V, L, L, R into 3–6. Add order: R C S V L L R
    let before = takeOutSlot(boxOf(12, R, B, C), 1);
    before = add(before, S, V, L, L, R);
    expect(before.slots).toEqual([R, S, C, V, L, L, R, _, _, _, _, _]);
    const { box, removed } = changeSize(before, 6);
    expect(box.slots).toEqual([R, C, S, V, L, L]);
    expect(removed).toEqual([R]);
  });

  test('a pop that replaced another counts as newest', () => {
    // a full 12, slot 0 out, a Lemon fills slot 0: going down to 6, that first-slot Lemon is the first to come out
    let before = boxOf(12, R, B, C, S, V, L, R, B, C, S, V, L);
    before = add(takeOutSlot(before, 0), L);
    const { box, removed } = changeSize(before, 6);
    expect(removed).toEqual([L, L, V, S, C, B]);
    expect(box.slots).toEqual([B, C, S, V, L, R]);
  });

  test('size up keeps every pop', () => {
    const before = takeOutSlot(boxOf(6, R, B, C), 1);
    const { box, removed } = changeSize(before, 12);
    expect(removed).toEqual([]);
    expect(box.slots).toEqual([R, C, _, _, _, _, _, _, _, _, _, _]);
  });

  test('Undo restores the exact box: slots, gaps and add order', () => {
    let before = takeOutSlot(boxOf(12, R, B, C, S, V, L, R, B), 2);
    before = add(before, L);
    const { box, undo } = changeSize(before, 6);
    expect(box).not.toEqual(before);
    expect(undo).toEqual(before);
    // the restored box still knows its newest pop: − on Lemon takes out the one in slot 2
    expect(takeOutFlavour(undo, L).slots).toEqual([R, B, _, S, V, L, R, B, _, _, _, _]);
  });
});

test.describe('shortcuts', () => {
  test('"Fill the rest with Lemon" fills every empty slot with Lemon', () => {
    const before = takeOutSlot(boxOf(12, R, B), 0);
    const { box, undo } = fillRest(before, L);
    expect(box.slots).toEqual([L, B, L, L, L, L, L, L, L, L, L, L]);
    expect(undo).toEqual(before);
  });

  test('"Mix the rest evenly" on an empty 6: one of each, in flavour-guide order', () => {
    expect(mixRest(emptyBox(6)).box.slots).toEqual([R, B, C, S, V, L]);
  });

  test('"Mix the rest evenly" on an empty 12: two of each', () => {
    expect(mixRest(emptyBox(12)).box.slots).toEqual([R, B, C, S, V, L, R, B, C, S, V, L]);
  });

  test('"Mix the rest evenly" on an empty 24: four of each', () => {
    expect(mixRest(emptyBox(24)).box.slots).toEqual([
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
      R, B, C, S, V, L,
    ]);
  });

  test('"Mix the rest evenly" on a 12 with 3 Raspberry and 4 Lemon: the pops in stay, the fewest get the rest', () => {
    // 5 empty: Blueberry, caramel, Strawberry, Vanilla to 1 each, then the first of those at 1 (Blueberry) to 2
    const { box } = mixRest(boxOf(12, R, R, R, L, L, L, L));
    expect(box.slots).toEqual([R, R, R, L, L, L, L, B, C, S, V, B]);
  });

  test('"Mix the rest evenly" on a 6 with gaps fills the gaps', () => {
    const before = takeOutSlot(boxOf(6, L, L, L), 1);
    expect(mixRest(before).box.slots).toEqual([L, R, L, B, C, S]);
  });

  test('"Mix the rest evenly" on a 24 with 6 Raspberry and 6 caramel: three each of the other four', () => {
    const { box } = mixRest(boxOf(24, ...times(R, 6), ...times(C, 6)));
    expect(box.slots).toEqual([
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
    expect(undo).toEqual(before);
  });
});

test.describe('what is active when', () => {
  test('an empty box: add, Fill and Mix; no Clear, no "See your box", no −', () => {
    const active = activeControls(emptyBox(6));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: false, seeYourBox: false });
    expect(Object.values(active.takeOut).some(Boolean)).toBe(false);
  });

  test('a part-filled box: everything but "See your box"; − only for flavours in it', () => {
    const active = activeControls(boxOf(6, R, L));
    expect(active).toMatchObject({ add: true, fillRest: true, mixRest: true, clear: true, seeYourBox: false });
    expect(active.takeOut).toEqual({ raspberry: true, blueberry: false, caramel: false, strawberry: false, vanilla: false, lemon: true });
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

  test('the step bar reaches only steps already reached, and step 3 only with a full box', () => {
    const part = boxOf(6, R);
    const full = boxOf(6, ...times(R, 6));
    expect(reachableSteps(null, 1)).toEqual([1]);
    expect(reachableSteps(part, 2)).toEqual([1, 2]);
    expect(reachableSteps(full, 2)).toEqual([1, 2]);
    expect(reachableSteps(full, 3)).toEqual([1, 2, 3]);
    expect(reachableSteps(part, 3)).toEqual([1, 2]);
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
  test('canGoTo: steps already reached, and step 3 the first time only for a full box', () => {
    expect(canGoTo(null, 1, 1)).toBe(true);
    expect(canGoTo(null, 1, 2)).toBe(false);
    expect(canGoTo(boxOf(6, R), 2, 2)).toBe(true);
    expect(canGoTo(boxOf(6, R), 2, 3)).toBe(false);
    expect(canGoTo(boxOf(6, ...times(R, 6)), 2, 3)).toBe(true);
    expect(canGoTo(boxOf(6, ...times(R, 5)), 3, 3)).toBe(false);
  });
  test('stepForBox: step 1 without a box; step 3 only for a full box that reached it; else the step it is on', () => {
    expect(stepForBox(null, 3, 3)).toBe(1);
    expect(stepForBox(boxOf(6, R), 2, 1)).toBe(1);
    expect(stepForBox(boxOf(6, R), 3, 3)).toBe(2);
    expect(stepForBox(boxOf(6, ...times(R, 6)), 2, 3)).toBe(2);
    expect(stepForBox(boxOf(6, ...times(R, 6)), 3, 3)).toBe(3);
    expect(stepForBox(boxOf(12), 2, 2)).toBe(2);
  });
});
