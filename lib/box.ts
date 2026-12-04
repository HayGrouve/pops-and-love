import { flavourIds, type FlavourId } from '@/dictionaries';
import { popShapes, type PopShape } from '@/lib/pop-shape';
import { boxSum, flavoursSold, hasPlaceholder, isSold, sumPopPrices, type BoxSum } from '@/lib/prices';
import { rules, type Rules } from '@/lib/rules';

/**
 * Create your box as plain state (#25 "Rules", #27, #30, and the box-size rework). Every change returns a new box and never mutates
 * the old one, so an earlier box is an exact Undo snapshot. Nothing here renders, reads the clock or touches storage.
 *
 * A box holds an even number of pops between the rules' limits; each pop has a flavour and a pop shape (cake pop, disc, cakesicle) and takes one
 * slot whatever its shape, so a box of 12 is any 12 pops in any mix.
 */

/** Every size there are pictures for (lib/box-art.ts); the sizes sold are those between the rules' limits */
export const drawnSizes = [6, 8, 10, 12, 14, 16, 18, 20, 22, 24] as const;
export type BoxSize = (typeof drawnSizes)[number];

/** The sizes sold, small to large */
export function sizesSold({ boxes }: Rules = rules): BoxSize[] {
  return drawnSizes.filter((size) => size >= boxes.smallest && size <= boxes.largest);
}

export const boxSizes: readonly BoxSize[] = sizesSold();
export const SMALLEST_BOX: BoxSize = boxSizes[0];
export const LARGEST_BOX: BoxSize = boxSizes[boxSizes.length - 1];
/** The slider's step between box sizes */
export const BOX_SIZE_STEP = 2;

export function isBoxSize(value: unknown, r: Rules = rules): value is BoxSize {
  return (sizesSold(r) as unknown[]).includes(value);
}

export function isPopShape(value: unknown): value is PopShape {
  return (popShapes as readonly unknown[]).includes(value);
}

/** The two steps: fill the box (where the section opens), then "Your box" (full boxes only), where it is sent */
export const steps = ['fill', 'done'] as const;
export type Step = (typeof steps)[number];

/** One pop in a slot */
export interface Pop {
  flavour: FlavourId;
  shape: PopShape;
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

/** The box the section opens on: the smallest one, empty */
export const startBox: Box = emptyBox(SMALLEST_BOX);

const same = (pop: Slot, flavour: FlavourId, shape?: PopShape) => !!pop && pop.flavour === flavour && (!shape || pop.shape === shape);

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

/** How many pops of each flavour are in the box, whatever their shape, every flavour listed (0 when none) */
export function flavourCounts(box: Box): Record<FlavourId, number> {
  const counts = Object.fromEntries(flavourIds.map((id) => [id, 0])) as Record<FlavourId, number>;
  for (const pop of popsIn(box)) counts[pop.flavour] += 1;
  return counts;
}

export type PopCounts = Record<FlavourId, Record<PopShape, number>>;

/** How many pops of each flavour and pop shape are in the box, every pair listed (0 when none) */
export function popCounts(box: Box): PopCounts {
  const counts = Object.fromEntries(
    flavourIds.map((id) => [id, Object.fromEntries(popShapes.map((shape) => [shape, 0]))]),
  ) as PopCounts;
  for (const pop of popsIn(box)) counts[pop.flavour][pop.shape] += 1;
  return counts;
}

/** The next box size up (two more slots), or null for the biggest */
export function nextSize(size: BoxSize, r: Rules = rules): BoxSize | null {
  return sizesSold(r).find((next) => next > size) ?? null;
}

/** The pop shape the shortcuts (Fill the rest, Mix evenly) use until the visitor picks another: the cake pop (#54) */
export const DEFAULT_SHORTCUT_SHAPE: PopShape = 'cakepop';

/* -- Prices -- */

/** The sum of the prices of the pops in the box, in cents, whatever its state (0 when empty) */
export function popsCents(box: Box, r: Rules = rules): number {
  return sumPopPrices(popsIn(box), r);
}

/** Whether the box's price (so far) includes a stand-in price (lib/rules.ts): the page then marks it a sample */
export function hasSamplePrice(box: Box, r: Rules = rules): boolean {
  return hasPlaceholder(popsIn(box), r);
}

/** A full box's price in parts: its pops, the box itself, any discount, the total */
export function boxPriceParts(box: Box, r: Rules = rules): BoxSum | null {
  return isFull(box) ? boxSum(popsCents(box, r), box.size, r) : null;
}

/** The box price: only a full box has one */
export function boxPrice(box: Box, r: Rules = rules): number | null {
  return boxPriceParts(box, r)?.total ?? null;
}

/** The money a box shows now: the box price when it is full, until then the sum of the pops in it */
export function priceNow(box: Box, r: Rules = rules): number {
  return boxPrice(box, r) ?? popsCents(box, r);
}

/** The price so far: a box with some pops in that isn't full yet. An empty box has no total. */
export function priceSoFar(box: Box, r: Rules = rules): number | null {
  return isEmpty(box) || isFull(box) ? null : popsCents(box, r);
}

/* -- Adding and taking out -- */

function place(box: Box, slot: number, pop: Pop): Box {
  const slots = box.slots.slice();
  slots[slot] = pop;
  return { size: box.size, slots, order: [...box.order.filter((i) => i !== slot), slot] };
}

export type AddResult = { box: Box; full: false } | { box: Box; full: true; nextSize: BoxSize | null };

/** Adds one pop to the first empty slot. A full box doesn't change: the result says so and names the next size up (the box-full note).
    A pop that isn't sold changes nothing: the menu doesn't offer it. */
export function addPop(box: Box, flavour: FlavourId, shape: PopShape, r: Rules = rules): AddResult {
  if (!isSold(flavour, shape, r)) return { box, full: false };
  const slot = box.slots.indexOf(null);
  if (slot === -1) return { box, full: true, nextSize: nextSize(box.size, r) };
  return { box: place(box, slot, { flavour, shape }), full: false };
}

/** Takes the pop out of one slot (a tap on the pop), leaving a gap. An empty slot changes nothing. */
export function takeOutSlot(box: Box, slot: number): Box {
  if (box.slots[slot] == null) return box;
  const slots = box.slots.slice();
  slots[slot] = null;
  return { size: box.size, slots, order: box.order.filter((i) => i !== slot) };
}

/** − : takes out the newest pop of that flavour and pop shape. With none of it in the box, nothing changes. */
export function takeOutPop(box: Box, flavour: FlavourId, shape: PopShape): Box {
  for (let k = box.order.length - 1; k >= 0; k--) {
    const slot = box.order[k];
    if (same(box.slots[slot], flavour, shape)) return takeOutSlot(box, slot);
  }
  return box;
}

/* -- Size -- */

export interface SizeChange {
  box: Box;
  /** The pops that no longer fit, newest first (empty unless the box got smaller) */
  removed: Pop[];
}

/**
 * A new size. The pops keep the order they were added in and are laid in again from the first slot; going smaller takes out the
 * newest ones that no longer fit. Going bigger keeps every pop. The same size changes nothing (the very same box comes back).
 */
export function changeSize(box: Box, size: BoxSize): SizeChange {
  if (size === box.size) return { box, removed: [] };
  const inOrder = box.order.map((slot) => box.slots[slot] as Pop);
  const kept = inOrder.slice(0, size);
  const slots = Array<Slot>(size).fill(null);
  kept.forEach((pop, i) => (slots[i] = pop));
  return {
    box: { size, slots, order: kept.map((_, i) => i) },
    removed: inOrder.slice(size).reverse(),
  };
}

/** "Make it a box of 14": the next size up with every pop kept, then the tapped pop added. Null for the biggest box. */
export function sizeUpAndAdd(box: Box, flavour: FlavourId, shape: PopShape, r: Rules = rules): Box | null {
  const up = nextSize(box.size, r);
  if (!up) return null;
  return addPop(changeSize(box, up).box, flavour, shape, r).box;
}

/* -- Shortcuts -- */

/* Each shortcut returns the new box; the box it was given is untouched (every change here is a new box), so it is the Undo snapshot. */

/** "Fill the rest with…": every empty slot gets this flavour, in this pop shape, in slot order. Nothing if it isn't sold. */
export function fillRest(box: Box, flavour: FlavourId, shape: PopShape, r: Rules = rules): Box {
  if (!isSold(flavour, shape, r)) return box;
  let next = box;
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) next = place(next, slot, { flavour, shape });
  return next;
}

/**
 * "Mix the rest evenly": tops up the empty slots, all in one pop shape, so the flavours sold in it end as even as they can (counting
 * every pop already in, whatever its shape), keeping those pops. One pop at a time, in slot order, goes to the flavour with the fewest in
 * the box, ties going to the one first in the flavour guide.
 */
export function mixRest(box: Box, shape: PopShape, r: Rules = rules): Box {
  const flavours = flavoursSold(shape, r);
  if (flavours.length === 0) return box;
  let next = box;
  const counts = flavourCounts(box);
  for (let slot = next.slots.indexOf(null); slot !== -1; slot = next.slots.indexOf(null)) {
    const fewest = flavours.reduce((best, id) => (counts[id] < counts[best] ? id : best));
    counts[fewest] += 1;
    next = place(next, slot, { flavour: fewest, shape });
  }
  return next;
}

/** "Clear": empties the box */
export function clearBox(box: Box): Box {
  return emptyBox(box.size);
}

/* -- What is active when -- */

export interface ActiveControls {
  /** + (on a full box it still answers, with the box-full note) */
  add: boolean;
  /** − per flavour and pop shape: only with that pop in the box */
  takeOut: Record<FlavourId, Record<PopShape, boolean>>;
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
      flavourIds.map((id) => [id, Object.fromEntries(popShapes.map((shape) => [shape, counts[id][shape] > 0]))]),
    ) as ActiveControls['takeOut'],
    fillRest: !full,
    mixRest: !full,
    clear: !isEmpty(box),
    seeYourBox: full,
  };
}

/** The steps the step bar can jump to: filling always, "Your box" whenever the box is full (as "See your box" does) */
export function reachableSteps(box: Box): Step[] {
  return isFull(box) ? ['fill', 'done'] : ['fill'];
}

/** Whether the builder may go to `step` now */
export function canGoTo(box: Box, step: Step): boolean {
  return reachableSteps(box).includes(step);
}

/**
 * The one rule for which step a box can be shown on without the visitor asking: "Your box" only for a full box that had reached it
 * (`furthest`), else filling. A saved box reopens on it; a box changed under the builder (another tab) stays on "Your box" only if
 * the builder was there and this allows it.
 */
export function openingStep(box: Box, furthest: Step): Step {
  return furthest === 'done' && isFull(box) ? 'done' : 'fill';
}

/** The step a builder can stay on once its box has changed under it (another tab): see openingStep */
export function stepForBox(box: Box, furthest: Step, step: Step): Step {
  return step === 'done' ? openingStep(box, furthest) : 'fill';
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
