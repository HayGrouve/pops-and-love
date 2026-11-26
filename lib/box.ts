import { flavourIds, type FlavourId } from '@/dictionaries';
import { popSizes, type PopSize } from '@/lib/pop-size';
import { hasPlaceholder, sumPopPrices } from '@/lib/prices';

/**
 * Create your box as plain state (#25 "Rules", #27, #30, and the box-size rework). Every change returns a new box and never mutates
 * the old one, so an earlier box is an exact Undo snapshot. Nothing here renders, reads the clock or touches storage.
 *
 * A box holds any even number of pops from 6 to 24; each pop has a flavour and a pop size (Mini, Classic, Large) and takes one slot
 * whatever its size, so a box of 12 is any 12 pops in any mix.
 */

export const boxSizes = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const;
export type BoxSize = (typeof boxSizes)[number];
export const SMALLEST_BOX: BoxSize = boxSizes[0];
export const LARGEST_BOX: BoxSize = boxSizes[boxSizes.length - 1];
/** The slider's step between box sizes */
export const BOX_SIZE_STEP = 2;

export function isBoxSize(value: unknown): value is BoxSize {
  return (boxSizes as readonly unknown[]).includes(value);
}

export function isPopSize(value: unknown): value is PopSize {
  return (popSizes as readonly unknown[]).includes(value);
}

/** The two steps: fill the box (where the section opens), then "Your box" (full boxes only), where it is sent */
export const steps = ['fill', 'done'] as const;
export type Step = (typeof steps)[number];

/** One pop in a slot */
export interface Pop {
  flavour: FlavourId;
  size: PopSize;
}

export type Slot = Pop | null;

export interface Box {
  size: BoxSize;
  /** One entry per slot, in slot order (row by row from the top left): the pop, or null for an empty slot */
  slots: readonly Slot[];
  /** The filled slots' indices in the order their pops went in, oldest first: "newest" for − and for size down */
  order: readonly number[];
}

export function emptyBox(size: BoxSize): Box {
  return { size, slots: Array<Slot>(size).fill(null), order: [] };
}

/** The box the section opens on: an empty box of 6 */
export const startBox: Box = emptyBox(SMALLEST_BOX);

const same = (pop: Slot, flavour: FlavourId, size?: PopSize) => !!pop && pop.flavour === flavour && (!size || pop.size === size);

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

/** The pops in the box, in slot order */
export function popsIn(box: Box): Pop[] {
  return box.slots.filter((pop): pop is Pop => pop !== null);
}

/** How many pops of each flavour are in the box, whatever their size, every flavour listed (0 when none) */
export function flavourCounts(box: Box): Record<FlavourId, number> {
  const counts = Object.fromEntries(flavourIds.map((id) => [id, 0])) as Record<FlavourId, number>;
  for (const pop of popsIn(box)) counts[pop.flavour] += 1;
  return counts;
}

export type PopCounts = Record<FlavourId, Record<PopSize, number>>;

/** How many pops of each flavour and pop size are in the box, every pair listed (0 when none) */
export function popCounts(box: Box): PopCounts {
  const counts = Object.fromEntries(
    flavourIds.map((id) => [id, Object.fromEntries(popSizes.map((size) => [size, 0]))]),
  ) as PopCounts;
  for (const pop of popsIn(box)) counts[pop.flavour][pop.size] += 1;
  return counts;
}

/** The next box size up (two more slots), or null for a 24 */
export function nextSize(size: BoxSize): BoxSize | null {
  return boxSizes[boxSizes.indexOf(size) + 1] ?? null;
}

/** The pop size the shortcuts (Fill the rest, Mix the rest evenly) use: the newest pop's, so they carry on with what was being
    added, or Classic in an empty box */
export function shortcutSize(box: Box): PopSize {
  const newest = box.order.at(-1);
  return (newest !== undefined && box.slots[newest]?.size) || 'classic';
}

/* -- Prices -- */

/** The sum of the prices of the pops in the box, in cents, whatever its state (0 when empty) */
export function popsCents(box: Box): number {
  return sumPopPrices(popsIn(box));
}

/** Whether the box's price (so far) includes a stand-in price (lib/prices.ts popPrices): the page then marks it a sample */
export function hasSamplePrice(box: Box): boolean {
  return hasPlaceholder(popsIn(box));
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

function place(box: Box, slot: number, pop: Pop): Box {
  const slots = box.slots.slice();
  slots[slot] = pop;
  return { size: box.size, slots, order: [...box.order.filter((i) => i !== slot), slot] };
}

export type AddResult = { box: Box; full: false } | { box: Box; full: true; nextSize: BoxSize | null };

/** Adds one pop to the first empty slot. A full box doesn't change: the result says so and names the next size up (the box-full note). */
export function addPop(box: Box, flavour: FlavourId, size: PopSize): AddResult {
  const slot = box.slots.indexOf(null);
  if (slot === -1) return { box, full: true, nextSize: nextSize(box.size) };
  return { box: place(box, slot, { flavour, size }), full: false };
}

/** Takes the pop out of one slot (a tap on the pop), leaving a gap. An empty slot changes nothing. */
export function takeOutSlot(box: Box, slot: number): Box {
  if (box.slots[slot] == null) return box;
  const slots = box.slots.slice();
  slots[slot] = null;
  return { size: box.size, slots, order: box.order.filter((i) => i !== slot) };
}

/** − : takes out the newest pop of that flavour and pop size. With none of it in the box, nothing changes. */
export function takeOutPop(box: Box, flavour: FlavourId, size: PopSize): Box {
  for (let k = box.order.length - 1; k >= 0; k--) {
    const slot = box.order[k];
    if (same(box.slots[slot], flavour, size)) return takeOutSlot(box, slot);
  }
  return box;
}

/* -- Size -- */

export interface SizeChange {
  box: Box;
  /** The pops that no longer fit, newest first (empty unless the box got smaller) */
  removed: Pop[];
  /** The box as it was, for Undo */
  undo: Box;
}

/**
 * A new size. The pops keep the order they were added in and are laid in again from the first slot; going smaller takes out the
 * newest ones that no longer fit. Going bigger keeps every pop. The same size changes nothing (the very same box comes back).
 */
export function changeSize(box: Box, size: BoxSize): SizeChange {
  if (size === box.size) return { box, removed: [], undo: box };
  const inOrder = box.order.map((slot) => box.slots[slot] as Pop);
  const kept = inOrder.slice(0, size);
  const slots = Array<Slot>(size).fill(null);
  kept.forEach((pop, i) => (slots[i] = pop));
  return {
    box: { size, slots, order: kept.map((_, i) => i) },
    removed: inOrder.slice(size).reverse(),
    undo: box,
  };
}

/** "Make it a box of 14": the next size up with every pop kept, then the tapped pop added. Null for a 24. */
export function sizeUpAndAdd(box: Box, flavour: FlavourId, size: PopSize): Box | null {
  const up = nextSize(box.size);
  if (!up) return null;
  return addPop(changeSize(box, up).box, flavour, size).box;
}

/* -- Shortcuts -- */

export interface Shortcut {
  box: Box;
  /** The box as it was, for Undo */
  undo: Box;
}

/** "Fill the rest with…": every empty slot gets this flavour, in this pop size, in slot order */
export function fillRest(box: Box, flavour: FlavourId, size: PopSize): Shortcut {
  let next = box;
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) next = place(next, slot, { flavour, size });
  return { box: next, undo: box };
}

/**
 * "Mix the rest evenly": tops up the empty slots, all in one pop size, so the six flavours end as even as they can (counting every
 * pop already in, whatever its size), keeping those pops. One pop at a time, in slot order, goes to the flavour with the fewest in
 * the box, ties going to the one first in the flavour guide.
 */
export function mixRest(box: Box, size: PopSize): Shortcut {
  let next = box;
  const counts = flavourCounts(box);
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) {
    const fewest = flavourIds.reduce((best, id) => (counts[id] < counts[best] ? id : best));
    counts[fewest] += 1;
    next = place(next, slot, { flavour: fewest, size });
  }
  return { box: next, undo: box };
}

/** "Clear": empties the box */
export function clearBox(box: Box): Shortcut {
  return { box: emptyBox(box.size), undo: box };
}

/* -- What is active when -- */

export interface ActiveControls {
  /** + and the size row tap (+ on a full box still shows the box-full note) */
  add: boolean;
  /** − per flavour and pop size: only with that pop in the box */
  takeOut: Record<FlavourId, Record<PopSize, boolean>>;
  fillRest: boolean;
  mixRest: boolean;
  clear: boolean;
  /** "See your box": only a full box goes to "Your box" */
  seeYourBox: boolean;
}

/** Which of the fill step's controls do something now. Inactive ones stay focusable with aria-disabled (#27 item 7). */
export function activeControls(box: Box): ActiveControls {
  const full = isFull(box);
  const counts = popCounts(box);
  return {
    add: !full,
    takeOut: Object.fromEntries(
      flavourIds.map((id) => [id, Object.fromEntries(popSizes.map((size) => [size, counts[id][size] > 0]))]),
    ) as ActiveControls['takeOut'],
    fillRest: !full,
    mixRest: !full,
    clear: !isEmpty(box),
    seeYourBox: full,
  };
}

/**
 * The steps the step bar can jump to: filling always; "Your box" once reached and only while the box is full. `furthest` is the
 * furthest step reached.
 */
export function reachableSteps(box: Box, furthest: Step): Step[] {
  return furthest === 'done' && isFull(box) ? ['fill', 'done'] : ['fill'];
}

/** Whether the builder may go to `step` now: a step already reached, or "Your box" the first time for a full box ("See your box") */
export function canGoTo(box: Box, furthest: Step, step: Step): boolean {
  return reachableSteps(box, furthest).includes(step) || (step === 'done' && isFull(box));
}

/**
 * The step a builder can stay on once its box has changed under it (another tab, a restored record): "Your box" only while the box
 * is full and that step was reached; otherwise filling.
 */
export function stepForBox(box: Box, furthest: Step, step: Step): Step {
  return step === 'done' && isFull(box) && furthest === 'done' ? 'done' : 'fill';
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
