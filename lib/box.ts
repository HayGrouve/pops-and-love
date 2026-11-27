import { flavourIds, type FlavourId } from '@/dictionaries';
import { sumFlavourPrices } from '@/lib/prices';

/**
 * Create your box as plain state (#25 "Rules", #27, #30). Every change returns a new box and never mutates the old one, so an
 * earlier box is an exact Undo snapshot. Nothing here renders, reads the clock or touches storage.
 */

export const boxSizes = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const;
export type BoxSize = (typeof boxSizes)[number];

export function isBoxSize(value: unknown): value is BoxSize {
  return (boxSizes as readonly unknown[]).includes(value);
}

/** The three steps: 1 choose the box size, 2 fill it, 3 your box (full boxes only) */
export type Step = 1 | 2 | 3;

export interface Box {
  size: BoxSize;
  /** One entry per slot, in slot order (row by row from the top left): the pop's flavour, or null for an empty slot */
  slots: readonly (FlavourId | null)[];
  /** The filled slots' indices in the order their pops went in, oldest first: "newest" for − and for size down */
  order: readonly number[];
}

export function emptyBox(size: BoxSize): Box {
  return { size, slots: Array<FlavourId | null>(size).fill(null), order: [] };
}

/* -- Counting -- */

export function popCount(box: Box): number {
  return box.order.length;
}

export function isFull(box: Box): boolean {
  return box.order.length === box.size;
}

export function isEmpty(box: Box): boolean {
  return box.order.length === 0;
}

/** How many pops of each flavour are in the box, every flavour listed (0 when none) */
export function flavourCounts(box: Box): Record<FlavourId, number> {
  const counts = Object.fromEntries(flavourIds.map((id) => [id, 0])) as Record<FlavourId, number>;
  for (const flavour of box.slots) if (flavour) counts[flavour] += 1;
  return counts;
}

/** The next box size up, or null for a 24 */
export function nextSize(size: BoxSize): BoxSize | null {
  return boxSizes[boxSizes.indexOf(size) + 1] ?? null;
}

/* -- Prices -- */

function pops(box: Box): FlavourId[] {
  return box.slots.filter((flavour): flavour is FlavourId => flavour !== null);
}

/** The sum of the flavour prices of the pops in the box, in cents, whatever its state (0 when empty) */
export function popsCents(box: Box): number {
  return sumFlavourPrices(pops(box));
}

/** The box price: only a full box has one */
export function boxPrice(box: Box): number | null {
  return isFull(box) ? popsCents(box) : null;
}

/** The price so far: a box with some pops in that isn't full yet. An empty box has no total. */
export function priceSoFar(box: Box): number | null {
  return isEmpty(box) || isFull(box) ? null : popsCents(box);
}

/* -- Adding and taking out -- */

function place(box: Box, slot: number, flavour: FlavourId): Box {
  const slots = box.slots.slice();
  slots[slot] = flavour;
  return { size: box.size, slots, order: [...box.order.filter((i) => i !== slot), slot] };
}

export type AddResult = { box: Box; full: false } | { box: Box; full: true; nextSize: BoxSize | null };

/** Adds one pop to the first empty slot. A full box doesn't change: the result says so and names the next size up (the box-full note). */
export function addPop(box: Box, flavour: FlavourId): AddResult {
  const slot = box.slots.indexOf(null);
  if (slot === -1) return { box, full: true, nextSize: nextSize(box.size) };
  return { box: place(box, slot, flavour), full: false };
}

/** Takes the pop out of one slot (a tap on the pop), leaving a gap. An empty slot changes nothing. */
export function takeOutSlot(box: Box, slot: number): Box {
  if (box.slots[slot] == null) return box;
  const slots = box.slots.slice();
  slots[slot] = null;
  return { size: box.size, slots, order: box.order.filter((i) => i !== slot) };
}

/** − : takes out that flavour's newest pop. With none of it in the box, nothing changes. */
export function takeOutFlavour(box: Box, flavour: FlavourId): Box {
  for (let k = box.order.length - 1; k >= 0; k--) {
    const slot = box.order[k];
    if (box.slots[slot] === flavour) return takeOutSlot(box, slot);
  }
  return box;
}

/* -- Size -- */

export interface SizeChange {
  box: Box;
  /** The pops that no longer fit, newest first (empty unless the box got smaller) */
  removed: FlavourId[];
  /** The box as it was, for Undo */
  undo: Box;
}

/**
 * A new size. The pops keep the order they were added in and are laid in again from the first slot; going smaller takes out the
 * newest ones that no longer fit. Going bigger keeps every pop.
 */
export function changeSize(box: Box, size: BoxSize): SizeChange {
  if (size === box.size) return { box, removed: [], undo: box };
  const inOrder = box.order.map((slot) => box.slots[slot] as FlavourId);
  const kept = inOrder.slice(0, size);
  const slots = Array<FlavourId | null>(size).fill(null);
  kept.forEach((flavour, i) => (slots[i] = flavour));
  return {
    box: { size, slots, order: kept.map((_, i) => i) },
    removed: inOrder.slice(size).reverse(),
    undo: box,
  };
}

/** "Make it a box of 24": the next size up with every pop kept, then the tapped flavour added. Null for a 24. */
export function sizeUpAndAdd(box: Box, flavour: FlavourId): Box | null {
  const size = nextSize(box.size);
  if (!size) return null;
  return addPop(changeSize(box, size).box, flavour).box;
}

/* -- Shortcuts -- */

export interface Shortcut {
  box: Box;
  /** The box as it was, for Undo */
  undo: Box;
}

/** "Fill the rest with…": every empty slot gets this flavour, in slot order */
export function fillRest(box: Box, flavour: FlavourId): Shortcut {
  let next = box;
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) next = place(next, slot, flavour);
  return { box: next, undo: box };
}

/**
 * "Mix the rest evenly": tops up the empty slots so the six flavours end as even as they can, keeping the pops already in. One pop
 * at a time, in slot order, goes to the flavour with the fewest in the box, ties going to the one first in the flavour guide.
 */
export function mixRest(box: Box): Shortcut {
  let next = box;
  const counts = flavourCounts(box);
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) {
    const fewest = flavourIds.reduce((best, id) => (counts[id] < counts[best] ? id : best));
    counts[fewest] += 1;
    next = place(next, slot, fewest);
  }
  return { box: next, undo: box };
}

/** "Clear": empties the box */
export function clearBox(box: Box): Shortcut {
  return { box: emptyBox(box.size), undo: box };
}

/* -- What is active when -- */

export interface ActiveControls {
  /** + and the row tap (+ on a full box still shows the box-full note) */
  add: boolean;
  /** − per flavour: only with that flavour in the box */
  takeOut: Record<FlavourId, boolean>;
  fillRest: boolean;
  mixRest: boolean;
  clear: boolean;
  /** "See your box": only a full box goes to step 3 */
  seeYourBox: boolean;
}

/** Which of step 2's controls do something now. Inactive ones stay focusable with aria-disabled (#27 item 7). */
export function activeControls(box: Box): ActiveControls {
  const full = isFull(box);
  const empty = isEmpty(box);
  const counts = flavourCounts(box);
  return {
    add: !full,
    takeOut: Object.fromEntries(flavourIds.map((id) => [id, counts[id] > 0])) as Record<FlavourId, boolean>,
    fillRest: !full,
    mixRest: !full,
    clear: !empty,
    seeYourBox: full,
  };
}

/**
 * The steps the step bar can jump to: those already reached, with step 2 only once there's a box and step 3 only while it's full.
 * `furthest` is the furthest step reached.
 */
export function reachableSteps(box: Box | null, furthest: Step): Step[] {
  const steps: Step[] = [1];
  if (box && furthest >= 2) steps.push(2);
  if (box && furthest >= 3 && isFull(box)) steps.push(3);
  return steps;
}

/** Whether the builder may go to `step` now: a step already reached, or step 3 the first time for a full box ("See your box") */
export function canGoTo(box: Box | null, furthest: Step, step: Step): boolean {
  return reachableSteps(box, furthest).includes(step) || (step === 3 && !!box && isFull(box));
}

/**
 * The step a builder can stay on once its box has changed under it (another tab, a restored record): step 1 without a box; step 3
 * only while the box is full and step 3 was reached; otherwise the step it is on.
 */
export function stepForBox(box: Box | null, furthest: Step, step: Step): Step {
  if (!box) return 1;
  if (step === 3 && !(isFull(box) && furthest === 3)) return 2;
  return step;
}

/* -- Stagger (#30 "Many pops at once") -- */

const DROP = { gap: 28, spread: 360 };
const LIFT = { gap: 15, spread: 200 };

/**
 * Animation delays in ms for `count` pops changing at once, listed in slot order (row by row from the top left).
 * - 'drop' (Fill the rest, Mix the rest evenly, Undo): 28 ms apart in slot order, the whole spread capped at 360 ms;
 * - 'lift' (Clear): 15 ms apart in reverse slot order, capped at 200 ms.
 * So the gap is min(gap, spread / (count − 1)).
 */
export function staggerDelays(count: number, kind: 'drop' | 'lift'): number[] {
  const { gap, spread } = kind === 'drop' ? DROP : LIFT;
  const step = count > 1 ? Math.min(gap, spread / (count - 1)) : 0;
  return Array.from({ length: count }, (_, i) => (kind === 'drop' ? i : count - 1 - i) * step);
}
