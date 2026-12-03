import { expect, test, type Page } from '@playwright/test';
import { craft, craftAt, craftHasOpened, craftIsClosed, craftIsOpen, craftIsServed, craftP, craftRest, craftUntil, toCraft } from './craft-helpers';
import { hydrated, pages } from './page-helpers';

/* -- The craft section: the pop that opens with the scroll (components/effects/craft/, "3. Craft" in app/globals.css) -- */

for (const { path, t } of pages) {
  test(`${path} names the three parts of the cut-open pop, in reading order`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('.craft__open')).toHaveAttribute('alt', t.craft.alt);
    const parts = page.locator('.craft__parts > li');
    await expect(parts).toHaveCount(3);
    for (const [i, part] of t.craft.parts.entries()) {
      await expect(parts.nth(i).locator('.craft__name')).toHaveText(part.name);
      await expect(parts.nth(i).locator('.craft__says')).toHaveText(part.note);
    }
    // the heading, then the list that explains it, then the aside, whatever stands where on screen
    const order = await page.locator('.craft').evaluate((section) => {
      const follows = (a: string, b: string) => !!(section.querySelector(a)!.compareDocumentPosition(section.querySelector(b)!) & 4);
      return follows('h2', '.craft__parts') && follows('.craft__parts', '.craft__note');
    });
    expect(order).toBe(true);
  });
}

test('the craft pop follows the scroll: closed as it comes on screen, the lid moving first', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  const lid = page.locator(craft.lid);
  const closed = async () => {
    await craftIsClosed(page);
    await expect(lid).toHaveCSS('opacity', '1'); // the whole pop: the lid in place over the cut face
    await expect(lid).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
    for (const words of await page.locator(craft.words).all()) await expect(words).toHaveCSS('opacity', '0');
  };
  await craftAt(page, 1); // its top edge at the fold
  await closed();
  await craftAt(page, 0.8); // coming up the screen, only the top of the ball on it yet: nothing moves
  await closed();

  // a little way in: the lid has begun to swing and is still solid, no callout has its words yet, and it did not start with
  // only a sliver of the ball on screen
  await craftUntil(page, 0.08);
  expect(await craftRest(page)).toBeLessThan(0.3);
  await expect(lid).toHaveCSS('opacity', '1');
  await expect(lid).not.toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 0)');
  await expect(page.locator(craft.words).first()).toHaveCSS('opacity', '0');
  const onScreen = await page.locator(craft.figure).evaluate((el) => {
    const vars = getComputedStyle(el);
    const picture = el.querySelector('.craft__open')!.getBoundingClientRect();
    const width = picture.width / parseFloat(vars.getPropertyValue('--edge'));
    const ball = width * parseFloat(vars.getPropertyValue('--ball'));
    const top = picture.top + width * parseFloat(vars.getPropertyValue('--ball-y')) - ball / 2;
    return (innerHeight - top) / ball;
  });
  expect(onScreen).toBeGreaterThan(0.5);
});

/** Scrolls the closed pop into the section, where it opens and, at the first rest, its pin lets go */
async function playOnce(page: Page) {
  await craftAt(page, 1);
  await craftIsClosed(page);
  await toCraft(page);
  await craftHasOpened(page);
  await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/, { timeout: 15_000 });
}

test('the craft pop is open once the visitor is in the section, and its pin lets go at the first rest, moving nothing', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  // where the figure stands each frame, and just after the pin lets go
  await page.locator('.craft').evaluate((section) => {
    const fig = section.querySelector<HTMLElement>('.craft__fig')!;
    const seen = { frame: NaN, released: NaN };
    (window as unknown as { craftSeen: typeof seen }).craftSeen = seen;
    const tick = () => {
      if (!Number.isNaN(seen.released)) return;
      seen.frame = fig.getBoundingClientRect().top;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    new MutationObserver(() => {
      if (Number.isNaN(seen.released) && !section.classList.contains('craft--pin')) seen.released = fig.getBoundingClientRect().top;
    }).observe(section, { attributes: true, attributeFilter: ['class'] });
  });
  await playOnce(page);
  await craftIsOpen(page);
  const release = await page.evaluate(() => (window as unknown as { craftSeen: { frame: number; released: number } }).craftSeen);
  expect(Math.abs(release.released - release.frame)).toBeLessThan(1.5);
  // from then on the figure scrolls with the page, both ways
  const stood = (await page.locator(craft.figure).boundingBox())!.y;
  await page.evaluate(() => scrollBy(0, -120));
  await expect.poll(async () => Math.round((await page.locator(craft.figure).boundingBox())!.y - stood)).toBe(120);
  await page.evaluate(() => scrollBy(0, 240));
  await expect.poll(async () => Math.round((await page.locator(craft.figure).boundingBox())!.y - stood)).toBe(-120);
});

test('the craft pop, once opened, stays open for the rest of the visit', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await playOnce(page);
  await craftAt(page, 1); // back up: it stays open
  await craftIsServed(page);
  await page.reload(); // later in the same visit: as served from the start, open and unpinned
  await hydrated(page);
  await craftIsServed(page);
  await craftAt(page, 1);
  await craftIsServed(page);
});

test('a pop only ever seen open (a page opened at #craft) still slices for the visitor later', async ({ page }) => {
  await page.goto('/en#craft');
  await hydrated(page);
  await expect.poll(() => craftP(page), { timeout: 15_000 }).toBe('1.0000');
  await page.evaluate(() => scrollTo(0, 0));
  await craftAt(page, 1); // scrolled back up to the fold: closed, the slicing still to see
  await craftIsClosed(page);
});

test.describe('on a 1440 by 900 screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the craft figure is complete in the middle of the screen, its top label clear of the edge', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await toCraft(page); // where a link lands: the end of the pinned stretch
    await craftHasOpened(page);
    const box = (await page.locator(craft.figure).boundingBox())!;
    expect(Math.abs(box.y + box.height / 2 - 450)).toBeLessThan(40); // centred
    await craftIsOpen(page);
    await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 1 }); // all of it on screen, labels and stick
    const label = page.locator('.craft__parts li').nth(2);
    await expect.poll(async () => (await label.boundingBox())!.y).toBeGreaterThan(0.12 * 900 - 8); // an eighth of the screen down
  });
});

test('the craft pop follows a jump of the page softly: no overshoot, and settled within a third of a second', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'the spring\'s arithmetic, the same script in every engine: Chromium (desktop, phone) is enough');
  await page.goto('/en');
  await hydrated(page);
  await craftUntil(page, 0.08);
  const before = await craftRest(page);
  const trace = await page.locator(craft.figure).evaluate(
    (el) =>
      new Promise<[number, number][]>((resolve) => {
        // Time is counted as the script counts it, no frame longer than 50ms, so a busy machine that drops frames (a CI runner
        // can) slows this clock as it slows the pop, and the test still asks for a third of a second of the pop's own time
        const seen: [number, number][] = [];
        let clock = 0;
        let last = performance.now();
        scrollBy(0, 200); // as two of a wheel's notches, a key or a flick would move it (the opening takes over a screen of scrolling)
        const tick = (now: number) => {
          clock += Math.min(Math.max(now - last, 0), 50);
          last = now;
          seen.push([clock, Number(el.style.getPropertyValue('--p'))]);
          if (clock < 700) requestAnimationFrame(tick);
          else resolve(seen);
        };
        requestAnimationFrame(tick);
      }),
  );
  const after = trace[trace.length - 1][1];
  const way = after - before;
  expect(way).toBeGreaterThan(0.1);
  expect((trace[0][1] - before) / way).toBeLessThan(0.5); // it gathers speed: not there in one frame
  for (let i = 1; i < trace.length; i++) {
    expect(trace[i][1]).toBeGreaterThanOrEqual(trace[i - 1][1] - 1e-4); // never back,
    expect(trace[i][1]).toBeLessThanOrEqual(after + 1e-4); // never past
  }
  const settled = trace.find(([time]) => time >= 350)!;
  expect((after - settled[1]) / way).toBeLessThan(0.03);
});

test.describe('on a tall screen', () => {
  test.use({ viewport: { width: 1080, height: 1800 } });

  test('the craft pictures are fetched from a screen and more away, with no help from lazy loading', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    const fetched = (selector: string) => () =>
      page.evaluate((selector) => {
        const img = document.querySelector<HTMLImageElement>(selector);
        return !!img && img.complete && img.naturalWidth > 0;
      }, selector);
    await craftAt(page, 2.3); // 1.3 screens under the fold: 2340px, further than any browser fetches a lazy picture from
    // asked for once the page has loaded (a slow machine may take a while to get there, and to decode them): on their state,
    // with room for that
    await expect.poll(fetched(craft.lid), { timeout: 15_000 }).toBe(true);
    await expect.poll(fetched('.craft__open'), { timeout: 15_000 }).toBe(true);
    await craftAt(page, 1);
    await craftIsClosed(page); // and the scrub is on when the visitor gets there
    await toCraft(page);
    await craftHasOpened(page);
    await craftIsOpen(page);
  });
});

test('a glide past the craft section leaves it open', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  // the nav's "Order a box" glides over the section to "How to order", below the craft (on the phone the link is in the page,
  // only not shown: clicked by script, it glides the same)
  await page.locator('.nav__actions a[href="#how"]').evaluate((a: HTMLAnchorElement) => a.click());
  await expect(page.locator('#how-title')).toBeInViewport();
  await expect(page.locator(craft.figure)).not.toBeInViewport();
  await craftIsOpen(page); // open where it now is, above the screen, whether or not its pictures were in as it went by
  await toCraft(page); // and when it is scrolled back to (the glide may have played the slicing, which then stays open as served)
  await craftHasOpened(page);
  await craftIsOpen(page);
});

test('a glide past the craft section lands where it should, however slowly the page draws', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await craftIsClosed(page);
  await page.evaluate(() => scrollTo(0, 0));
  await craftRest(page);
  // Once the pop has opened, part of the way along the glide, each frame takes longer than the rest after which the pin lets go.
  // Letting go scrolls the page, which must not stop the glide.
  const off = await page.locator(craft.figure).evaluate(async (fig) => {
    const link = document.body.appendChild(document.createElement('a'));
    link.href = '#order';
    link.click();
    let below = false;
    let slow = 0;
    await new Promise<void>((resolve) => {
      let still = 0;
      let last = -1;
      const tick = () => {
        const p = (fig as HTMLElement).style.getPropertyValue('--p');
        below ||= p !== '' && Number(p) < 1;
        if (below && slow < 5 && (slow || p === '1.0000')) {
          slow++;
          for (const began = performance.now(); performance.now() - began < 260; );
        }
        still = scrollY === last && scrollY > 0 ? still + 1 : 0;
        last = scrollY;
        // the glide over, and the pin gone (or never there)
        if (still > 30) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    const order = document.getElementById('order')!;
    return Math.round(order.getBoundingClientRect().top - parseFloat(getComputedStyle(order).scrollMarginTop));
  });
  expect(Math.abs(off)).toBeLessThan(2);
});

test('the craft figure stands still in the middle of the screen while the pop opens, and lets go after it', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'the pin\'s geometry walk: Chromium (desktop, phone); the engines\' sticky pin is covered by the scroll and landing tests');
  await page.goto('/en');
  await hydrated(page);
  await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
  await craftAt(page, 1);
  await craftIsClosed(page);
  // on the way down from the fold to past where a link lands: --p and the figure's place, at each stop
  const trace = await page.locator('.craft').evaluate(async (section) => {
    const fig = section.querySelector<HTMLElement>('.craft__fig')!;
    // the spring has settled: --p the same for five frames running
    const frames = () =>
      new Promise<void>((resolve) => {
        let last = '';
        let same = 0;
        const tick = () => {
          const p = fig.style.getPropertyValue('--p');
          same = p === last ? same + 1 : 0;
          last = p;
          if (same >= 5) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    const land = section.getBoundingClientRect().top + scrollY - parseFloat(getComputedStyle(section).scrollMarginTop);
    const seen: [number, number, number][] = [];
    for (let y = scrollY; y <= land + 0.6 * innerHeight; y += innerHeight / 10) {
      scrollTo(0, y);
      await frames();
      seen.push([scrollY - land, Number(fig.style.getPropertyValue('--p')), fig.getBoundingClientRect().top]);
    }
    return seen;
  });
  const opening = trace.filter(([, p]) => p > 0.05 && p < 0.95);
  expect(opening.length).toBeGreaterThanOrEqual(6); // a long stretch: over half a screen's scrolling at every tenth of a screen
  for (let i = 1; i < trace.length; i++) expect(trace[i][1]).toBeGreaterThanOrEqual(trace[i - 1][1] - 1e-4); // only ever on
  // pinned: from the middle of the opening to where a link lands the figure does not move
  const pinned = trace.filter(([y, p]) => p >= 0.5 && y <= 0);
  expect(pinned.length).toBeGreaterThanOrEqual(3);
  for (const [, , top] of pinned) expect(Math.abs(top - pinned[0][2])).toBeLessThan(1.5);
  // and complete before the landing, then it scrolls away with the page
  expect(trace.find(([y]) => y >= -1)![1]).toBe(1);
  expect(trace[trace.length - 1][2]).toBeLessThan(pinned[0][2] - 100);
});
