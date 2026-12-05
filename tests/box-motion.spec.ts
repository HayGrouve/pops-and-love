import { readFileSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { boxSizes, LARGEST_BOX, SMALLEST_BOX, staggerDelays } from '../lib/box';
import { flavourIds } from '../dictionaries';
import { takeOutLabel, tally } from '../lib/box-text';
import { shapesSold } from '../lib/prices';
import {
  add,
  boxOf,
  fillWith,
  heading,
  minus,
  openBox,
  openFlavour,
  plus,
  section,
  seeYourBox,
  setSize,
  slider,
  stepButton,
  words,
  GROWING_BOX,
  MIDDLE_BOX,
} from './box-helpers';

/*
 * Create your box, the motion. Motion is asserted through the
 * animation API (getAnimations(), keyframes, delays, computed styles), never by eye and never with a real wait: an animation is
 * finished with Animation.finish() rather than waited out. Desktop Chromium runs the timings (@desktop); the phone runs the strip
 * (@phone); Firefox and WebKit run the step morph, the no-View-Transition swap and the reduced-motion swap (@engines).
 */

/** In the page: what animates under `selector` (elements and their pseudo-elements), and how */
async function animations(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const els = [...document.querySelectorAll(selector)];
    return els.flatMap((el) =>
      el.getAnimations().map((a) => {
        const effect = a.effect as KeyframeEffect;
        const props = new Set<string>();
        if (a instanceof CSSTransition) props.add(a.transitionProperty);
        else for (const k of effect.getKeyframes()) for (const p of Object.keys(k)) if (!['offset', 'computedOffset', 'easing', 'composite'].includes(p)) props.add(p);
        return {
          name: a instanceof CSSAnimation ? a.animationName : a instanceof CSSTransition ? `transition:${a.transitionProperty}` : 'other',
          delay: Number(effect.getTiming().delay ?? 0),
          duration: Number(effect.getTiming().duration ?? 0),
          slot: (el as HTMLElement).dataset.slot ?? (el as HTMLElement).dataset.leaving ?? null,
          cls: el.getAttribute('class') ?? '', // an SVG's className is an SVGAnimatedString
          props: [...props],
        };
      }),
    );
  }, selector);
}

/** Every animation in the section, in any state, run to its end (its finish events fire, so the copies remove themselves) */
const finishAll = (page: Page) =>
  page.evaluate(() => {
    for (const a of document.getAnimations()) if (a.playState !== 'finished') a.finish();
  });

const stage = '#box .box__stage';
const pops = `${stage} .boxpic__pop`;

test.describe('taps', { tag: '@desktop' }, () => {
  test('a + drops exactly that slot’s pop, shadow and lip, which come to rest at transform none and opacity 1', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', 'raspberry');
    await openFlavour(page, 'lemon');
    await finishAll(page);
    await plus(page, 'en', 'lemon').click();
    const now = await animations(page, `${stage} [data-slot]`);
    expect(now.filter((a) => a.slot === '1').map((a) => a.name).sort()).toEqual(['box-drop', 'box-rim-drop', 'box-shadow-drop']);
    // slot 0 dropped earlier: nothing restarted it
    expect(now.filter((a) => a.slot === '0' && a.name.startsWith('box-'))).toEqual([]);
    expect(now.find((a) => a.name === 'box-drop')!.duration).toBe(320);
    await finishAll(page);
    const rest = await page.locator(`${pops}[data-slot="1"]`).evaluate((el) => [getComputedStyle(el).transform, getComputedStyle(el).opacity]);
    expect(rest).toEqual(['none', '1']);
  });

  test('a − lifts out at once, every pop shape with the one look’s layers; a − during a drop leaves no pop in that slot once the motion ends', async ({
    page,
  }) => {
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await finishAll(page);
    // what lifts with each pop shape: the box shows one look (#52), the same round pop, so every shape lifts with its shadow and lip
    const layers = ['box-fade-out', 'box-lift', 'box-rim-lift', 'box-shadow-lift'];
    for (const [i, shape] of shapesSold(flavourIds[0]).entries()) {
      // + and − in one task (the open flavour's): the pop is still dropping when it's taken out
      await page.evaluate((i) => {
        const buttons = document.querySelectorAll<HTMLButtonElement>('#box .box__flavour:first-child .box__count button');
        buttons[2 * i + 1].click();
        buttons[2 * i].click();
      }, i);
      await expect(page.locator(pops)).toHaveCount(0);
      const lifting = await animations(page, `${stage} .boxpic__ghost`);
      expect(lifting.filter((a) => a.slot === '0').map((a) => a.name).sort(), shape).toEqual(layers);
      expect(lifting.every((a) => a.delay <= 70)).toBe(true); // at once (the pop keeps its colour 70 ms before it fades)
      await finishAll(page);
      await expect(page.locator(`${stage} .boxpic__ghost`)).toHaveCount(0);
      await expect(page.locator(`${pops}[data-slot="0"]`)).toHaveCount(0);
    }
  });

  test('many quick + presses: as many pops, and the tally, at once, nothing queued, no control aria-disabled while moving', async ({ page }) => {
    const t = words('en');
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    // the first shape Blueberry is made in
    const pop = { flavour: 'blueberry', shape: shapesSold('blueberry')[0] } as const;
    const many = MIDDLE_BOX - 2;
    await openFlavour(page, 'blueberry');
    await finishAll(page);
    const seen = await page.evaluate((count) => {
      const add = document.querySelectorAll<HTMLButtonElement>('#box-shapes-blueberry .box__count button:last-child')[0];
      for (let i = 0; i < count; i++) add.click();
      return {
        pops: document.querySelectorAll('#box .box__stage .boxpic__pop').length,
        dropping: document.querySelectorAll('#box .box__stage .boxpic__pop[data-drop]').length,
        tally: document.querySelector('#box .box__stage .box__tallytext')!.textContent,
        disabled: [...document.querySelectorAll('#box .box__count button, #box .box__shortcuts > button')]
          .filter((b) => b.getAttribute('aria-disabled') === 'true')
          .map((b) => b.getAttribute('aria-label') ?? b.textContent),
      };
    }, many);
    expect(seen.pops).toBe(many);
    expect(seen.dropping).toBe(many);
    expect(seen.tally).toBe(tally(boxOf(MIDDLE_BOX, ...Array(many).fill(pop)), t, 'en'));
    // only the − of the pops not in the box, as before the taps: nothing turned off because something moves
    const empty = flavourIds.flatMap((id) => shapesSold(id).filter((shape) => id !== pop.flavour || shape !== pop.shape).map((shape) => takeOutLabel(id, shape, t)));
    expect(seen.disabled.sort()).toEqual(empty.sort());
    expect((await animations(page, pops)).filter((a) => a.name === 'box-drop')).toHaveLength(many);
  });

  test('Fill on the biggest box, empty: delays rise in slot order, the last at most 360 ms; Clear: they fall in reverse, the last at most 200 ms', async ({
    page,
  }) => {
    await openBox(page, 'en');
    await setSize(page, LARGEST_BOX);
    await finishAll(page);
    await fillWith(page, 'en', 'vanilla');
    const drops = (await animations(page, pops)).filter((a) => a.name === 'box-drop');
    expect(drops).toHaveLength(LARGEST_BOX);
    const bySlot = drops.sort((a, b) => Number(a.slot) - Number(b.slot)).map((a) => a.delay);
    staggerDelays(LARGEST_BOX, 'drop').forEach((delay, i) => expect(bySlot[i]).toBeCloseTo(delay, 3));
    for (let i = 1; i < bySlot.length; i++) expect(bySlot[i]).toBeGreaterThan(bySlot[i - 1]);
    expect(bySlot.at(-1)).toBeLessThanOrEqual(360);
    await finishAll(page);

    await section(page).locator('.box__clear').click();
    const lifts = (await animations(page, `${stage} .boxpic__ghost--pop`)).filter((a) => a.name === 'box-lift');
    expect(lifts).toHaveLength(LARGEST_BOX);
    const liftBySlot = lifts.sort((a, b) => Number(a.slot) - Number(b.slot)).map((a) => a.delay);
    staggerDelays(LARGEST_BOX, 'lift').forEach((delay, i) => expect(liftBySlot[i]).toBeCloseTo(delay, 3));
    for (let i = 1; i < liftBySlot.length; i++) expect(liftBySlot[i]).toBeLessThan(liftBySlot[i - 1]);
    expect(liftBySlot[0]).toBeLessThanOrEqual(200);

    // Undo: the pops come back with the Fill stagger
    await finishAll(page);
    await section(page).locator('.box__clear').click(); // Undo, in the bin's place
    const back = (await animations(page, pops)).filter((a) => a.name === 'box-drop').map((a) => a.delay);
    back.sort((a, b) => a - b);
    staggerDelays(LARGEST_BOX, 'drop').forEach((delay, i) => expect(back[i]).toBeCloseTo(delay, 3));
  });

  test('a restored box renders with no drop on any slot', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', 'raspberry', 'lemon', 'lemon');
    await page.reload();
    await expect(page.locator(pops)).toHaveCount(3);
    await expect(page.locator(`#box [data-drop]`)).toHaveCount(0);
    expect((await animations(page, `#box .boxpic [data-slot]`)).filter((a) => a.name.startsWith('box-'))).toEqual([]);
  });

  test('a slider step runs one crossfade; after "Make it a box of…" the added pop drops after it', async ({ page }) => {
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await finishAll(page);
    // the step and the reading in one task: the copy lives only 240 ms, so a second round trip could miss it on a busy machine
    const step = await page.evaluate((next) => {
      const range = document.getElementById('box-size') as HTMLInputElement;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(range, next);
      range.dispatchEvent(new Event('input', { bubbles: true }));
      const copies = [...document.querySelectorAll('#box .box__stage > .boxpic--leaving')];
      return { count: copies.length, fades: copies.flatMap((el) => el.getAnimations().map((a) => [(a as CSSAnimation).animationName, Number(a.effect!.getTiming().duration)])) };
    }, String(boxSizes[1]));
    expect(step).toEqual({ count: 1, fades: [['box-fade-out', 240]] });
    await finishAll(page);
    // a fast drag, every step in one go: one fading copy at a time, never a stack of them
    const copies = await page.evaluate((sizes) => {
      const range = document.getElementById('box-size') as HTMLInputElement;
      const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      const seen: number[] = [];
      for (const v of sizes) {
        set.call(range, v);
        range.dispatchEvent(new Event('input', { bubbles: true }));
        seen.push(document.querySelectorAll('#box .box__stage > .boxpic--leaving').length);
      }
      return seen;
    }, boxSizes.slice(2).map(String));
    expect(Math.max(...copies)).toBeLessThanOrEqual(1);
    await finishAll(page);
    await slider(page).focus();
    await page.keyboard.press('Home');
    await finishAll(page);
    // the smallest box is full already
    if (GROWING_BOX > SMALLEST_BOX) {
      await setSize(page, GROWING_BOX);
      await fillWith(page, 'en', 'lemon');
      await finishAll(page);
    }
    await openFlavour(page, 'caramel');
    await plus(page, 'en', 'caramel').click({ force: true }); // aria-disabled on a full box, and still pressable: the box-full note
    // the press and the readings in one task, as above
    const after = await page.evaluate(() => {
      document.querySelector<HTMLButtonElement>('#box .box__note--full button')!.click();
      const copies = [...document.querySelectorAll('#box .box__stage > .boxpic--leaving')];
      const drops = [...document.querySelectorAll<HTMLElement>('#box .box__stage > .boxpic:not(.boxpic--leaving) .boxpic__pop')].flatMap((el) =>
        el
          .getAnimations()
          .filter((a) => (a as CSSAnimation).animationName === 'box-drop')
          .map((a) => ({ delay: Number(a.effect!.getTiming().delay), flavour: el.dataset.flavour })),
      );
      return {
        count: copies.length,
        fades: copies.flatMap((el) => el.getAnimations().map((a) => [(a as CSSAnimation).animationName, Number(a.effect!.getTiming().duration)])),
        drops,
      };
    });
    expect(after.count).toBe(1);
    expect(after.fades).toEqual([['box-fade-out', 240]]);
    expect(after.drops).toHaveLength(1);
    expect(after.drops[0].flavour).toBe('caramel');
    expect(after.drops[0].delay).toBeGreaterThanOrEqual(240); // the added pop drops once the crossfade is over
    await finishAll(page);
    await expect(page.locator(`${stage} .boxpic--leaving`)).toHaveCount(0);
  });

  test('nothing in the builder animates anything but transform and opacity, and nothing uses --spring', async ({ page }) => {
    const css = readFileSync(path.join(__dirname, '../components/box/box.css'), 'utf8');
    expect(css).not.toContain('--spring');
    const seen: { name: string; props: string[] }[] = [];
    const look = async () => seen.push(...(await animations(page, '#box, #box *')));
    await openBox(page, 'en');
    await add(page, 'en', 'raspberry', 'lemon');
    await look();
    await setSize(page, boxSizes[1]);
    await look();
    // "Make it a box of…" further down needs a bigger one
    await setSize(page, boxSizes.length > 2 ? boxSizes[1] : SMALLEST_BOX);
    await section(page).locator('.box__stage .boxpic__pop[data-slot="0"]').hover();
    await look();
    await minus(page, 'en', 'lemon').click();
    await look();
    await fillWith(page, 'en', 'vanilla');
    await look();
    await plus(page, 'en', 'lemon').click({ force: true });
    await section(page).locator('.box__note--full').getByRole('button').click();
    await look();
    await openFlavour(page, 'vanilla');
    await look();
    await section(page).locator('.box__clear').click();
    await look();
    await section(page).locator('.box__clear').click(); // Undo, in the bin's place
    await look();
    await fillWith(page, 'en', 'lemon');
    await seeYourBox(page, 'en').click();
    await expect(section(page).locator('.box__done')).toBeVisible();
    await look();
    expect(seen.some((a) => a.name === 'box-present')).toBe(true);
    for (const a of seen) for (const p of a.props) expect(['transform', 'opacity'], `${a.name} animates ${p}`).toContain(p);
  });
});

test.describe('step changes', { tag: '@desktop' }, () => {
  /** Spies on document.startViewTransition: how many were started, and whether the last one has finished */
  const spy = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { vt: { started: number; finished: boolean; skipped: number; ready: string } };
      w.vt = { started: 0, finished: true, skipped: 0, ready: 'none' };
      const start = document.startViewTransition?.bind(document);
      if (!start) return;
      document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
        const vt = start(update);
        w.vt.started += 1;
        w.vt.finished = false;
        w.vt.ready = 'pending';
        vt.ready.then(
          () => (w.vt.ready = 'resolved'),
          () => {
            w.vt.ready = 'rejected';
            w.vt.skipped += 1;
          },
        );
        vt.finished.then(() => (w.vt.finished = true));
        return vt;
      }) as typeof document.startViewTransition;
    });

  /** The page's own clock, stopped: no timer runs (the 250 ms "morph never started" fallback among them) unless a test moves it */
  const stopClock = async (page: Page) => {
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 1000);
  };

  /** Clicks `selector` and reports, from inside the task that changes the heading (a MutationObserver), where focus was then */
  const focusAtSwap = (page: Page, selector: string) =>
    page.evaluate(
      (selector) =>
        new Promise<{ focused: boolean; running: boolean; sync: boolean }>((resolve) => {
          const h = document.getElementById('box-title')!;
          const before = h.textContent;
          const w = window as unknown as { vt?: { finished: boolean } };
          new MutationObserver((_, mo) => {
            mo.disconnect();
            resolve({ focused: document.activeElement === h, running: !(w.vt?.finished ?? true), sync: false });
          }).observe(h, { childList: true, characterData: true, subtree: true });
          document.querySelector<HTMLElement>(selector)!.click();
          if (h.textContent !== before) resolve({ focused: document.activeElement === h, running: false, sync: true });
        }),
      selector,
    );

  test('the step morph runs (a View Transition starts and finishes); focus is on the new heading in the same task as the swap; only the builder takes part @engines', async ({
    page,
  }) => {
    const t = words('en');
    await spy(page);
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await finishAll(page); // the hero's own entrance, on load, and the drops
    // everything observed inside the task that swaps the step (a MutationObserver on the heading), so a slow machine changes nothing
    const at = await page.evaluate(
      () =>
        new Promise<{ focused: boolean; running: boolean; root: string; named: string[]; outside: string[] }>((resolve) => {
          const before = new Set(document.getAnimations()); // what already moved: not the step change's doing
          const h = document.getElementById('box-title')!;
          new MutationObserver((_, mo) => {
            mo.disconnect();
            const named = [...document.querySelectorAll('*')].map((el) => getComputedStyle(el).viewTransitionName).filter((n) => n !== 'none');
            const outside = document
              .getAnimations()
              .filter((a) => !before.has(a))
              .filter((a) => {
                const effect = a.effect as KeyframeEffect;
                if (effect.pseudoElement?.startsWith('::view-transition')) return !/\((box-pic|box-step)\)/.test(effect.pseudoElement);
                return !(effect.target as Element | null)?.closest('#box');
              })
              .map((a) => String((a.effect as KeyframeEffect).pseudoElement ?? (a.effect as KeyframeEffect).target?.nodeName));
            resolve({
              focused: document.activeElement === h,
              running: !(window as unknown as { vt: { finished: boolean } }).vt.finished,
              root: getComputedStyle(document.documentElement).viewTransitionName,
              named: named.sort(),
              outside,
            });
          }).observe(h, { childList: true, characterData: true, subtree: true });
          document.querySelector<HTMLElement>('#box .box__go')!.click();
        }),
    );
    expect(at.focused).toBe(true);
    expect(at.running).toBe(true); // before the transition's `finished`
    // the names are on the builder and its box only, never the page
    expect(at.root).toBe('none');
    expect(at.named).toEqual(['box-pic', 'box-step']);
    expect(at.outside).toEqual([]);
    const vt = () => page.evaluate(() => (window as unknown as { vt: { finished: boolean; ready: string; started: number } }).vt);
    await expect.poll(async () => (await vt()).ready).toBe('resolved'); // the morph really ran, not skipped
    await expect.poll(async () => (await vt()).finished).toBe(true);
    expect((await vt()).started).toBe(1);
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', String(SMALLEST_BOX)));
    await expect(heading(page)).toBeFocused();
    // the names go with the transition
    expect(await page.evaluate(() => document.querySelectorAll('[data-vt], [data-vt-box]').length)).toBe(0);
  });

  test('a morph that hasn\'t started 250 ms after the tap is given up: the new step shows, with focus on its heading', async ({ page }) => {
    const t = words('en');
    // a browser that never gets round to the transition: the swap runs only when it is skipped
    await page.addInitScript(() => {
      document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
        let done = () => {};
        let skip: (reason: unknown) => void = () => {};
        const finished = new Promise<void>((resolve) => (done = resolve));
        const ready = new Promise<void>((_, reject) => (skip = reject));
        let ran = false;
        return {
          ready,
          finished,
          updateCallbackDone: finished,
          types: new Set<string>(),
          skipTransition() {
            if (ran) return;
            ran = true;
            void update();
            skip(new DOMException('Skipped', 'AbortError'));
            done();
          },
        } as unknown as ViewTransition;
      }) as typeof document.startViewTransition;
    });
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await page.evaluate(() => document.querySelector<HTMLElement>('#box .box__go')!.click());
    await page.clock.runFor(240);
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await page.clock.runFor(20);
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', String(SMALLEST_BOX)));
    await expect(heading(page)).toBeFocused();
    await expect(section(page).locator('.box__done')).toBeVisible();
  });

  test('a given-up morph whose callback the browser never calls still shows the new step, rendered once', async ({ page }) => {
    const t = words('en');
    // as WebKit can do: skipping settles the transition without ever calling its update; a late call is kept for later
    await page.addInitScript(() => {
      const w = window as unknown as { late: (() => void)[] };
      w.late = [];
      document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
        let done = () => {};
        let skip: (reason: unknown) => void = () => {};
        const finished = new Promise<void>((resolve) => (done = resolve));
        const ready = new Promise<void>((_, reject) => (skip = reject));
        w.late.push(() => void update());
        return {
          ready,
          finished,
          updateCallbackDone: finished,
          types: new Set<string>(),
          skipTransition() {
            skip(new DOMException('Skipped', 'AbortError'));
            done();
          },
        } as unknown as ViewTransition;
      }) as typeof document.startViewTransition;
    });
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await page.evaluate(() => document.querySelector<HTMLElement>('#box .box__go')!.click());
    await page.clock.runFor(240);
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await page.clock.runFor(20);
    const done = t.box.steps.headings[1].replace('{size}', String(SMALLEST_BOX));
    await expect(heading(page)).toHaveText(done);
    await expect(heading(page)).toBeFocused();
    await expect(section(page).locator('.box__done')).toBeVisible();
    // the browser's call after all changes nothing
    await page.evaluate(() => (window as unknown as { late: (() => void)[] }).late.forEach((call) => call()));
    await expect(heading(page)).toHaveText(done);
    await expect(heading(page)).toBeFocused();
    expect(await page.evaluate(() => document.querySelectorAll('[data-vt], [data-vt-box]').length)).toBe(0);
  });

  test('a morph the browser skips at once, never calling its update, still shows the new step at once', async ({ page }) => {
    const t = words('en');
    await page.addInitScript(() => {
      document.startViewTransition = (() => {
        const ready = Promise.reject(new DOMException('Skipped', 'InvalidStateError'));
        ready.catch(() => {});
        return { ready, finished: Promise.resolve(), updateCallbackDone: Promise.resolve(), types: new Set<string>(), skipTransition() {} } as unknown as ViewTransition;
      }) as typeof document.startViewTransition;
    });
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await page.evaluate(() => document.querySelector<HTMLElement>('#box .box__go')!.click());
    // well before the 250 ms watchdog
    await page.clock.runFor(10);
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', String(SMALLEST_BOX)));
    await expect(heading(page)).toBeFocused();
    await expect(section(page).locator('.box__done')).toBeVisible();
  });

  test('without View Transitions: step changes swap at once and focus still lands on the heading @engines', async ({ page }) => {
    const t = words('en');
    await page.addInitScript(() => {
      delete (Document.prototype as Partial<Document>).startViewTransition;
    });
    await openBox(page, 'en');
    expect(await page.evaluate(() => 'startViewTransition' in document)).toBe(false);
    await fillWith(page, 'en', 'lemon');
    const at = await focusAtSwap(page, '#box .box__go');
    expect(at).toEqual({ focused: true, running: false, sync: true });
    await expect(heading(page)).toHaveText(t.box.steps.headings[1].replace('{size}', String(SMALLEST_BOX)));
    await expect(section(page).locator('.box__done')).toBeVisible();
  });

  test('two step changes in quick succession end on the second, with focus on its heading and the step bar matching', async ({ page }) => {
    const t = words('en');
    await spy(page);
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    // "See your box", then the step bar's "Fill it" in the very task that shows "Your box": the first transition is still running, so
    // the second skips it
    const firstRunning = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          new MutationObserver((_, mo) => {
            mo.disconnect();
            const running = !(window as unknown as { vt: { finished: boolean } }).vt.finished;
            document.querySelectorAll<HTMLElement>('#box .box__steps button')[0].click();
            resolve(running);
          }).observe(document.getElementById('box-title')!, { childList: true, characterData: true, subtree: true });
          document.querySelector<HTMLElement>('#box .box__go')!.click();
        }),
    );
    expect(firstRunning).toBe(true);
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await expect(heading(page)).toBeFocused();
    await expect(section(page).locator('.box__steps [aria-current="step"]')).toContainText(t.box.steps.labels[0]);
    await expect(section(page).locator('.box__fill')).toBeVisible();
    await expect(section(page).locator('.box__done')).toHaveCount(0);
    await expect.poll(() => page.evaluate(() => (window as unknown as { vt: { finished: boolean } }).vt.finished)).toBe(true);
    expect(await page.evaluate(() => (window as unknown as { vt: { started: number } }).vt.started)).toBe(2);
    // "Your box"'s settle went with it
    expect((await animations(page, '#box, #box *')).filter((a) => a.name === 'box-present')).toEqual([]);
  });

  test('two step changes in one task ("See your box" and the step bar\'s "Fill it") end on the second, focus on its heading', async ({ page }) => {
    const t = words('en');
    await spy(page);
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#box .box__go')!.click();
      document.querySelectorAll<HTMLElement>('#box .box__steps button')[0].click();
    });
    await expect(heading(page)).toHaveText(t.box.steps.headings[0]);
    await expect(heading(page)).toBeFocused();
    await expect(section(page).locator('.box__steps [aria-current="step"]')).toContainText(t.box.steps.labels[0]);
    await expect.poll(() => page.evaluate(() => (window as unknown as { vt: { finished: boolean } }).vt.finished)).toBe(true);
    await expect(section(page).locator('.box__fill')).toBeVisible();
    await expect(section(page).locator('.box__done')).toHaveCount(0);
  });

  test('a tap that lands on the morph\'s overlay leaves focus on the heading, not <body>', async ({ page }) => {
    await spy(page);
    await stopClock(page);
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    // focus dropped on <body> during the morph, right after the swap, as a tap on the overlay does
    const running = await page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          new MutationObserver((_, mo) => {
            mo.disconnect();
            (document.activeElement as HTMLElement | null)?.blur();
            resolve(!(window as unknown as { vt: { finished: boolean } }).vt.finished);
          }).observe(document.getElementById('box-title')!, { childList: true, characterData: true, subtree: true });
          document.querySelector<HTMLElement>('#box .box__go')!.click();
        }),
    );
    expect(running).toBe(true);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as unknown as { vt: { finished: boolean } }).vt.finished)).toBe(true);
    await expect(heading(page)).toBeFocused();
  });

  test('"Your box": the summary and the send buttons are there and clickable on the first frame; the box settles after the morph', async ({
    page,
  }) => {
    const t = words('en');
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    await seeYourBox(page, 'en').click();
    await expect(section(page).locator('.box__done')).toBeVisible();
    const first = await animations(page, '#box .box__send, #box .box__send *');
    expect(first).toEqual([]);
    expect(await section(page).locator('.box__send').evaluate((el) => getComputedStyle(el).opacity)).toBe('1');
    const settle = await animations(page, '#box .box__done .box__pic, #box .box__done .box__bigprice');
    // the price rises from the swap, 0.3 s; the box settles once the morph is over
    expect(settle.map((a) => [a.name, a.duration, a.delay]).sort()).toEqual([
      ['box-present', 600, 400],
      ['rise', 300, 0],
    ]);
    await expect(section(page).getByRole('button', { name: t.box.finish.copy, exact: true })).toBeEnabled();
    // a step change during the settle cancels it
    await stepButton(page, 1).click();
    await expect(section(page).locator('.box__done')).toHaveCount(0);
    expect((await animations(page, '#box, #box *')).filter((a) => a.name === 'box-present' || a.name === 'rise')).toEqual([]);
  });
});

test.describe('the section’s reveal', { tag: '@desktop' }, () => {
  // the opening reveal is box-page.spec.ts's; a saved box reopened rises the same way
  test('a box reopened on the fill step rises the same way when the section scrolls in, with no step morph and no drop', async ({ page }) => {
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', 'raspberry', 'lemon');
    await page.clock.install(); // today's time: the saved box isn't from the future
    await page.goto('/en');
    await expect(section(page).locator('.box__fill')).toBeVisible();
    await page.clock.pauseAt(Date.now() + 5000); // the 1.5 s "show it anyway" timer can't fire
    await page.evaluate(() => scrollBy({ top: document.getElementById('box')!.getBoundingClientRect().top - innerHeight - 80, behavior: 'instant' }));
    const blocks = section(page).locator('#box-title, .box__sizing, .box__stage, .box__panel');
    await expect(section(page).locator('[data-rise].wait:not(.in)')).toHaveCount(4);
    expect(await blocks.evaluateAll((els) => els.map((el) => getComputedStyle(el).getPropertyValue('--i') || '0'))).toEqual(['0', '0', '0', '1']);
    await section(page).scrollIntoViewIfNeeded();
    await expect(section(page).locator('[data-rise].wait.in')).toHaveCount(4);
    await expect(section(page).locator('[data-drop], [data-vt], [data-vt-box]')).toHaveCount(0);
  });
});

test.describe('phone strip', { tag: '@phone' }, () => {
  test.use({ viewport: { width: 360, height: 740 } });

  /** Scrolls so `seen` of the big box (a share of its height) is left on screen, its top above the screen's */
  const leave = (page: Page, seen: number) =>
    page.evaluate((seen) => {
      const r = document.querySelector('#box .box__stage .boxpic')!.getBoundingClientRect();
      scrollBy({ top: r.bottom - seen * r.height, behavior: 'instant' });
    }, seen);
  /** The big box's top, from where it lands under the scroll padding (0: arrived) */
  const stageTop = (page: Page) =>
    page.evaluate(() =>
      Math.round(
        document.querySelector('#box .box__stage')!.getBoundingClientRect().top - parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
      ) || 0, // never -0
    );
  const shown = (page: Page) => page.evaluate(() => document.querySelector('#box .box__strip')!.hasAttribute('data-shown'));

  test('it slides in once less than a third of the box is on screen and out once more than half is back, without flicker between; a tap scrolls back up', async ({
    page,
  }) => {
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', 'raspberry', 'lemon');
    // the whole box on screen first (the taps may have scrolled the page)
    await page.evaluate(() => document.querySelector('#box .box__stage')!.scrollIntoView({ block: 'start', behavior: 'instant' }));
    await expect.poll(() => shown(page)).toBe(false);
    for (const [seen, expected] of [
      [0.36, false],
      [0.34, false],
      [0.31, true],
      [0.36, true],
      [0.48, true],
      [0.52, false],
      [0.48, false],
    ] as const) {
      await leave(page, seen);
      await expect.poll(() => shown(page), `${seen} of the box on screen`).toBe(expected);
    }
    await leave(page, 0.2);
    await expect.poll(() => shown(page)).toBe(true);
    // sliding: a transform transition (0.25 s in; a slide reversed half-way runs the shorter way back)
    const slide = await animations(page, '#box .box__strip');
    expect(slide.map((a) => a.name)).toEqual(['transition:transform']);
    expect(slide[0].duration).toBeLessThanOrEqual(250);
    expect(await page.locator('#box .box__strip').evaluate((el) => getComputedStyle(el).transitionDuration)).toBe('0.25s');
    // a tap glides back up to the big box, which lands just under where the strip pins (the scroll padding)
    // (read in the page at every scroll: the glide may be over before the test can look)
    await page.evaluate(() => {
      const seen: number[] = [];
      (window as unknown as { stops: number[] }).stops = seen;
      addEventListener('scroll', () => seen.push(scrollY));
    });
    await page.locator('#box .box__strip').click();
    await expect.poll(() => stageTop(page)).toBe(0);
    const stops = await page.evaluate(() => [...new Set((window as unknown as { stops: number[] }).stops.map(Math.round))]);
    expect(stops.length, 'not there in one jump').toBeGreaterThan(1);
  });
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  const countVT = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { vtCalls: number };
      w.vtCalls = 0;
      const start = document.startViewTransition?.bind(document);
      if (start)
        document.startViewTransition = ((update: ViewTransitionUpdateCallback) => {
          w.vtCalls += 1;
          return start(update);
        }) as typeof document.startViewTransition;
    });

  test('the reduced-motion swap: no View Transition, an instant step change, focus on the heading, the section shown at once @engines @desktop', async ({
    page,
  }) => {
    await countVT(page);
    await openBox(page, 'en');
    await expect(section(page).locator('.wait')).toHaveCount(0);
    await fillWith(page, 'en', 'lemon');
    const swapped = await page.evaluate(() => {
      document.querySelector<HTMLElement>('#box .box__go')!.click();
      return [!!document.querySelector('#box .box__done'), document.activeElement?.id];
    });
    expect(swapped).toEqual([true, 'box-title']);
    expect((await animations(page, '#box, #box *')).filter((a) => !a.cls.includes('box__flash'))).toEqual([]);
    expect(await page.evaluate(() => (window as unknown as { vtCalls: number }).vtCalls)).toBe(0);
  });

  test('nothing moves but the price flash, which fades in opacity only over 1.8 s', { tag: '@desktop' }, async ({
    page,
  }) => {
    await countVT(page);
    await openBox(page, 'en');
    await expect(section(page).locator('.wait')).toHaveCount(0);
    const moving = async () => (await animations(page, '#box, #box *')).filter((a) => !a.cls.includes('box__flash'));
    await setSize(page, MIDDLE_BOX);
    expect(await moving()).toEqual([]);
    await expect(section(page).locator('.boxpic--leaving')).toHaveCount(0);
    await add(page, 'en', 'raspberry');
    expect(await moving()).toEqual([]);
    const flash = await animations(page, '#box .box__flash');
    expect(flash).toHaveLength(1);
    expect(flash[0].props).toEqual(['opacity']);
    expect(flash[0].duration).toBe(1800);
    await minus(page, 'en', 'raspberry').click();
    await fillWith(page, 'en', 'lemon');
    expect(await moving()).toEqual([]);
    await expect(section(page).locator('.boxpic__ghost, .boxpic--leaving')).toHaveCount(0);
    await section(page).locator('.box__clear').click();
    await section(page).locator('.box__clear').click(); // Undo, in the bin's place
    expect(await moving()).toEqual([]);
    await expect(section(page).locator('.boxpic__ghost, .boxpic--leaving, [data-drop]')).toHaveCount(0);
    await seeYourBox(page, 'en').click();
    await expect(section(page).locator('.box__done')).toBeVisible();
    expect(await moving()).toEqual([]);
    await stepButton(page, 1).click();
    await expect(slider(page)).toHaveValue(String(MIDDLE_BOX));
    expect(await page.evaluate(() => (window as unknown as { vtCalls: number }).vtCalls)).toBe(0);
    await expect(heading(page)).toBeFocused();
  });

  test('a step change scrolls at once: the scroll is final on the next frame', { tag: '@desktop' }, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 560 });
    await openBox(page, 'en');
    await fillWith(page, 'en', 'lemon');
    // the heading scrolled up off the screen, "See your box" pressed
    const y = await page.evaluate(
      () =>
        new Promise<[number, number, number]>((resolve) => {
          scrollBy({ top: document.getElementById('box-title')!.getBoundingClientRect().bottom + 20, behavior: 'instant' });
          const from = scrollY;
          document.querySelector<HTMLElement>('#box .box__go')!.click();
          requestAnimationFrame(() => {
            const next = scrollY;
            // and still there a few frames on (a smooth scroll would still be moving)
            let frames = 0;
            const look = () => (++frames < 6 ? requestAnimationFrame(look) : resolve([from, next, scrollY]));
            requestAnimationFrame(look);
          });
        }),
    );
    expect(y[1]).toBeLessThan(y[0]);
    expect(y[2]).toBe(y[1]);
    expect(await heading(page).evaluate((h) => h.getBoundingClientRect().top)).toBeGreaterThanOrEqual(0);
  });

  test('the strip appears without sliding and its scroll back up is instant', { tag: '@phone' }, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openBox(page, 'en');
    await setSize(page, MIDDLE_BOX);
    await add(page, 'en', 'raspberry');
    await page.evaluate(() => scrollBy(0, (({ bottom, height }) => bottom - height / 4)(document.querySelector('#box .box__stage .boxpic')!.getBoundingClientRect())));
    await expect(section(page).locator('.box__strip')).toHaveAttribute('data-shown', '');
    expect((await animations(page, '#box .box__strip, #box .box__strip *')).filter((a) => !a.cls.includes('box__flash'))).toEqual([]);
    const top = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          document.querySelector<HTMLElement>('#box .box__strip')!.click();
          requestAnimationFrame(() =>
            resolve(
              document.querySelector('#box .box__stage')!.getBoundingClientRect().top -
                parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop),
            ),
          );
        }),
    );
    expect(Math.abs(top)).toBeLessThan(2); // under the scroll padding, on the next frame
  });
});
