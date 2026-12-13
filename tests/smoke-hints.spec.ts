import { expect, test, type Locator } from '@playwright/test';
import {
  expectRules,
  gap,
  hintsSoFar,
  hintsUntil,
  jumps,
  notes,
  probe,
  probeWithTail,
  risen,
  scrollTopTo,
  showing,
  toTheGuide,
  type Notes,
} from './hint-helpers';
import { mostlyInView, roomToGreet } from '../lib/guide-layout';
import { hydrated } from './page-helpers';

/* Timing and choice, the same script in every engine: Chromium is enough (@chromium), and desktop alone where a test needs a mouse,
   a keyboard or one desktop layout (@desktop). */

/* At 600px wide the greeting's bubble reaches across the next pops' columns: their dots would sit just under it. */
test('hints wait 2.5s after the greeting opens, then play beside it: never over it or its tail, never from its pop', { tag: '@chromium' }, async ({ page }, info) => {
  if (!info.project.use.hasTouch) await page.setViewportSize({ width: 600, height: 900 });
  await toTheGuide(page);
  await page.clock.runFor(3000); // the clock's own timers, in turn: the first hint lands when it was due
  const { greetedAt, hints: first } = await notes(page);
  expect(first).toHaveLength(1);
  expect(first[0].greeting).toBe(true);
  expect(first[0].at - greetedAt!).toBeGreaterThanOrEqual(2400);
  const hints = await hintsUntil(page, 5, ['cocoa']);
  expectRules(hints, ['cocoa']);
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBeNull(); // the greeting doesn't count
});

/* Five, then no more. The pops are tried in their order on the page (random 0.9999), so where a stand-in is needed while the
   greeting is open, the greeted pop is the first one tried. A desktop reaches five (three pops fit, and stand in); on a phone
   only two pops' dots clear the words above them, and a stand-in never comes while a new pop is off screen, as two always are. */
for (const greet of [true, false]) {
  test(`five hints, then no more: new pops first, never one twice running (${greet ? 'after a greeting' : 'without a greeting'})`, { tag: '@chromium' }, async ({
    page,
  }, info) => {
    await toTheGuide(page, { greet, random: 0.9999 });
    const hints = await hintsUntil(page, 5, greet ? ['cocoa'] : []);
    if (!info.project.use.hasTouch) expect(hints).toHaveLength(5);
    expect(hints.length).toBeGreaterThan(0);
    expectRules(hints, greet ? ['cocoa'] : []);
    expect(await jumps(page, 2)).toHaveLength(hints.length); // and that was all, however long the visitor stays
  });
}

test('the greeted pop, its greeting closed, hints only when no new pop fits', { tag: '@chromium' }, async ({ page }, info) => {
  await toTheGuide(page, { random: 0.9999 }); // in page order: the greeted pop is tried first
  const close = page.locator('#say-cocoa .say__x');
  if (info.project.use.hasTouch) await close.tap();
  else {
    await close.click();
    await page.mouse.move(1, 1); // off the pops, which only pause the hints
  }
  await expect(page.locator('#say-cocoa')).toBeHidden();
  const hints = await hintsUntil(page, 5, ['cocoa']);
  expect(hints.length).toBeGreaterThan(0);
  expectRules(hints, ['cocoa']);
});

test('the greeting\'s tail is kept clear, wherever it is drawn', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // No layout puts a pop's dots near the tail (it hangs under the greeted ball, and the bubble is under it), so it is drawn
  // here as a long one standing 5px to the right of the second pop's dots, clear of the bubble; tried in page order, that pop
  // comes first.
  await toTheGuide(page, { random: 0.9999 });
  const dots = await probe(page, 'vanilla');
  await page.locator('#say-cocoa').evaluate((say, dots) => {
    const x = parseFloat(say.style.left);
    const y = parseFloat(say.style.top);
    say.dataset.lean = 'r';
    say.style.setProperty('--tail', dots.right + 5 - x + 'px');
    say.style.setProperty('--reach', y - dots.top + 'px');
  }, dots);
  const hints = await hintsUntil(page, 2, ['cocoa']);
  expect(hints).toHaveLength(2);
  expectRules(hints, ['cocoa']);
});

test('a short last line leaves room beside it', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // The intro as two lines: a long one above the fourth pop's dots, 8px clear of them, and a short one beside them, far to the
  // left. The intro's box as a whole comes within 8px of the dots; its lines don't.
  await toTheGuide(page, { greet: false, random: 0.9999 });
  const intro = page.locator('.card__intro');
  await intro.evaluate((el) => {
    el.textContent = 'Mix them however you like, in boxes of six to twenty-four.\nGo on.';
    el.style.cssText = 'position:relative;white-space:pre;text-align:left;width:max-content;margin-inline:auto';
  });
  const dots = await probe(page, 'redvelvet'); // with the intro two lines tall: the pops below have moved down
  await intro.evaluate((el, dots) => {
    const ink = document.createRange();
    ink.selectNodeContents(el);
    el.style.top = dots.top - 4 - ink.getBoundingClientRect().bottom + 'px';
  }, dots);
  const lines = await intro.evaluate((el) => {
    const ink = document.createRange();
    ink.selectNodeContents(el);
    return Array.from(ink.getClientRects(), (r) => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom })).filter(
      (r) => r.right > r.left, // not the newline's empty box
    );
  });
  expect(lines.length).toBe(2); // the fixture is as meant: the first line over the dots, 8px clear, the second clear beside them
  expect(Math.min(...lines.map((l) => gap(dots, l)))).toBeGreaterThanOrEqual(8);
  expect(lines[0].left).toBeLessThan(dots.left);
  expect(lines[0].right).toBeGreaterThan(dots.right);
  const hints = await hintsUntil(page, 5);
  expectRules(hints, []);
  expect(hints.find((h) => h.flavour === 'redvelvet')?.spot).toBe(''); // over its ball, beside the short line (not on a shoulder)
});

test('a pop\'s dots keep their tail clear of the words too', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // Nothing on the page sits just under a pop's dots, beside their tail, so the intro is moved there as one short line: under
  // the first pop's dots, 10px below their box, across their tail. Tried in page order, that pop comes first.
  await toTheGuide(page, { greet: false, random: 0.9999 });
  const intro = page.locator('.card__intro');
  await intro.evaluate((el) => {
    el.textContent = 'Go on.';
    el.style.cssText = 'position:relative;white-space:pre;width:max-content;margin-inline:auto';
  });
  const [dots, tail] = await probeWithTail(page, 'cocoa');
  const line = await intro.evaluate((el, [dots, tail]) => {
    const ink = document.createRange();
    ink.selectNodeContents(el);
    const r = ink.getBoundingClientRect();
    el.style.left = tail.left - 4 - r.left + 'px';
    el.style.top = dots.bottom + 10 - r.top + 'px';
    const l = ink.getBoundingClientRect();
    return { left: l.left, top: l.top, right: l.right, bottom: l.bottom };
  }, [dots, tail]);
  expect(gap(dots, line)).toBeGreaterThanOrEqual(8); // the fixture is as meant: clear of the dots' box, not of their tail
  expect(gap(tail, line)).toBeLessThan(8);
  const hints = await hintsUntil(page, 2);
  expect(hints).toHaveLength(2);
  expectRules(hints, []);
});

test('no pop hints more than twice: with two that fit, four hints and then none', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // At 940px wide (the six in a row, at their smallest), beside the greeting, only two pops' dots fit anywhere (the others meet
  // the intro, the greeting or a neighbour's ball, over the ball and on both shoulders), all on screen, so they stand in for
  // each other.
  await page.setViewportSize({ width: 940, height: 768 });
  // In page order the two hint in turn; then, with 0.5, the pops are tried in the order 1 6 2 5 3 4: the last of the two first.
  await toTheGuide(page, { random: 0.9999 });
  expect(await jumps(page, 2)).toHaveLength(2);
  await page.evaluate(() => ((window as unknown as { notes: Notes }).notes.random = 0.5));
  const hints = await jumps(page, 8);
  expectRules(hints, ['cocoa']);
  const counts = hints.map((h) => hints.filter((o) => o.flavour === h.flavour).length);
  expect(Math.max(...counts)).toBe(2); // the fixture is as meant: a pop did come again
});

test('a new pop above the top of the screen is waited for; misses back off from the third, and afresh once back in view', { tag: '@phone' }, async ({ page }) => {
  // Tried in page order. First the second row's balls at the very top of the screen, their dots above it: they don't fit, and
  // a pop lower down hints. Then the second row a little lower, its dots on screen: they hint, and the first row, wholly above
  // the screen, is only off screen, so none of those that have hinted comes again.
  await toTheGuide(page, { greet: false, random: 0.9999, scroll: false });
  const ball = page.locator('.pops__btn[aria-controls="say-redvelvet"]');
  await scrollTopTo(page, ball, 5);
  expect((await jumps(page, 3)).length).toBeGreaterThan(0);
  await scrollTopTo(page, ball, 70);
  for (let i = 0; i < 6; i++) await page.clock.runFor(7000); // the page's own timers, each when due
  const hints = await hintsSoFar(page);
  expectRules(hints, []);
  expect(hints.map((h) => h.flavour)).toContain('redvelvet');
  expect(hints.at(-1)!.freshAway.length).toBeGreaterThan(0);
  // after the last hint, every look misses: the next 0.7s later, then 0.7s, then from the third miss 2.5s
  const after = (await notes(page)).tries.filter((t) => t > hints.at(-1)!.at);
  const gaps = after.slice(1, 5).map((t, i) => t - after[i]);
  expect(gaps.map(Math.round)).toEqual([700, 700, 2500, 2500]);
  // the guide away and back: from 0.7s again
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(100);
  const back = await page.evaluate(() => Date.now());
  await scrollTopTo(page, ball, 70);
  await page.clock.runFor(6000);
  const again = (await notes(page)).tries.filter((t) => t > back);
  expect(Math.round(again[1] - again[0])).toBe(700);
  expect(await hintsSoFar(page)).toHaveLength(hints.length);
});

/* On a phone the spot above most balls is too tight (the notes of the row above); the shoulder takes it. A visitor scrolling
   down the guide after the greeting, steadily and never back, sees the other five pops each hint once, with no stand-in: of the
   new pops that fit, the one nearest the top of the screen goes first, before it leaves. Whatever Math.random gives. */
for (const width of [390, 412])
  for (const random of [null, 0, 0.5, 0.9999]) {
    test(`a phone scrolled through reaches five different pops, on their shoulders where need be (${width}px, random ${random ?? 'sequence'})`, { tag: '@phone' }, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 844 });
      await toTheGuide(page, { random });
      let hints = await hintsSoFar(page);
      for (let i = 0; i < 16 && hints.length < 5; i++) {
        hints = await jumps(page, 1); // one look, at most one hint, per stop
        await page.evaluate(() => scrollBy(0, 120));
        await page.waitForTimeout(50); // the scroll event comes with the next frame
      }
      expectRules(hints, ['cocoa']);
      expect(new Set(hints.map((h) => h.flavour)).size).toBe(5);
      expect(hints.filter((h) => h.spot).length).toBeGreaterThan(0);
    });
  }

test('without a greeting, the first hint comes 1.2s after the guide is in view', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  await toTheGuide(page, { greet: false, random: 0.9999, scroll: false });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await page.waitForTimeout(100); // the scroll and the guide coming into view are noted
  await risen(page);
  await page.clock.runFor(1150);
  expect(await hintsSoFar(page)).toHaveLength(0);
  await page.clock.runFor(100);
  expect(await hintsSoFar(page)).toHaveLength(1);
});

test('a scroll lets a showing hint ride along with its pop, and holds the next for 0.8s', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  await toTheGuide(page, { greet: false, random: 0.9999 }); // in page order; the next hint 5s + 0.9999 × 2s after one
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  const [first] = await hintsUntil(page, 1);
  await expect(showing(page)).toHaveCount(1);
  await page.evaluate(() => scrollBy(0, 30));
  await page.waitForTimeout(50); // the scroll event comes with the next frame
  await expect(showing(page)).toHaveCount(1);
  // a scroll 0.1s before the next is due: none within 0.8s of it (the look due then waits, 0.7s at a time), then the next
  await page.clock.runFor(first.at + 6900 - (await page.evaluate(() => Date.now())));
  await page.evaluate(() => scrollBy(0, 10));
  await page.waitForTimeout(50);
  await page.clock.runFor(800);
  expect(await hintsSoFar(page)).toHaveLength(1);
  await page.clock.runFor(800);
  expect(await hintsSoFar(page)).toHaveLength(2);
});

test('the guide leaving the screen ends a showing hint; a hidden tab has none', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  await toTheGuide(page, { greet: false, random: 0.9999 });
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
  expect(await hintsUntil(page, 1)).toHaveLength(1);
  await expect(showing(page)).toHaveCount(1);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(showing(page)).toHaveCount(0); // its own end is 2.3s away on the paused clock
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await page.waitForTimeout(100);
  await page.evaluate(() => ((window as unknown as { notes: Notes }).notes.hidden = true));
  expect(await jumps(page, 3)).toHaveLength(1);
  await page.evaluate(() => ((window as unknown as { notes: Notes }).notes.hidden = false));
  expect(await jumps(page, 1)).toHaveLength(2);
});

test('a new pop\'s dots 10px from the greeting are ruled out: it keeps 12px', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // The greeting's bubble moved up to end 10px above the second pop's dots (its tail points up, away from them); in page order
  // that pop is the first new one tried.
  await toTheGuide(page, { random: 0.9999 });
  const dots = await probe(page, 'vanilla');
  const greeting = page.locator('#say-cocoa');
  await greeting.evaluate((say: HTMLElement, dots) => (say.style.top = dots.top - 10 - say.offsetHeight + 'px'), dots);
  const g = (await greeting.boundingBox())!;
  expect(gap(dots, { left: g.x, top: g.y, right: g.x + g.width, bottom: g.y + g.height })).toBeCloseTo(10, 0); // as meant
  const hints = await jumps(page, 2);
  expect(hints.length).toBeGreaterThan(0);
  expectRules(hints, ['cocoa']);
});

test('a shoulder that would run off the right edge of the screen is ruled out', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // No layout puts the last pop near the right edge, so the row is moved right (translate: nothing else moves) until its ball
  // is 10px from it, and the greeting's bubble is moved to stand 13px left of its right shoulder, over its other two spots.
  await toTheGuide(page, { random: 0.9999 });
  const oreo = page.locator('.pops > li').last();
  await page.locator('.pops').evaluate((pops) => {
    const b = pops.lastElementChild!.querySelector('.pops__btn')!.getBoundingClientRect();
    pops.style.translate = document.documentElement.clientWidth - 10 - b.right + 'px 0';
  });
  const spots = await oreo.evaluate((li) =>
    ['peep', 'peep peep--l', 'peep peep--r'].map((cls) => {
      const p = document.createElement('span');
      p.className = cls;
      p.dataset.probe = '1';
      p.innerHTML = '<i></i><i></i><i></i>';
      p.style.animation = 'none';
      li.appendChild(p);
      const r = p.getBoundingClientRect();
      p.remove();
      return { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    }),
  );
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  expect(spots[2].right).toBeGreaterThan(vw); // as meant: the right shoulder runs off the screen
  await page.locator('#say-cocoa').evaluate((say: HTMLElement, [over, left, right]) => {
    say.style.left = right.left - 13 - say.offsetWidth + 'px';
    say.style.top = Math.min(over.top, left.top) - 20 + 'px';
  }, spots);
  const hints = await jumps(page, 8);
  expectRules(hints, ['cocoa']);
  expect(hints.map((h) => h.flavour)).not.toContain('oreo');
});

test('the greeting opening ends a hint that is showing', { tag: ['@chromium', '@desktop'] }, async ({ page }) => {
  // The guide in view (as hints need it) with the first ball low on the screen: no room for the greeting under it, so a hint
  // plays first. Then the page scrolls up just far enough and the greeting opens. Both come from the page as it is drawn (the
  // bubble's height, the ball, the card: lib/guide-layout mostlyInView and roomToGreet), so they hold however long the words are.
  await toTheGuide(page, { random: 0.9999, scroll: false });
  const ball = page.locator('.pops__btn').first();
  const { height, width, tall, below, card, screen } = await ball.evaluate((b) => {
    const say = document.getElementById(b.getAttribute('aria-controls')!)!;
    say.style.display = 'block';
    say.style.visibility = 'hidden';
    const height = say.offsetHeight;
    say.style.display = say.style.visibility = '';
    const box = b.getBoundingClientRect();
    const guide = document.querySelector('#flavours .card')!.getBoundingClientRect();
    return { height, width: box.width, tall: box.height, below: box.top - guide.top, card: guide.height, screen: innerHeight };
  });
  const at = (top: number) => ({ left: 0, right: width, top, bottom: top + tall });
  const guideInView = (top: number) =>
    mostlyInView(Math.min(top - below + card, screen) - Math.max(top - below, 0), card, screen);
  // the guide lifts its pops unless motion is reduced (components/effects/flavours/guide.ts)
  const lifts = await page.evaluate(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const fits = (top: number) => roomToGreet(at(top), height, screen, lifts);
  // the lowest place for the ball, whole on the screen, at which the guide still counts as in view
  let low = Math.floor(screen - tall - 2);
  while (low > 0 && !guideInView(low)) low -= 2;
  expect(guideInView(low) && !fits(low), `a ball at ${low}px: guide in view, and no room for a ${height}px bubble`).toBe(true);
  let up = 20;
  while (up < low && !fits(low - up)) up += 20;
  expect(fits(low - up), 'somewhere higher up, the bubble has room').toBe(true);
  up += 20; // and some to spare
  await scrollTopTo(page, ball, low);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  expect(await hintsUntil(page, 1, ['cocoa'], 3)).toHaveLength(1);
  await expect(page.locator('#say-cocoa')).toBeHidden();
  await expect(showing(page)).toHaveCount(1);
  await page.evaluate((up) => scrollBy(0, up), up);
  await page.waitForTimeout(50); // the scroll event comes with the next frame
  await page.clock.runFor(600); // still for 0.45s: the greeting opens
  await expect(page.locator('#say-cocoa')).toBeVisible();
  await expect(showing(page)).toHaveCount(0);
});

test('while the greeting is open, the visitor at a pop or in the greeting ends a hint at once, and none starts till 2.5s after', { tag: ['@chromium', '@desktop'] }, async ({
  page,
}) => {
  await toTheGuide(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  const greeting = page.locator('#say-cocoa');
  /** a hint showing, then `act`: it goes at once (its own end is 2.3s away on the paused clock) and none follows; then `undo` */
  async function ends(act: () => Promise<unknown>, undo: () => Promise<unknown>, mouse: boolean) {
    const count = (await hintsSoFar(page)).length + ((await showing(page).count()) ? 0 : 1);
    expect(await hintsUntil(page, count, ['cocoa'])).toHaveLength(count);
    await expect(showing(page)).toHaveCount(1);
    await act();
    await expect(showing(page)).toHaveCount(0);
    await jumps(page, 2);
    await page.clock.runFor(2000); // the next look is due 0.5s from now
    expect(await hintsSoFar(page)).toHaveLength(count);
    await expect(greeting).toBeVisible();
    await undo();
    if (!mouse) return;
    // the mouse gone: none for 2.5s from that moment, then the next
    await page.clock.runFor(2400);
    expect(await hintsSoFar(page)).toHaveLength(count);
    await page.clock.runFor(200);
    expect(await hintsSoFar(page)).toHaveLength(count + 1);
  }
  const blur = () => page.evaluate(() => (document.activeElement as HTMLElement).blur());
  /** the mouse to the middle of `target`, as it stands (hover() would scroll the page if a hopping pop's picture were over it) */
  const pointAt = async (target: Locator) => {
    const b = (await target.boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  };
  await ends(() => pointAt(page.locator('.pops > li').last().locator('h3')), () => page.mouse.move(1, 1), true);
  await ends(
    async () => {
      await page.locator('.pops__btn').nth(4).focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement!.matches('.pops__btn:focus-visible'))).toBe(true);
    },
    blur,
    false,
  );
  await ends(() => pointAt(greeting.locator('p').nth(1)), () => page.mouse.move(1, 1), true);
  await ends(() => greeting.locator('.say__x').focus(), blur, false);
  expectRules(await hintsSoFar(page), ['cocoa']);
});

test('a bubble the visitor opens ends the hints for good', { tag: '@chromium' }, async ({ page }, info) => {
  await toTheGuide(page);
  expect(await hintsUntil(page, 1, ['cocoa'])).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBeNull();
  const ball = page.locator('.pops > li').nth(1).locator('.pops__btn');
  await ball.scrollIntoViewIfNeeded();
  if (info.project.use.hasTouch) await ball.tap();
  else await ball.click();
  await expect(page.locator('#say-vanilla')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBe('1');
  await page.clock.fastForward(7000);
  await expect(page.locator('.peep')).toHaveCount(0);
  await page.keyboard.press('Escape');
  if (!info.project.use.hasTouch) await page.mouse.move(1, 1); // off the pops, which only pause the hints
  expect(await jumps(page, 2)).toHaveLength(1);
  // the guide scrolled away and back: still none
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(100);
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await page.waitForTimeout(100);
  expect(await jumps(page, 2)).toHaveLength(1);
  // and on the next visit none at all
  await page.reload();
  await hydrated(page);
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  expect(await jumps(page, 2)).toEqual([]);
});
