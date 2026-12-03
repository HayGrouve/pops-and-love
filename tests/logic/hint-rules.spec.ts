import { expect, test } from '@playwright/test';
import { hintCandidates, HintLog, holdOff, nextHint, type HintPop } from '../../lib/hint-rules';

/* When a pop hints and which one (lib/hint-rules.ts) */

const pop = (over: Partial<HintPop> = {}): HintPop => ({ said: false, may: true, onScreen: true, top: 0, ...over });
/** The last of its range: the shuffle leaves the order as it is */
const inOrder = () => 0.9999;
const seeds = [0, 0.25, 0.5, 0.75, 0.9999];

test.describe('which pop', () => {
  test('those yet to have their say first, the stand-ins after', () => {
    expect(hintCandidates([pop({ said: true }), pop(), pop({ said: true }), pop()], inOrder)).toEqual([1, 3, 0, 2]);
  });
  test('the row nearest the top of the screen first, at random within it', () => {
    const rows = [pop({ top: 300 }), pop({ top: 300 }), pop(), pop()];
    const orders = seeds.map((seed) => hintCandidates(rows, () => seed));
    for (const order of orders) expect(new Set(order.slice(0, 2))).toEqual(new Set([2, 3]));
    expect(new Set(orders.map(String)).size).toBeGreaterThan(1);
  });
  test('the stand-ins at random, whatever their row', () => {
    const said = [0, 100, 200, 300].map((top) => pop({ said: true, top }));
    const first = new Set(seeds.map((seed) => hintCandidates(said, () => seed)[0]));
    expect(first.size).toBeGreaterThan(1);
  });
  test('no stand-in while a pop yet to have its say is merely off screen', () => {
    expect(hintCandidates([pop({ onScreen: false }), pop({ said: true })], inOrder)).toEqual([]);
    expect(hintCandidates([pop({ onScreen: false }), pop(), pop({ said: true })], inOrder)).toEqual([1]);
    expect(hintCandidates([pop({ said: true, onScreen: false }), pop({ said: true })], inOrder)).toEqual([1]);
  });
  test('never one that may not', () => {
    expect(hintCandidates([pop({ may: false }), pop({ may: false, said: true }), pop()], inOrder)).toEqual([2]);
  });
  test('the six in the order 1 6 2 5 3 4 for a middling draw', () => {
    expect(hintCandidates(Array.from({ length: 6 }, () => pop()), () => 0.5).map((i) => i + 1)).toEqual([1, 6, 2, 5, 3, 4]);
  });
});

test.describe('how many', () => {
  test('five, or until every pop has had its say', () => {
    const six = new HintLog<number>(6);
    for (const i of [1, 2, 3, 4]) six.hinted(i);
    expect(six.over).toBe(false);
    six.hinted(1);
    expect(six.over).toBe(true);
    const two = new HintLog<number>(2);
    two.hinted(1);
    expect(two.over).toBe(false);
    two.greeted(2);
    expect(two.over).toBe(true);
  });
  test('never twice running, nor more than twice', () => {
    const log = new HintLog<string>(6);
    log.hinted('a');
    expect([log.mayHint('a'), log.mayHint('b')]).toEqual([false, true]);
    log.hinted('b');
    expect(log.mayHint('a')).toBe(true);
    log.hinted('a');
    log.hinted('b');
    expect(log.mayHint('a')).toBe(false);
  });
  test('the greeted pop has had its say, and may still stand in', () => {
    const log = new HintLog<string>(6);
    log.greeted('a');
    expect([log.hasSaid('a'), log.mayHint('a'), log.any]).toEqual([true, true, false]);
  });
});

test.describe('when', () => {
  test('the next 5 to 7 seconds on', () => {
    expect(nextHint(() => 0)).toBe(5000);
    expect(nextHint(() => 0.5)).toBe(6000);
  });
  test('looks that find none come every 0.7s, from the third miss 2.5s, until one fits or the guide is back in view', () => {
    const log = new HintLog<string>(6);
    expect([log.missed(), log.missed(), log.missed(), log.missed()]).toEqual([700, 700, 2500, 2500]);
    log.backInView();
    expect([log.missed(), log.missed(), log.missed()]).toEqual([700, 700, 2500]);
    log.hinted('a');
    expect(log.missed()).toBe(700);
  });

  const quiet = { now: 100_000, busy: false, tabHidden: false, scrolledAt: 0, greetedAt: 0, leftAt: 0 };
  test('at once, if nobody is there', () => {
    expect(holdOff(quiet)).toBe(0);
  });
  test('not while the visitor is at the pops, nor in a hidden tab, nor within 0.8s of a scroll', () => {
    expect(holdOff({ ...quiet, busy: true })).toBe(2500);
    expect(holdOff({ ...quiet, tabHidden: true })).toBe(700);
    expect(holdOff({ ...quiet, scrolledAt: 100_000 - 799 })).toBe(700);
    expect(holdOff({ ...quiet, scrolledAt: 100_000 - 800 })).toBe(0);
  });
  test('2.5s after the greeting opened and after the mouse left, whichever is later', () => {
    expect(holdOff({ ...quiet, greetedAt: 99_000 })).toBe(1500);
    expect(holdOff({ ...quiet, greetedAt: 98_000, leftAt: 99_500 })).toBe(2000);
    expect(holdOff({ ...quiet, leftAt: 97_500 })).toBe(0);
  });
});
