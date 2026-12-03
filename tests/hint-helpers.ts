import { expect, type Locator, type Page } from '@playwright/test';
import { hydrated } from './page-helpers';

/* -- Hints: a pop hops and types • • • now and then, until the visitor opens a bubble --

   Every hint test records each hint as it shows, measured from the page itself (not with the script's sums), and runs one checker,
   expectRules, over all of them:
     (a) the little bubble, with its tail, wholly on screen
     (b) at least 8px clear of every line of words (heading, intro, names, notes; line by line)
     (c) while the greeting is open, at least 12px clear of its bubble and of its tail, as drawn
     (d) never the greeted pop while its greeting is open
     (e) never the same pop twice running
     (f) no pop more than twice
     (g) a pop that has had its say (hinted, or greeted) only when no new pop fitted (above its ball or on either shoulder)
         and none was merely off screen
     (h) never over another pop's ball
   Rule, and the test that fails if it breaks (the checker runs in all of them):
     2.5s after the greeting opens before the first hint ............ "hints wait 2.5s after the greeting opens…"
     (c) the greeting's bubble, overlapping ........................... "hints wait 2.5s…" (600px: the next pops' dots sit near it)
     (c) the greeting's bubble, 12px and not less ....................... "a new pop's dots 10px from the greeting are ruled out…"
     (c) the greeting's tail ............................................ "the greeting's tail is kept clear, wherever it is drawn"
     (b) words, and line by line ........................................ "five hints…" (1280px: the middle pops' dots meet the intro),
                                                                          "a short last line leaves room beside it", "a phone scrolled…"
     (a) on screen: the top ............................................. "a new pop above the top of the screen is waited for"
     (a) on screen: the right edge ...................................... "a shoulder that would run off the right edge…"
     (d) ................................................................ "five hints… (after a greeting)" (1280px)
     (a), (b) with the dots' own tail ................................... "a pop's dots keep their tail clear of the words too"
     (e) ................................................................ "five hints…", "the greeted pop, its greeting closed…"
     (f) ................................................................ "no pop hints more than twice…"
     (g) new pops first, the greeted one counted as done ................ "the greeted pop, its greeting closed…", "five hints…"
     (g) wait while a new pop is off screen, below or above ............. "five hints…" (phone), "a new pop above the top…"
     the new pop nearest the top of the screen first .................... "a phone scrolled through reaches five different pops…"
     five at most ....................................................... "five hints…"
     the first 1.2s after the guide is in view (no greeting) ............ "without a greeting, the first hint comes 1.2s…"
     misses: 0.7s, from the third 2.5s, afresh once back in view ........ "a new pop above the top…"
     none within 0.8s of a scroll; a scroll doesn't end one showing ..... "a scroll lets a showing hint ride along…"
     the guide leaving the screen ends one; none while the tab is hidden  "the guide leaving the screen ends a showing hint…"
     the shoulder, where the spot above the ball has no room ........... "a phone scrolled through…"
     (h) the shoulder kept off the next column's ball .................. "no pop hints more than twice…" (940px)
     pauses: a pop pointed at or reached by keyboard, the greeting
       pointed at or focused, and 2.5s after the mouse leaves ........... "while the greeting is open, the visitor…"
     a pop coming forward ends a hint, the greeting's as it opens ....... "the greeting opening ends a hint that is showing"
     a bubble the visitor opens ends them for good (also once the guide
       has been away and back); the greeting doesn't .................... "a bubble the visitor opens…", "hints wait 2.5s…"
   Math.random, which only the hints use, is fixed in every test, so each chooses the same way every run. */

export type Box = { left: number; top: number; right: number; bottom: number };
export type Hint = {
  flavour: string;
  spot: '' | 'r' | 'l'; // above the ball, or on its right or left shoulder
  balls: Box[]; // the other pops' balls
  at: number;
  greeting: boolean;
  peep: Box[]; // the little bubble and its tail
  lines: Box[];
  said: Box[]; // the greeting's bubble and tail, while open
  vw: number;
  vh: number;
  freshFit: string[];
  freshAway: string[];
};
export type Notes = { hints: Hint[]; greetedAt: number | null; tries: number[]; random?: number; hidden?: boolean };

/** Notes every hint as it shows (a little bubble that stays in place: the ones tried and taken back go in the same task), and
    each look for one (`tries`: the script draws on Math.random as it orders the pops). Each hint is measured as the page draws
    it at rest: the little bubble and its tail (::before), every line of words (Range client rects), the greeting's bubble and tail (::before; the bubbles appear without their grow-in here), and,
    of the other pops yet to have their say (hinted, or `greeted`), which had their ball off screen and which would have fitted
    by rules (a) to (c). Also when the greeting opened, stamped as it begins to open (beforetoggle), as the script stamps it.
    `random` stands in for Math.random: a constant (0.9999 tries the pops in their order on the page), or null for a fixed
    pseudo-random sequence; a test may set `notes.random` part of the way through. `notes.hidden` stands in for document.hidden. */
function noteHints({ greeted, random }: { greeted: string[]; random: number | null }) {
  const w = window as unknown as { notes: Notes };
  w.notes = { hints: [], greetedAt: null, tries: [] };
  let seed = 7;
  const draw = random === null ? () => (seed = (seed * 16807) % 2147483647) / 2147483647 : () => random;
  Math.random = () => {
    if (w.notes.tries.at(-1) !== Date.now()) w.notes.tries.push(Date.now()); // each look draws (its order of the pops)
    return w.notes.random ?? draw();
  };
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => w.notes.hidden ?? false });
  const box = (r: Box): Box => ({ left: r.left, top: r.top, right: r.right, bottom: r.bottom });
  const gap = (a: Box, b: Box) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
  const flavour = (li: Element) => li.querySelector('.pops__btn')!.getAttribute('aria-controls')!.slice(4);
  /** an element's box and its ::before's, as drawn */
  function withTail(el: Element): Box[] {
    const r = el.getBoundingClientRect();
    const t = getComputedStyle(el, '::before');
    const left = r.left + parseFloat(t.left);
    const top = r.top + parseFloat(t.top);
    return [box(r), { left, top, right: left + parseFloat(t.width), bottom: top + parseFloat(t.height) }];
  }
  function peep(p: HTMLElement) {
    p.style.animation = 'none'; // its place at rest, not its pop-in
    const shapes = withTail(p);
    p.style.animation = '';
    return shapes;
  }
  addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll<HTMLElement>('.say').forEach((say) => (say.style.transition = 'none'));
  });
  document.addEventListener(
    'beforetoggle',
    (e) => {
      if ((e.target as Element).id === 'say-raspberry' && (e as ToggleEvent).newState === 'open') w.notes.greetedAt ??= Date.now();
    },
    true,
  );
  new MutationObserver((records) => {
    for (const r of records)
      for (const n of r.addedNodes) {
        if (!(n instanceof HTMLElement) || !n.classList.contains('peep') || n.dataset.probe) continue;
        if (!n.isConnected) continue; // one tried and taken back
        const vw = document.documentElement.clientWidth;
        const vh = innerHeight;
        const lines: Box[] = [];
        const ink = document.createRange();
        document.querySelectorAll('.card h2, .card__intro, .pops h3, .pops p').forEach((el) => {
          ink.selectNodeContents(el);
          for (const l of ink.getClientRects()) lines.push(box(l));
        });
        const greeting = document.querySelector('#say-raspberry:popover-open');
        const said = greeting ? withTail(greeting) : [];
        const fits = (shapes: Box[]) =>
          shapes[0].left >= 0 &&
          shapes[0].top >= 0 &&
          shapes[0].right <= vw &&
          shapes[1].bottom <= vh &&
          shapes.every((s) => lines.every((l) => gap(s, l) >= 8 - 0.01) && said.every((g) => gap(s, g) >= 12 - 0.01));
        const ballsBut = (li: Element) =>
          Array.from(document.querySelectorAll('.pops > li'))
            .filter((o) => o !== li)
            .map((o) => box(o.querySelector('.pops__btn')!.getBoundingClientRect()));
        const balls = ballsBut(n.parentElement!);
        const done = new Set([...greeted, ...w.notes.hints.map((h) => h.flavour)]);
        const fresh = Array.from(document.querySelectorAll('.pops > li')).filter((li) => li !== n.parentElement && !done.has(flavour(li)));
        const off = (li: Element) => {
          const b = li.querySelector('.pops__btn')!.getBoundingClientRect();
          return b.top < 0 || b.bottom > vh;
        };
        const freshFit = fresh
          .filter((li) => {
            if (off(li)) return false;
            return ['peep', 'peep peep--r', 'peep peep--l'].some((spot) => {
              const p = n.cloneNode(true) as HTMLElement;
              p.className = spot;
              p.dataset.probe = '1';
              li.appendChild(p);
              const shapes = peep(p);
              p.remove();
              const others = ballsBut(li);
              return fits(shapes) && shapes.every((s) => others.every((b) => gap(s, b) >= -0.01));
            });
          })
          .map(flavour);
        w.notes.hints.push({
          flavour: flavour(n.parentElement!),
          spot: n.classList.contains('peep--r') ? 'r' : n.classList.contains('peep--l') ? 'l' : '',
          balls,
          at: Date.now(),
          greeting: !!greeting,
          peep: peep(n),
          lines,
          said,
          vw,
          vh,
          freshFit,
          freshAway: fresh.filter(off).map(flavour),
        });
      }
  }).observe(document, { childList: true, subtree: true });
}

export const notes = (page: Page) => page.evaluate(() => (window as unknown as { notes: Notes }).notes);
export const hintsSoFar = async (page: Page) => (await notes(page)).hints;
export const showing = (page: Page) => page.locator('.peep:not(.out):not([data-probe])');
export const gap = (a: Box, b: Box) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

/** The checker: rules (a) to (g) on every hint. `greeted`: the pop the greeting opened, if it did. */
export function expectRules(hints: Hint[], greeted: string[]) {
  const flavours = hints.map((h) => h.flavour);
  hints.forEach((h, i) => {
    const what = `hint ${i + 1}, ${h.flavour}`;
    const [p, tail] = h.peep;
    expect(Math.min(p.left, p.top, h.vw - p.right, h.vh - tail.bottom), `${what}: (a) on screen`).toBeGreaterThanOrEqual(0);
    const words = Math.min(...h.lines.flatMap((l) => h.peep.map((s) => gap(s, l))));
    expect(words, `${what}: (b) clear of the words`).toBeGreaterThanOrEqual(8 - 0.01);
    if (h.said.length) {
      expect(Math.min(...h.peep.map((s) => gap(s, h.said[0]))), `${what}: (c) clear of the greeting`).toBeGreaterThanOrEqual(12 - 0.01);
      expect(Math.min(...h.peep.map((s) => gap(s, h.said[1]))), `${what}: (c) clear of its tail`).toBeGreaterThanOrEqual(12 - 0.01);
    }
    if (h.greeting) expect(greeted, `${what}: (d) the greeted pop, while greeting`).not.toContain(h.flavour);
    expect(Math.min(...h.balls.flatMap((b) => h.peep.map((s) => gap(s, b)))), `${what}: (h) over another pop's ball`).toBeGreaterThanOrEqual(-0.01);
    if (i) expect(h.flavour, `${what}: (e) twice running`).not.toBe(flavours[i - 1]);
    expect(flavours.slice(0, i + 1).filter((f) => f === h.flavour).length, `${what}: (f) more than twice`).toBeLessThanOrEqual(2);
    if ([...greeted, ...flavours.slice(0, i)].includes(h.flavour)) {
      expect(h.freshFit, `${what}: (g) again, while a new pop fitted`).toEqual([]);
      expect(h.freshAway, `${what}: (g) again, while a new pop was only off screen`).toEqual([]);
    }
  });
}

/** Lets the hints' time pass (the page's clock jumps ahead, 7s at a time: the longest gap between two) until there are `n`, or
    `rounds` jumps have gone by. Where none shows (a phone, where the guide is taller than the screen and the greeting covers
    much of it) the pops not yet hinted, but for `skip`, are scrolled to the middle of the screen in turn. */
export async function hintsUntil(page: Page, n: number, skip: string[] = [], rounds = 16) {
  let hints = await hintsSoFar(page);
  for (let i = 0; i < rounds && hints.length < n; i++) {
    const before = hints.length;
    await page.clock.fastForward(7000);
    hints = await hintsSoFar(page);
    if (hints.length > before) continue;
    const left = (await page.locator('.pops__btn').evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-controls')!.slice(4)))).filter(
      (f) => !skip.includes(f) && !hints.some((h) => h.flavour === f),
    );
    if (!left.length) continue;
    await page.locator(`.pops__btn[aria-controls="say-${left[i % left.length]}"]`).evaluate((b) => b.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(50); // the scroll event comes with the next frame (real time: the page's clock may be paused)
  }
  return hints;
}

/** The page's clock jumps ahead `rounds` times, 7s each, with no scrolling */
export async function jumps(page: Page, rounds: number) {
  for (let i = 0; i < rounds; i++) await page.clock.fastForward(7000);
  return hintsSoFar(page);
}

/** The pops have risen in (the scroll reveal's transition, which runs on real time whatever the page's clock): until then
    every box in the guide is a little lower than where it comes to rest */
export async function risen(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.getAnimations().filter((a) => a instanceof CSSTransition && ((a.effect as KeyframeEffect).target as Element)?.matches('.pops > li'))
            .length,
      ),
    )
    .toBe(0);
}

/** Scrolls the page so that `target`'s top edge is `y` down the screen, once the pops have risen in */
export async function scrollTopTo(page: Page, target: Locator, y: number) {
  for (let i = 0; i < 2; i++) {
    await target.evaluate((el, y) => scrollBy(0, el.getBoundingClientRect().top - y), y);
    await page.waitForTimeout(50); // the scroll event comes with the next frame (real time: the page's clock may be paused)
    await risen(page);
  }
}

export async function toTheGuide(page: Page, { greet = true, random = null as number | null, scroll = true } = {}) {
  await page.clock.install();
  await page.addInitScript(noteHints, { greeted: greet ? ['raspberry'] : [], random });
  await page.goto('/en');
  await hydrated(page);
  await page.evaluate(() => document.fonts.ready);
  // a press on the pops before the guide is in view (no click: nothing opens) means no greeting
  if (!greet) await page.locator('.pops').dispatchEvent('pointerdown');
  if (!scroll) return;
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await risen(page);
  await expect(page.locator('#say-raspberry')).toBeVisible({ visible: greet });
}

/** A little bubble tried in place on `flavour`'s pop, unseen, as drawn: its box, and its tail's */
export const probeWithTail = (page: Page, flavour: string) =>
  page.locator(`.pops > li:has([aria-controls="say-${flavour}"])`).evaluate((li) => {
    const p = document.createElement('span');
    p.className = 'peep';
    p.dataset.probe = '1';
    p.innerHTML = '<i></i><i></i><i></i>';
    p.style.animation = 'none';
    li.appendChild(p);
    const r = p.getBoundingClientRect();
    const t = getComputedStyle(p, '::before');
    const left = r.left + parseFloat(t.left);
    const top = r.top + parseFloat(t.top);
    const tail = { left, top, right: left + parseFloat(t.width), bottom: top + parseFloat(t.height) };
    p.remove(); // (after reading its tail: a detached element has no computed style)
    return [{ left: r.left, top: r.top, right: r.right, bottom: r.bottom }, tail];
  });
export const probe = async (page: Page, flavour: string) => (await probeWithTail(page, flavour))[0];

export const chromiumOnly = 'timing and choice, the same script in every engine: Chromium (desktop, phone) is enough';
export const desktopChromium = 'mouse, keyboard or one desktop layout, the same script in every engine: desktop Chromium is enough';
