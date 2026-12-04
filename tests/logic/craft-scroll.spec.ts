import { expect, test } from '@playwright/test';
import { craftPin } from '../../lib/craft';
import {
  craftTarget,
  freeRange,
  pinnedRange,
  pinPlan,
  pinShift,
  springStep,
  throughStretch,
  type CraftSizes,
  type Spring,
} from '../../lib/craft-scroll';

/* The craft pop's scroll arithmetic (lib/craft-scroll.ts) */

const desktop: CraftSizes = { screen: 900, ball: 80, diameter: 420, zone: 620, height: 640, grid: 640, stacked: false };
const phone: CraftSizes = { screen: 844, ball: 100, diameter: 230, zone: 430, height: 450, grid: 760, stacked: true };

test.describe('what is pinned', () => {
  test('side by side: the grid, the figure centred', () => {
    expect(pinPlan(desktop)).toEqual({ how: 'grid', whole: true, place: 130 });
  });
  test('side by side on a short screen: the top label stays an eighth of the screen clear', () => {
    expect(pinPlan({ ...desktop, screen: 780 }).place).toBeCloseTo(0.12 * 780);
  });
  test('stacked: the figure alone, what it shows centred', () => {
    expect(pinPlan(phone)).toEqual({ how: 'figure', whole: false, place: (844 - 430) / 2 });
  });
  test('stacked, with room above and below: the whole grid, centred', () => {
    expect(pinPlan({ ...phone, grid: 650 })).toEqual({ how: 'grid', whole: true, place: (844 - 650) / 2 });
    expect(pinPlan({ ...phone, grid: 660 }).how).toBe('figure'); // 22% clear no more
  });
  test('nothing, where it does not fit on the screen', () => {
    expect(pinPlan({ ...desktop, screen: 600 }).how).toBeNull(); // the grid is taller
    expect(pinPlan({ ...phone, screen: 440 }).how).toBeNull(); // the figure is
    expect(pinPlan({ ...desktop, zone: 775 }).how).toBeNull(); // its labels run off the foot
  });
});

test.describe('between which scroll positions the pop opens', () => {
  const at = { rest: 2000, inside: 0, place: 130, stretch: 1170 };

  test('pinned: it ends where a link lands, most of the way through the stretch', () => {
    const { pinned, to } = pinnedRange(desktop, at);
    expect(pinned).toBe(2000 - 130);
    expect(to).toBeCloseTo(pinned + craftPin.done * 1170 - 1);
  });
  test('pinned: it begins with 55% of the ball on screen', () => {
    const { from } = pinnedRange(desktop, at);
    const ballTopOnScreen = 2000 - from + desktop.ball;
    expect(desktop.screen - ballTopOnScreen).toBeCloseTo(0.55 * desktop.diameter);
  });
  test('pinned: the figure lower in the grid begins and stands that much lower', () => {
    const whole = pinnedRange(desktop, { ...at, inside: 40 });
    expect(whole.pinned).toBe(2000 - 90);
    expect(whole.from - pinnedRange(desktop, at).from).toBeCloseTo(40);
  });
  test('pinned: it never takes less than three tenths of a screen', () => {
    const { from, to } = pinnedRange(desktop, { ...at, stretch: 10, place: 700 });
    expect(to - from).toBeCloseTo(0.3 * 900);
  });
  test('not pinned: it ends with the figure in the middle of the screen', () => {
    expect(freeRange(desktop, { top: 2000, land: 0, beside: true }).to).toBeCloseTo(2000 - (900 - 640) / 2 - 1);
    expect(freeRange(phone, { top: 2000, land: 0, beside: false }).to).toBeCloseTo(2000 - (844 - 430) / 2 - 1);
  });
  test('not pinned: never later than where a link lands, nor with the top label at the edge', () => {
    expect(freeRange(desktop, { top: 2000, land: 300, beside: true }).to).toBe(1699);
    expect(freeRange({ ...desktop, height: 900 }, { top: 2000, land: 0, beside: true }).to).toBeCloseTo(2000 - 108 - 1);
  });
  test('not pinned: it takes at most two balls, at least three tenths of a screen', () => {
    const tall = freeRange({ ...desktop, screen: 2400, diameter: 200 }, { top: 5000, land: 0, beside: true });
    expect(tall.to - tall.from).toBeCloseTo(0.3 * 2400); // two balls would be 400
    const big = freeRange({ ...desktop, screen: 1200, height: 100, diameter: 200, ball: 0 }, { top: 5000, land: 0, beside: true });
    expect(big.to - big.from).toBeCloseTo(400); // the way there would be longer
  });
});

test('--p follows the scroll between the two, and is 1 a pixel or two short of the end', () => {
  const range = { from: 1000, to: 2000 };
  expect([900, 1000, 1500, 1996, 1997, 1999, 2500].map((y) => craftTarget(y, range))).toEqual([0, 0, 0.5, 0.996, 1, 1, 1]);
});

test('how far through the stretch the page is, if it is in it', () => {
  expect(throughStretch(1250, 1000, 500)).toBe(0.5);
  expect(throughStretch(1000, 1000, 500)).toBe(0);
  expect(throughStretch(1500, 1000, 500)).toBe(1);
  expect(throughStretch(999, 1000, 500)).toBeNaN();
  expect(throughStretch(1501, 1000, 500)).toBeNaN();
});

test('a section that gets taller or shorter moves the page only by what is above the screen', () => {
  expect(pinShift(1000, 100, 400)).toBe(0); // still below where it stands
  expect(pinShift(1000, 100, -300)).toBe(400); // part of the way through
  expect(pinShift(1000, 100, -5000)).toBe(1000); // all of it past
  expect(pinShift(1000, 100, -300, true)).toBe(1000); // the figure gone up off the screen: past the whole stretch
  expect(pinShift(-1000, 100, -300)).toBe(-400); // and back
});

test.describe('the spring', () => {
  const run = (from: Spring, target: number, dt: number, ms: number) => {
    const seen = [from.p];
    let at: Spring = from;
    for (let t = 0; t < ms; t += dt) seen.push((at = springStep(at, target, dt)).p);
    return seen;
  };

  for (const dt of [4, 16, 33, 50]) {
    test(`never overshoots, and is there in a third of a second (frames of ${dt}ms)`, () => {
      const seen = run({ p: 0, speed: 0 }, 1, dt, 350);
      for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThanOrEqual(seen[i - 1]);
      expect(Math.max(...seen)).toBeLessThanOrEqual(1);
      expect(seen.at(-1)).toBeGreaterThan(0.99);
      expect(seen[1]).toBeLessThan(0.6); // it gathers speed
    });
  }
  test('lands in the same place whatever the frames', () => {
    const at = (dt: number) => run({ p: 0, speed: 0 }, 1, dt, 96).at(-1);
    expect(at(8)).toBeCloseTo(at(48)!, 10);
    expect(at(8)).toBeCloseTo(at(32)!, 10);
  });
  test('a hang counts as one long frame, a clock going back as none', () => {
    expect(springStep({ p: 0, speed: 0 }, 1, 5000)).toEqual(springStep({ p: 0, speed: 0 }, 1, 50));
    expect(springStep({ p: 0.5, speed: 0 }, 1, -10).p).toBe(0.5);
  });
  test('stops exactly on its place once it is near and slow', () => {
    expect(springStep({ p: 0.9999, speed: 0 }, 1, 16)).toEqual({ p: 1, speed: 0, there: true });
    expect(springStep({ p: 0.9999, speed: 0.01 }, 1, 16).there).toBe(false);
    expect(springStep({ p: 0.5, speed: 0 }, 1, 16).there).toBe(false);
  });
});
