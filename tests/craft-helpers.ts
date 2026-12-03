import { expect, type Page } from '@playwright/test';

/*
 * The craft pop in the browser tests. A busy machine can draw as little as one frame a second, and the pop moves once a frame. So
 * what depends on the pop's motion is waited for in frames, not in seconds.
 */

export const craft = {
  figure: '.craft__fig',
  lid: '.craft__lid',
  words: '.craft__parts p',
};

/** --p as the script last wrote it, two frames from now ('' while nothing is written) */
export function craftP(page: Page) {
  return page.locator(craft.figure).evaluate(
    (el) => new Promise<string>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(el.style.getPropertyValue('--p'))))),
  );
}

/** --p once it is the same for five frames running */
export function craftSettled(page: Page) {
  return page.locator(craft.figure).evaluate(
    (el) =>
      new Promise<string>((resolve) => {
        let last = '-';
        let same = 0;
        const tick = () => {
          const p = el.style.getPropertyValue('--p');
          same = p === last ? same + 1 : 0;
          last = p;
          if (same >= 5) resolve(p);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}
export const craftRest = async (page: Page) => Number(await craftSettled(page));

/** The pictures are in, and the pop is closed */
export async function craftIsClosed(page: Page) {
  await expect.poll(() => craftP(page), { timeout: 15_000 }).toBe('0.0000');
}

/** The pop has come to rest open: written so, or already as served (its pin let go at the first rest) */
export async function craftHasOpened(page: Page) {
  expect(await craftSettled(page)).toMatch(/^(1\.0000)?$/);
}

/** Scrolls so the craft figure's top edge is `below` screens down from the top of the screen: 1 is just under the fold */
export async function craftAt(page: Page, below: number) {
  await page.locator(craft.figure).evaluate((el, below) => {
    // its place as it rests: read at the top of the page, where nothing is pinned (in one task, so never drawn there)
    scrollTo(0, 0);
    let top = 0;
    for (let box: HTMLElement | null = el as HTMLElement; box; box = box.offsetParent as HTMLElement | null) top += box.offsetTop;
    scrollTo(0, top - below * innerHeight);
  }, below);
}

/** Scrolls the figure up from the fold, a 25th of the screen at a time, two frames each, until --p has reached `target` */
export async function craftUntil(page: Page, target: number) {
  await craftAt(page, 1);
  return page.locator(craft.figure).evaluate(async (el, target) => {
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    const p = () => Number((el as HTMLElement).style.getPropertyValue('--p'));
    await frames();
    for (let steps = 0; p() < target && steps < 80; steps++) {
      scrollBy(0, innerHeight / 25);
      await frames();
    }
    return p();
  }, target);
}

/** The craft section where a link to it lands: the visitor is fully scrolled into it */
export async function toCraft(page: Page) {
  await page.locator('#craft').evaluate((el) => el.scrollIntoView());
}

/** Into the middle of the opening, the figure pinned, in one move: the pop has never been open yet (which would keep it open) */
export async function toCraftMiddle(page: Page, short = 0.25) {
  await page.locator('#craft').evaluate((el, short) => {
    el.scrollIntoView();
    scrollBy(0, -short * innerHeight);
  }, short);
  const p = await craftRest(page);
  expect(p).toBeGreaterThan(0.2);
  expect(p).toBeLessThan(0.95);
  return p;
}

/** The open pop with its three callouts, all there to read, and nothing of the whole pop over it */
export async function craftIsOpen(page: Page) {
  // in one read, so that the pin letting go at rest, which takes the lid away, never falls between two
  await expect
    .poll(
      () =>
        page.evaluate(({ lid, words }) => {
          const faded = (el: Element | null) => !!el && getComputedStyle(el).opacity !== '1';
          const unseen = (el: HTMLElement) => faded(el) || getComputedStyle(el).visibility !== 'visible' || !el.offsetHeight;
          const cover = document.querySelector(lid);
          return [
            ...['.craft__pop', '.craft__parts', '.craft__open'].filter((box) => faded(document.querySelector(box))),
            ...[...document.querySelectorAll<HTMLElement>(words)].filter(unseen).map((el) => el.textContent),
            ...(cover && getComputedStyle(cover).opacity !== '0' ? ['the lid'] : []),
          ];
        }, craft),
      { message: 'parts of the open pop that are not there to see' },
    )
    .toEqual([]);
  await expect(page.locator(craft.words)).toHaveCount(6);
}

/** Exactly as served: open, and the script has left nothing of its own on the figure */
export async function craftIsServed(page: Page) {
  await expect(page.locator(craft.lid)).toHaveCount(0);
  await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  await expect(page.locator(craft.figure)).not.toHaveClass(/loading/);
  expect(await craftP(page)).toBe('');
  await craftIsOpen(page);
}
