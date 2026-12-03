import { expect, test } from '@playwright/test';
import { bubbleShapes, coversWords, hintFits, hintSpots, liftedBall, mostlyInView, placeBubble, reaches, roomToGreet, type Box } from '../../lib/guide-layout';

/* Where bubbles and hints go in the flavour guide (lib/guide-layout.ts) */

const box = (left: number, top: number, width: number, height = width): Box => ({ left, top, right: left + width, bottom: top + height });
const screen = { width: 1440, height: 900 };
const bubble = { width: 300, height: 200 };
const guide = box(120, 200, 1200, 500);
/** A row of six 100px balls, 200px apart, at 400 down the screen */
const row = (top = 400) => Array.from({ length: 6 }, (_, i) => box(170 + 200 * i, top, 100));
const place = (i: number, over: Partial<Parameters<typeof placeBubble>[0]> = {}) => {
  const balls = row();
  return placeBubble({ ball: balls[i], others: balls.filter((_, j) => j !== i), guide, bubble, screen, lifts: false, side: null, ...over });
};

test('a pop that comes forward rises and grows, if motion is allowed', () => {
  expect(liftedBall(box(100, 100, 100), false)).toEqual({ x: 150, y: 150, r: 50 });
  const { x, y, r } = liftedBall(box(100, 100, 100), true);
  expect([x, y, r]).toEqual([150, 134, 53.5]);
});

test.describe('the bubble', () => {
  test('hangs 28px under its ball, centred on it, its tail 4px short of the ball', () => {
    expect(place(2)).toEqual({ x: 470, y: 528, side: 'top', tail: 150, reach: 24, lean: 'l' });
  });
  test('at the ends leans inwards to stay inside the guide', () => {
    expect(place(0)).toMatchObject({ x: 120, tail: 100, lean: 'r' });
    expect(place(5)).toMatchObject({ x: 1020, tail: 200, lean: 'l' });
  });
  test('on a screen too narrow for the guide and it, stays 12px off the edges', () => {
    const narrow = { screen: { width: 320, height: 900 }, guide: box(20, 200, 280, 500), ball: box(110, 400, 100), others: [] };
    expect(place(0, narrow)).toMatchObject({ x: 12 });
  });
  test('keeps its tail 12px inside its own edges', () => {
    const atTheEdge = { screen: { width: 400, height: 900 }, guide: box(0, 200, 400, 500), ball: box(-40, 400, 80), others: [] };
    expect(place(0, atTheEdge)!.tail).toBe(12);
  });
  test('drops clear of a neighbour that hangs lower, its tail reaching up', () => {
    const others = [box(570, 440, 100)]; // ends at 540; the bubble would begin at 528
    expect(place(2, { others })).toMatchObject({ y: 546, reach: 42 });
    expect(place(2, { others: [box(900, 440, 100)] })).toMatchObject({ y: 528 }); // not under it
  });
  test('goes over the ball where below runs off the screen and above is still among the pops', () => {
    const low = { ball: box(570, 700, 100), others: [], guide: box(120, 300, 1200, 550) };
    expect(place(2, low)).toMatchObject({ side: 'bottom', y: 700 + 50 - 50 - 28 - 200, reach: 24 });
    expect(place(2, { ...low, guide: box(120, 500, 1200, 350) })!.side).toBe('top'); // above would be over the heading
  });
  test('goes over the ball where below is on the next row’s balls', () => {
    const at = { ball: box(570, 500, 100), others: [box(570, 700, 100)] };
    expect(place(2, at)!.side).toBe('bottom');
    expect(place(2, { ...at, others: [box(1000, 700, 100)] })!.side).toBe('top'); // that one is elsewhere
    expect(place(2, { ...at, others: [box(570, 830, 100)] })!.side).toBe('top'); // and that one further down
  });
  test('rises clear of a neighbour that stands higher, over its ball', () => {
    const at = { ball: box(570, 700, 100), others: [box(770, 660, 100), box(640, 655, 100)], guide: box(120, 300, 1200, 550) };
    expect(place(2, at)).toMatchObject({ side: 'bottom', y: 655 - 6 - 200 });
  });
  test('keeps the side it has while the page scrolls', () => {
    const low = { ball: box(570, 700, 100), others: [], guide: box(120, 300, 1200, 550) };
    expect(place(2, { ...low, side: 'top' })!.side).toBe('top');
    expect(place(2, { side: 'bottom' })!.side).toBe('bottom');
  });
  test('closes once half the ball has left the screen', () => {
    expect(place(0, { ball: box(170, -51, 100) })).toBeNull();
    expect(place(0, { ball: box(170, -49, 100) })).not.toBeNull();
    expect(place(0, { ball: box(170, 851, 100) })).toBeNull();
  });
  test('fades the words it lies over, counting a label’s tick above them', () => {
    const at = place(2)!; // 470 to 770 across, 528 to 728 down
    expect(coversWords(at, bubble, box(500, 600, 80, 20), 590)).toBe(true);
    expect(coversWords(at, bubble, box(800, 600, 80, 20), 590)).toBe(false);
    const under = at.y + bubble.height;
    expect(reaches(at, bubble, { box: box(at.x + 20, under + 3, 80, 20), gap: 4 })).toBe(true);
    expect(reaches(at, bubble, { box: box(at.x + 20, under + 4, 80, 20), gap: 4 })).toBe(false);
    expect(coversWords(at, bubble, box(500, 740, 80, 20), 720)).toBe(true); // only its tick
    expect(coversWords(at, bubble, box(500, 500, 80, 20), 490)).toBe(false);
  });
  test('and its tail, as boxes', () => {
    expect(bubbleShapes(place(2)!, bubble)).toEqual([box(470, 528, 300, 200), box(590, 504, 30, 24)]); // leans left
    expect(bubbleShapes({ ...place(0)!, side: 'bottom' }, bubble)[1]).toEqual(box(220, 728, 30, 24)); // leans right, over the ball
  });
});

test('the guide counts as in view at 60% of it, or of the screen if that is the shorter', () => {
  expect(mostlyInView(300, 500, 900)).toBe(true);
  expect(mostlyInView(299, 500, 900)).toBe(false);
  expect(mostlyInView(540, 2000, 900)).toBe(true);
});

test('the greeting needs its ball on screen and room for most of its bubble under it', () => {
  expect(roomToGreet(box(0, 100, 100), 200, 428, false)).toBe(true); // 150 + 50 + 28 + 150 = 378
  expect(roomToGreet(box(0, 100, 100), 200, 378, false)).toBe(true);
  expect(roomToGreet(box(0, 100, 100), 200, 377, false)).toBe(false);
  expect(roomToGreet(box(0, -1, 100), 200, 900, false)).toBe(false);
  expect(roomToGreet(box(0, 801, 100), 0, 900, false)).toBe(false);
});

test.describe('a hint', () => {
  const peep = box(100, 100, 40, 30);
  const tail = box(110, 130, 14, 15);
  const fits = (keep: Parameters<typeof hintFits>[2], p = peep, t = tail) => hintFits(p, t, keep, screen);

  test('tries over the ball, then the shoulder towards the middle of the row, then the other', () => {
    expect(hintSpots(box(200, 0, 50), box(0, 0, 1000, 100))).toEqual(['over', 'r', 'l']);
    expect(hintSpots(box(800, 0, 50), box(0, 0, 1000, 100))).toEqual(['over', 'l', 'r']);
  });
  test('has to be wholly on screen, its tail too', () => {
    expect(fits([])).toBe(true);
    expect(fits([], box(100, -1, 40, 30))).toBe(false);
    expect(fits([], box(-1, 100, 40, 30))).toBe(false);
    expect(fits([], box(1401, 100, 40, 30))).toBe(false);
    expect(fits([], box(100, 860, 40, 30), box(110, 890, 14, 15))).toBe(false);
  });
  test('keeps as far clear as it is told, on every side', () => {
    for (const other of [box(148, 100, 50), box(42, 100, 50), box(100, 42, 50), box(100, 153, 50)]) {
      expect(fits([{ box: other, gap: 8 }])).toBe(true);
      expect(fits([{ box: other, gap: 9 }])).toBe(false);
    }
  });
  test('keeps its tail clear as well', () => {
    const line = box(110, 150, 100, 20); // 20px under the little bubble, 5px under its tail
    expect(fits([{ box: line, gap: 5 }])).toBe(true);
    expect(fits([{ box: line, gap: 8 }])).toBe(false);
  });
});
