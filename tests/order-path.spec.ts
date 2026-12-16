import { expect, test, type Page } from '@playwright/test';
import { getDictionary } from '../dictionaries';
import { boxOf, heading, savedBeforeLoad, section } from './box-helpers';
import { craftAt, craftIsClosed } from './craft-helpers';
import { hydrated } from './page-helpers';

/*
 * The way to the box: the links to #box, and where they land. Landing is an engine's business (scroll, focus), so those tests are
 * tagged @engines (playwright.config.ts).
 */

const locales = ['en', 'bg'] as const;
const nav = (page: Page) => page.locator('.nav__actions a[href$="#box"]');

/** Where the section is on screen, from where a link lands it */
const boxOff = (page: Page) =>
  section(page).evaluate((box) => box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop));

/** Holds the page's scripts (and only them) back, until the returned call */
async function holdScripts(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/_next\/static\/.*\.js/, async (route) => {
    await released;
    await route.continue();
  });
  return release;
}
/** The scripts are not in yet (the builder replaces the served sentence as it starts) */
async function notStarted(page: Page) {
  expect(await page.evaluate(() => [document.querySelectorAll('.pops.live').length, document.querySelectorAll('.box__steps').length])).toEqual([0, 0]);
}

/** How far the section is from where a link lands it, and where its heading's top edge is, once the page has been still a second */
async function landed(page: Page) {
  return page.evaluate(
    () =>
      new Promise<{ off: number; heading: number; screen: number }>((resolve) => {
        let last = scrollY;
        let since = performance.now();
        const began = since;
        const tick = () => {
          const now = performance.now();
          if (scrollY !== last) since = now;
          last = scrollY;
          if (now - since < 1000 && now - began < 15_000) return void requestAnimationFrame(tick);
          const box = document.getElementById('box')!;
          resolve({
            off: Math.abs(box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop)),
            heading: document.getElementById('box-title')!.getBoundingClientRect().top,
            screen: innerHeight,
          });
        };
        requestAnimationFrame(tick);
      }),
  );
}

/** The load event has passed, and two frames since: the page has had its say about focus */
const loadedAndPainted = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const painted = () => requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        if (document.readyState === 'complete') painted();
        else addEventListener('load', painted, { once: true });
      }),
  );

/** Landed within 2px, the heading in the top quarter of the screen (on a phone the step bar stands over it), and focused */
async function onTheBox(page: Page) {
  const at = await landed(page);
  expect(at.off).toBeLessThanOrEqual(2);
  expect(at.heading).toBeGreaterThanOrEqual(0);
  expect(at.heading).toBeLessThan(at.screen / 4);
  await expect(heading(page)).toBeFocused();
}

for (const locale of locales) {
  const t = getDictionary(locale);

  test.describe(`/${locale}: links to the box`, () => {
    test('the nav, the flavour guide, How to order and the footer each have one; the hero keeps its one button', async ({ page }) => {
      await page.goto(`/${locale}`);
      await expect(page.locator('a[href="#box"]')).toHaveCount(4);
      await expect(nav(page)).toHaveText(t.nav.cta);
      await expect(page.locator('.card__more a[href="#box"]')).toHaveText(t.flavours.toBox);
      await expect(page.locator('#how h3 a')).toHaveCount(1);
      await expect(page.locator('#how li:first-child h3 a[href="#box"]')).toHaveText(t.how.steps[0].title);
      await expect(page.locator('.footer a[href="#box"]')).toHaveText(t.nav.cta);
      await expect(page.locator('.footer a[href="#how"]')).toHaveText(t.nav.how);
      await expect(page.locator('.hero a')).toHaveCount(1);
      await expect(page.locator('.hero a[href="#flavours"]')).toHaveText(t.hero.cta);
    });

    test('the same place has the same icon in the nav and the footer, and no two places share one', { tag: '@desktop' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      const icon = (selector: string) => page.locator(`${selector} svg`).innerHTML();
      const box = await icon('.nav a[href="#box"]');
      const flavours = await icon('.nav a[href="#flavours"]');
      expect(await icon('.footer a[href="#box"]')).toBe(box);
      expect(await icon('.footer a[href="#flavours"]')).toBe(flavours);
      const all = await page.locator('.footer nav svg').evaluateAll((icons) => icons.map((el) => el.innerHTML));
      expect(new Set(all).size).toBe(all.length);
    });

    for (const path of ['/privacy', '/offline', '/xyz'])
      test(`${path}: the nav and the footer go to the home page's box`, { tag: '@desktop' }, async ({ page }) => {
        await page.goto(`/${locale}${path}`);
        await expect(nav(page)).toHaveAttribute('href', `/${locale}#box`);
        await expect(page.locator('.footer a[href$="#box"]')).toHaveAttribute('href', `/${locale}#box`);
        await expect(page.locator('.footer a[href$="#how"]')).toHaveAttribute('href', `/${locale}#how`);
      });

    for (const width of [320, 360, 390, 412])
      for (const path of ['', '/privacy', '/offline'])
        test(`${path || 'home'}, ${width}px wide: "Order a box" fits the nav, on one line, 44px tall`, { tag: '@phone' }, async ({ page }) => {
          await page.setViewportSize({ width, height: 740 });
          await page.goto(`/${locale}${path}`);
          await page.evaluate(() => document.fonts.ready);
          await expect(nav(page)).toBeVisible();
          await expect(page.locator('.nav a[href$="#flavours"]')).toBeHidden();
          const at = await page.evaluate(() => {
            const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
            const link = document.querySelector('.nav__actions a[href$="#box"]')!;
            const words = document.createRange();
            words.selectNodeContents(link);
            const logo = document.querySelector<HTMLImageElement>('.nav__brand img')!;
            return {
              logo: rect('.nav__brand img').toJSON() as DOMRect,
              shape: logo.width / logo.height - logo.naturalWidth / logo.naturalHeight,
              link: link.getBoundingClientRect().toJSON() as DOMRect,
              words: words.getBoundingClientRect().toJSON() as DOMRect,
              lines: new Set([...words.getClientRects()].filter((r) => r.height < 24 && r.width > 20).map((r) => Math.round(r.top))).size,
              lang: rect('.lang__flag').toJSON() as DOMRect,
              page: document.documentElement.scrollWidth,
              still: getComputedStyle(document.querySelector('.nav')!).position,
            };
          });
          expect(at.link.height).toBeGreaterThanOrEqual(44);
          expect(at.lines).toBe(1);
          expect(at.words.left).toBeGreaterThanOrEqual(at.logo.right + 8);
          expect(at.link.left).toBeGreaterThanOrEqual(at.logo.right - 1); // its tap area too stays off the logo
          expect(at.words.right).toBeLessThanOrEqual(at.lang.left - 8);
          expect(Math.abs(at.shape)).toBeLessThan(0.05); // the logo isn't squeezed
          expect(at.page).toBeLessThanOrEqual(width);
          expect(at.still).toBe('static');
        });

    test('links on the page are tall enough for a finger', { tag: '@phone' }, async ({ page }) => {
      await page.goto(`/${locale}`);
      for (const selector of ['.card__more a', '.footer a[href="#box"]']) {
        expect((await page.locator(selector).boundingBox())!.height, selector).toBeGreaterThanOrEqual(44);
      }
      // the step's title: its tap area reaches past its words
      const reach = await page.locator('#how h3 a').evaluate((a) => {
        a.scrollIntoView({ block: 'center', behavior: 'instant' });
        const box = a.getBoundingClientRect();
        const middle = box.left + box.width / 2;
        return [box.top + box.height / 2 - 21.5, box.top + box.height / 2 + 21.5].every((y) => document.elementFromPoint(middle, y) === a);
      });
      expect(reach).toBe(true);
    });
  });
}

/* -- A flavour's bubble and the guide's link -- */

/** Opens each bubble in turn; says whether it came within 4px of the link's words or icon, and what became of the link */
async function bubblesAndLink(page: Page) {
  await page.locator('.pops').dispatchEvent('pointerdown'); // used already: the greeting doesn't open by itself
  const seen: { near: boolean; faded: boolean; taps: string }[] = [];
  for (let i = 0; i < 6; i++) {
    await page
      .locator('.pops > li')
      .nth(i)
      .evaluate((li) => scrollTo({ top: li.getBoundingClientRect().top + scrollY - 120, behavior: 'instant' }));
    await page.locator('.pops__btn').nth(i).evaluate((b: HTMLElement) => b.click());
    const say = page.locator('.say:popover-open');
    await expect(say).toHaveCount(1);
    await say.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    seen.push(
      await page.evaluate(() => {
        const a = document.querySelector('.say:popover-open')!.getBoundingClientRect();
        const link = document.querySelector('.card__more a')!;
        const near = [...link.children].some((el) => {
          const b = el.getBoundingClientRect();
          return b.left - 4 < a.right && b.right + 4 > a.left && b.top - 4 < a.bottom && b.bottom + 4 > a.top;
        });
        return { near, faded: link.classList.contains('hush'), taps: getComputedStyle(link).pointerEvents };
      }),
    );
    await page.keyboard.press('Escape');
    await expect(say).toHaveCount(0);
  }
  return seen;
}

for (const [width, height] of [
  [320, 568],
  [390, 844],
  [1024, 768],
])
  test(`${width}px wide: the guide's link fades only where a bubble comes within 4px, and then takes no taps`, { tag: '@desktop' }, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/bg');
    await hydrated(page);
    const seen = await bubblesAndLink(page);
    for (const { near, faded, taps } of seen) {
      expect(faded).toBe(near);
      expect(taps).toBe(near ? 'none' : 'auto');
    }
    // At 320px the bubbles reach it with a "Made with" list under their words, and stop short without one: none has one until the
    // owners give the ingredients (2026-12-11), so this flips then. "The guide’s link fades from 4px" below tests the fading itself.
    const listed = Object.values(getDictionary('bg').flavours.items).some((item) => item.made.length > 0);
    if (width === 320) expect(seen.some(({ near }) => near)).toBe(listed);
    const link = page.locator('.card__more a');
    await expect(link).toHaveCSS('opacity', '1'); // and given back
    await expect(link).toHaveCSS('pointer-events', 'auto');
  });

test('the guide’s link fades from 4px', { tag: '@desktop' }, async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await page.locator('.pops').evaluate((pops) => scrollTo({ top: pops.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
  await page.locator('.pops').dispatchEvent('pointerdown');
  await page.locator('.pops__btn').nth(2).evaluate((b: HTMLElement) => b.click());
  const link = page.locator('.card__more a');
  await expect(page.locator('.say:popover-open')).toHaveCount(1);
  // the bubble has opened and the card has risen: both stand still
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = '';
        let same = 0;
        const tick = () => {
          const at = ['.say:popover-open', '.card__more a'].map((el) => document.querySelector(el)!.getBoundingClientRect().bottom).join();
          same = at === last ? same + 1 : 0;
          last = at;
          if (same > 20) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  for (const [gap, faded] of [
    [3, true],
    [5, false],
  ] as const) {
    await page.evaluate(async (gap) => {
      const frame = () => new Promise(requestAnimationFrame);
      dispatchEvent(new Event('scroll')); // the bubble placed where its ball has risen to
      await frame();
      await frame();
      const link = document.querySelector<HTMLElement>('.card__more a')!;
      const bubble = document.querySelector('.say:popover-open')!.getBoundingClientRect();
      link.style.translate = '';
      const at = link.getBoundingClientRect();
      const top = Math.min(...[...link.children].map((el) => el.getBoundingClientRect().top));
      link.style.translate = `${bubble.left + bubble.width / 2 - at.left - at.width / 2}px ${bubble.bottom + gap - top}px`;
      dispatchEvent(new Event('scroll'));
    }, gap);
    if (faded) await expect(link).toHaveClass(/hush/);
    else await expect(link).not.toHaveClass(/hush/);
  }
});

test('the guide’s link, reached by Tab from under a bubble, shows whole with its ring', { tag: '@focus' }, async ({ page, browserName, isMobile }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('/bg');
  await hydrated(page);
  const ball = page.locator('.pops__btn').last();
  await ball.focus();
  await expect(ball).toBeInViewport(); // WebKit brings it into view a frame later: a bubble opened before has no room
  // the card has risen into view (WebKit's scroll anchoring follows it, and can undo the scroll that shows the link)
  const card = page.locator('.card:has(.card__more)');
  await expect.poll(() => card.evaluate((el) => getComputedStyle(el).transform === 'none' && !el.getAnimations().length)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator('.say:popover-open')).toHaveCount(1);
  // Safari's Tab skips links unless it is set to stop at them
  const link = page.locator('.card__more a');
  if (browserName === 'webkit' && !isMobile) {
    await page.keyboard.press('Tab');
    await link.focus();
  } else {
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
  }
  await expect(link).toBeFocused();
  await expect(page.locator('.say:popover-open')).toHaveCount(0);
  await expect(link).toHaveCSS('opacity', '1');
  const ring = 6; // its width and offset
  const box = (await link.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(ring);
  expect(box.y + box.height).toBeLessThanOrEqual(568 - ring);
});

for (const locale of locales)
  test(`/${locale}: from 940 to 1199px the greeting keeps 8px clear of the guide's link, which stands 44 to 48px under the notes`, { tag: '@desktop' }, async ({ page }) => {
    for (const width of [940, 1024, 1199]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(`/${locale}`);
      await hydrated(page);
      await page.locator('.pops').evaluate((pops) => scrollTo({ top: pops.getBoundingClientRect().top + scrollY - 100, behavior: 'instant' }));
      const say = page.locator('.say:popover-open');
      await expect(say).toHaveCount(1); // it opens by itself
      await say.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
      const at = await page.evaluate(() => {
        const bottom = (selector: string) => Math.max(...[...document.querySelectorAll(selector)].map((el) => el.getBoundingClientRect().bottom));
        const link = document.querySelector('.card__more a')!.getBoundingClientRect().top;
        return { clear: link - bottom('.say:popover-open'), above: link - bottom('.pops p') };
      });
      expect(at.clear, `${width}`).toBeGreaterThanOrEqual(8);
      expect(at.above, `${width}`).toBeGreaterThanOrEqual(44);
      expect(at.above, `${width}`).toBeLessThanOrEqual(48);
    }
  });

/* -- The footer and the nav's edges -- */

for (const locale of locales) {
  test(`/${locale}: the footer is one row from 1100px, the links over the copyright on tablets, in two columns below 768px`, { tag: ['@desktop', '@engines'] }, async ({ page }) => {
    await page.goto(`/${locale}`);
    await page.evaluate(() => document.fonts.ready);
    const links = () =>
      page.evaluate(() => {
        const middle = (el: Element) => (el.getBoundingClientRect().top + el.getBoundingClientRect().bottom) / 2;
        const as = [...document.querySelectorAll('.footer nav a')];
        const words = document.createRange();
        words.selectNodeContents(document.querySelector('.footer__row p')!);
        return {
          left: as.map((a) => a.getBoundingClientRect().left),
          right: as.map((a) => a.getBoundingClientRect().right),
          words: words.getBoundingClientRect().toJSON() as DOMRect,
          under: document.querySelector('.footer__row p')!.getBoundingClientRect().top - Math.max(...as.map((a) => a.getBoundingClientRect().bottom)),
          middle: as.map(middle),
          copyright: middle(document.querySelector('.footer__row p')!),
          page: document.documentElement.scrollWidth,
        };
      });
    for (const width of [768, 800, 1024, 1099]) {
      await page.setViewportSize({ width, height: 900 });
      const { middle, under, left, right, page: wide } = await links();
      for (const y of middle) expect(Math.abs(y - middle[0]), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(under - 16), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs((left[0] + right[right.length - 1]) / 2 - width / 2), `${width}`).toBeLessThanOrEqual(8);
      expect(wide).toBeLessThanOrEqual(width);
    }
    for (const width of [1100, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const at = await links();
      for (const y of at.middle) expect(Math.abs(y - at.copyright), `${width}`).toBeLessThanOrEqual(1);
      expect(at.left[0] - at.words.right, `${width}`).toBeGreaterThanOrEqual(20);
      expect(at.page).toBeLessThanOrEqual(width);
    }
    for (const width of [320, 360, 390, 412, 480, 599, 767]) {
      await page.setViewportSize({ width, height: 900 });
      const { left, right, middle, words, under, page: wide } = await links();
      const centre = (Math.min(...left) + Math.max(...right)) / 2;
      expect(Math.abs(centre - (words.left + words.right) / 2), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(under - 16), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(left[0] - left[2]), `${width}`).toBeLessThanOrEqual(1);
      expect(Math.abs(left[1] - left[3]), `${width}`).toBeLessThanOrEqual(1);
      expect(left[1] - left[0], `${width}`).toBeGreaterThan(80);
      expect(Math.abs(middle[0] - middle[1]), `${width}`).toBeLessThanOrEqual(1);
      expect(middle[2] - middle[0], `${width}`).toBeGreaterThanOrEqual(44);
      expect(wide).toBeLessThanOrEqual(width);
    }
  });

  test(`/${locale}: on phones the nav's focus rings stay inside their links, clear of the flag`, { tag: '@engines' }, async ({ page }) => {
    for (const width of [320, 390, 599]) {
      await page.setViewportSize({ width, height: 740 });
      await page.goto(`/${locale}`);
      await page.evaluate(() => document.fonts.ready);
      await page.keyboard.press('Tab'); // the keyboard is in use: focus shows
      for (const selector of ['.nav__brand', '.nav__actions a[href="#box"]', '.lang']) {
        await page.locator(selector).focus();
        expect(await page.locator(selector).evaluate((a) => parseFloat(getComputedStyle(a).outlineOffset)), selector).toBeLessThanOrEqual(0);
      }
      const at = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const link = rect('.nav__actions a[href="#box"]');
        return { gap: rect('.lang').left - link.right };
      });
      expect(at.gap, `${width}`).toBeGreaterThanOrEqual(3.99);
    }
  });
}

test('step 1: its icon is part of the link, and inside its focus ring; the guide’s link holds still under the mouse', { tag: ['@desktop', '@engines'] }, async ({ page }) => {
  await page.goto('/en');
  const hit = await page.locator('#how h3 a').evaluate((a) => {
    a.scrollIntoView({ block: 'center', behavior: 'instant' });
    const icon = a.parentElement!.querySelector('svg')!.getBoundingClientRect();
    return document.elementFromPoint(icon.left + 1, icon.top + icon.height / 2) === a;
  });
  expect(hit).toBe(true);
  await page.keyboard.press('Tab'); // the keyboard is in use: focus shows
  await page.locator('#how h3 a').focus();
  const ring = await page.locator('#how h3 a').evaluate((a) => {
    const at = getComputedStyle(a, '::before');
    const icon = a.parentElement!.querySelector('svg')!.getBoundingClientRect();
    const words = document.createRange();
    words.selectNodeContents(a);
    const box = a.getBoundingClientRect();
    return { drawn: at.outlineStyle, icon: icon.left - (box.left + parseFloat(at.left)), last: box.right - parseFloat(at.right) - words.getBoundingClientRect().right };
  });
  expect(ring.drawn).toBe('solid');
  expect(ring.icon).toBeGreaterThanOrEqual(4); // room inside the ring before the icon, and after the last letter
  expect(ring.last).toBeGreaterThanOrEqual(4);
  await page.locator('.card__more a').hover();
  await page.waitForTimeout(500); // longer than any hover's transition
  expect(await page.locator('.card__more svg').evaluate((el) => getComputedStyle(el).translate)).toBe('none');
});

/* -- Landing -- */

for (const locale of locales)
  test(`/${locale}: the box as served is as tall as the builder`, async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto(`/${locale}#box`, { waitUntil: 'commit' });
    await landed(page);
    const height = () => section(page).evaluate((box) => box.getBoundingClientRect().height);
    const served = await height();
    await notStarted(page);
    release();
    await expect(section(page).locator('.box__steps')).toBeVisible();
    await landed(page);
    expect(Math.abs((await height()) - served)).toBeLessThanOrEqual(4);
  });

test.describe('landing on the box', { tag: '@engines' }, () => {
  for (const locale of locales)
    test(`/${locale}: from the nav on a first visit, past the pop that has not opened yet`, async ({ page }) => {
      await page.goto(`/${locale}`);
      await hydrated(page);
      await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
      await nav(page).click();
      await onTheBox(page);
      await expect(page).toHaveURL(new RegExp(`/${locale}#box$`));
    });

  for (const [from, selector] of [
    ['the flavour guide', '.card__more a'],
    ['How to order', '#how h3 a'],
    ['the footer', '.footer a[href="#box"]'],
  ])
    test(`from ${from}`, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      await page.locator(selector).click();
      await onTheBox(page);
    });

  test('from the privacy page', async ({ page }) => {
    await page.goto('/bg/privacy');
    await nav(page).click();
    await page.waitForURL(/\/bg#box$/);
    await hydrated(page);
    await onTheBox(page);
  });

  test('from the privacy page, the pop already opened this visit', async ({ page }) => {
    await page.addInitScript(() => sessionStorage.setItem('pops-craft-opened', '1'));
    await page.goto('/en/privacy');
    await nav(page).click();
    await page.waitForURL(/\/en#box$/);
    await hydrated(page);
    await onTheBox(page);
  });

  for (const how of ['clicked', 'opened'] as const)
    test(`with a saved box being restored, ${how}`, async ({ page }) => {
      await savedBeforeLoad(page, boxOf(12, 'oreo', 'cocoa'));
      await page.goto(how === 'opened' ? '/en#box' : '/en');
      await hydrated(page);
      if (how === 'clicked') await nav(page).click();
      await onTheBox(page);
      await expect(section(page).locator('[data-note="restored"]')).toHaveCount(1);
    });

  test.describe('with reduced motion', () => {
    test.use({ contextOptions: { reducedMotion: 'reduce' } });
    for (const how of ['clicked', 'opened'] as const)
      test(`${how}`, async ({ page }) => {
        await page.goto(how === 'opened' ? '/en#box' : '/en');
        await hydrated(page);
        if (how === 'clicked') {
          // there at once
          const off = await nav(page).evaluate((a: HTMLElement) => {
            a.click();
            const box = document.getElementById('box')!;
            return box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop);
          });
          expect(Math.abs(off)).toBeLessThanOrEqual(2);
        }
        await onTheBox(page);
      });
  });

  test('the craft pin let go in the middle of the glide', async ({ page }) => {
    // its pictures fail as the glide goes through it, which takes the pin away and the page a stretch shorter
    let fail = () => {};
    const failing = new Promise<void>((resolve) => (fail = resolve));
    await page.route('**/pop-23-craft-**', async (route) => {
      await failing;
      await route.abort();
    });
    await page.goto('/en', { waitUntil: 'commit' });
    await hydrated(page);
    await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
    await nav(page).click();
    await page.waitForFunction(() => document.querySelector('.craft')!.getBoundingClientRect().top < 0, null, { polling: 'raf' });
    fail();
    await onTheBox(page);
    await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  });

  for (const how of ['opened', 'reloaded'] as const)
    test(`clicked before the scripts ran, on a page ${how}`, async ({ page }) => {
      if (how === 'reloaded') {
        await page.goto('/en');
        await hydrated(page);
      }
      const release = await holdScripts(page);
      if (how === 'opened') await page.goto('/en', { waitUntil: 'commit' });
      else await page.reload({ waitUntil: 'commit' });
      await nav(page).click();
      await notStarted(page);
      release();
      await hydrated(page);
      await onTheBox(page);
    });

  for (const way of ['opened', 'clicked'] as const)
    for (const by of [900, -900])
      test(`${way} before the scripts ran, then scrolled ${by}px: nothing moves, focus included`, async ({ page }) => {
        const release = await holdScripts(page);
        await page.goto(way === 'opened' ? '/en#box' : '/en', { waitUntil: 'commit' });
        if (way === 'clicked') await nav(page).click();
        await expect.poll(async () => Math.abs(await boxOff(page)), { timeout: 10_000 }).toBeLessThanOrEqual(2);
        await landed(page); // the fonts in too: what moves after this is the scripts' doing
        await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), by); // no input event: a scrollbar, a screen reader
        await page.waitForTimeout(200); // long enough to tell from the page settling
        expect(Math.abs((await boxOff(page)) + by)).toBeLessThanOrEqual(2);
        // what is on screen: the first of these that shows there (below the box the builder's own height comes between)
        const marks = ['#how-title', '.how__row', '#box-title', '#order-title', '.close__cta', '#box'];
        const mark = await page.evaluate((marks) => {
          const shows = (box: DOMRect) => box.bottom > 0 && box.top < innerHeight;
          return marks.find((selector) => shows(document.querySelector(selector)!.getBoundingClientRect()))!;
        }, marks);
        const top = () => page.locator(mark).evaluate((el) => el.getBoundingClientRect().top);
        const before = await top();
        await notStarted(page);
        release();
        await hydrated(page);
        await landed(page);
        expect(Math.abs((await top()) - before), mark).toBeLessThanOrEqual(1);
        await expect(heading(page)).not.toBeFocused();
      });

  test('the page getting taller above in the middle of the glide', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await nav(page).click();
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const tick = () => {
            if (scrollY < 600) return void requestAnimationFrame(tick);
            document.querySelector('main')!.insertAdjacentHTML('afterbegin', '<div style="height:60px"></div>');
            resolve();
          };
          requestAnimationFrame(tick);
        }),
    );
    await onTheBox(page);
  });

  for (const locale of locales)
    for (const how of ['opened', 'clicked'] as const)
      for (const width of [1280, 390])
        test(`/${locale}: ${how} at ${width}px and landed, then the fonts arrive`, async ({ page }) => {
          // Firefox's own scroll anchoring would move the page as the words above change size
          await page.setViewportSize({ width, height: width > 600 ? 720 : 844 });
          let arrive = () => {};
          const arrived = new Promise<void>((resolve) => (arrive = resolve));
          await page.route('**/*.woff2', async (route) => {
            await arrived;
            await route.continue();
          });
          await page.goto(how === 'opened' ? `/${locale}#box` : `/${locale}`, { waitUntil: 'commit' });
          await hydrated(page);
          if (how === 'clicked') await nav(page).click();
          expect((await landed(page)).off).toBeLessThanOrEqual(2);
          arrive();
          await page.evaluate(() => document.fonts.ready);
          await onTheBox(page);
        });

  for (const by of [40, -40, 400])
    test(`landed, then scrolled ${by}px with no input event: it stays`, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      await nav(page).click();
      await expect.poll(async () => Math.abs(await boxOff(page)), { intervals: [20] }).toBeLessThanOrEqual(1);
      await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), by);
      await landed(page);
      expect(Math.abs((await boxOff(page)) + by)).toBeLessThanOrEqual(2);
      await expect(page.locator('html')).not.toHaveAttribute('data-landing'); // the landing is over
    });

  for (const how of ['clicked', 'opened'] as const)
    test(`${how} and landed, the page getting taller above: the box stays on screen where it is`, async ({ page }) => {
      await page.goto(how === 'opened' ? '/en#box' : '/en');
      await hydrated(page);
      if (how === 'clicked') await nav(page).click();
      await onTheBox(page);
      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => document.querySelector('main')!.insertAdjacentHTML('afterbegin', '<div style="height:60px"></div>'));
        expect((await landed(page)).off).toBeLessThanOrEqual(2);
      }
    });

  test('the link glides there, forwards only, in under a second', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    const seen = await nav(page).evaluate(
      (a: HTMLElement) =>
        new Promise<{ places: number[]; end: number }>((resolve) => {
          const places: number[] = [];
          let began = 0;
          const tick = (now: number) => {
            began ||= now;
            if (scrollY !== places.at(-1)) places.push(scrollY);
            const box = document.getElementById('box')!;
            const end = box.getBoundingClientRect().top - parseFloat(getComputedStyle(box).scrollMarginTop);
            if (Math.abs(end) > 2 && now - began < 1000) return void requestAnimationFrame(tick);
            resolve({ places, end }); // later the craft pin may let go, which scrolls the page back by its stretch
          };
          a.click();
          requestAnimationFrame(tick);
        }),
    );
    expect(Math.abs(seen.end)).toBeLessThanOrEqual(2);
    // a glide, not a jump: on the way, somewhere neither the start nor the end (a slow machine may show only a frame or two of it)
    const there = seen.places.at(-1)!;
    expect(seen.places.some((y) => y > 2 && y < there - 2)).toBe(true);
    expect(seen.places.every((y, i) => !i || y > seen.places[i - 1])).toBe(true);
  });

  test('from the flavour guide on a phone, its pops still rising', async ({ page }) => {
    // WebKit's scroll anchoring goes along with them, and for a moment after it is off
    await page.setViewportSize({ width: 390, height: 844 });
    for (const locale of ['en', 'bg', 'en'] as const) {
      await page.goto(`/${locale}`);
      await hydrated(page);
      const link = page.locator('.card__more a');
      await link.evaluate((a) => a.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await page.waitForTimeout(150);
      await link.evaluate((a: HTMLElement) => a.click());
      await onTheBox(page);
    }
  });

  test('a visitor who turns the wheel mid-glide ends it', { tag: '@desktop' }, async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await page.mouse.move(400, 400);
    await page.evaluate(() => {
      const w = window as unknown as { offAtWheel?: number };
      addEventListener('wheel', () => (w.offAtWheel = document.getElementById('box')!.getBoundingClientRect().top), { once: true, capture: true });
    });
    await nav(page).evaluate((a: HTMLElement) => a.click());
    await page.mouse.wheel(0, -100);
    await landed(page);
    // from the wheel on (however late a slow machine delivers it), the page goes only where the wheel takes it, never on to the box
    const at = await page.evaluate(() => ({
      wheel: (window as unknown as { offAtWheel: number }).offAtWheel,
      now: document.getElementById('box')!.getBoundingClientRect().top,
    }));
    expect(at.now).toBeGreaterThanOrEqual(at.wheel - 2);
  });

  for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click'])
    test(`${event} alone ends the glide`, { tag: '@desktop' }, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      const at = await page.evaluate(
        ([selector, event]) =>
          new Promise<{ y: number; box: number }>((resolve) => {
            document.querySelector<HTMLElement>(selector)!.click();
            const tick = () => {
              if (scrollY < 100) return void requestAnimationFrame(tick);
              dispatchEvent(new Event(event));
              resolve({ y: scrollY, box: document.getElementById('box')!.getBoundingClientRect().top });
            };
            requestAnimationFrame(tick);
          }),
        ['.nav__actions a[href="#box"]', event],
      );
      await landed(page);
      // still where it stopped, or (the pin letting go above the screen, which keeps it still) what is below is
      const now = await page.evaluate(() => ({ y: scrollY, box: document.getElementById('box')!.getBoundingClientRect().top }));
      expect(Math.min(Math.abs(now.y - at.y), Math.abs(now.box - at.box))).toBeLessThanOrEqual(1);
    });

  for (const by of [-100, -3, 3])
    test(`a scroll of ${by}px mid-glide, with no input event, ends it`, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      const before = await nav(page).evaluate(
        (a: HTMLElement, by) =>
          new Promise<{ y: number; box: number }>((resolve) => {
            const tick = () => {
              if (scrollY < 1) return void requestAnimationFrame(tick);
              scrollTo({ top: scrollY + by, behavior: 'instant' });
              resolve({ y: scrollY, box: document.getElementById('box')!.getBoundingClientRect().top });
            };
            a.click();
            requestAnimationFrame(tick);
          }),
        by,
      );
      await landed(page);
      await expect(page.locator('html')).not.toHaveAttribute('data-landing');
      // nothing moves on screen: the page stays where it was put or, if a slow frame took it past the craft pop and the pin then lets
      // go above the screen (pin.ts keeps the screen still), what is below stays where it was
      const after = await page.evaluate(() => ({ y: scrollY, box: document.getElementById('box')!.getBoundingClientRect().top }));
      expect(Math.min(Math.abs(after.y - before.y), Math.abs(after.box - before.box))).toBeLessThanOrEqual(1);
    });

  for (const when of [60, 300, 600, 900, 'landed'] as const)
    test(`Back ${typeof when === 'number' ? `${when}ms after the click` : 'once landed'} returns to the top of the page`, async ({ page }) => {
      await page.goto('/en');
      await hydrated(page);
      await nav(page).click();
      if (when === 'landed') await onTheBox(page);
      else await page.waitForTimeout(when);
      await page.evaluate(() => history.back());
      await expect(page).toHaveURL(/\/en$/);
      await landed(page);
      expect(await page.evaluate(() => scrollY)).toBeLessThanOrEqual(2);
      expect(Math.abs(await boxOff(page))).toBeGreaterThan(400);
    });

  test('Back at once: the glide never starts', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await nav(page).evaluate((a: HTMLElement) => {
      a.click();
      history.back();
    });
    await expect(page).toHaveURL(/\/en$/);
    await landed(page);
    expect(await page.evaluate(() => scrollY)).toBeLessThanOrEqual(2);
  });

  test('before the scripts ran: to the box and Back', async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto('/en', { waitUntil: 'commit' });
    await nav(page).click();
    await expect.poll(async () => Math.abs(await boxOff(page)), { timeout: 10_000 }).toBeLessThanOrEqual(2);
    await page.evaluate(() => history.back());
    await notStarted(page);
    release();
    await hydrated(page);
    await landed(page);
    expect(await page.evaluate(() => scrollY)).toBeLessThanOrEqual(2);
    await expect(heading(page)).not.toBeFocused();
  });

  for (const below of [0.2, 0.7])
    test(`scrolled to the craft pop before the scripts ran, ${below} screens down: it stays open, where it is`, async ({ page }) => {
      const release = await holdScripts(page);
      await page.goto('/en', { waitUntil: 'commit' });
      await expect(page.locator('.footer__mark')).toBeAttached();
      await landed(page); // the fonts in too
      await page.locator('.craft__fig').evaluate((fig, below) => scrollBy({ top: fig.getBoundingClientRect().top - below * innerHeight, behavior: 'instant' }), below);
      const top = () => page.locator('.craft__fig').evaluate((el) => el.getBoundingClientRect().top);
      await landed(page);
      const before = await top();
      await notStarted(page);
      release();
      await hydrated(page);
      await landed(page);
      expect(Math.abs((await top()) - before)).toBeLessThanOrEqual(1);
      await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
    });

  for (const by of [80, -80])
    test(`opened at #craft and moved ${by}px before the scripts ran (Firefox does so by itself): it pins, and slices later`, async ({ page }) => {
      const release = await holdScripts(page);
      await page.goto('/en#craft', { waitUntil: 'commit' });
      await expect(page.locator('.footer__mark')).toBeAttached();
      await landed(page);
      await page.evaluate((by) => scrollBy({ top: by, behavior: 'instant' }), by);
      await notStarted(page);
      release();
      await hydrated(page);
      await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
      await page.evaluate(() => scrollTo(0, 0));
      await craftAt(page, 1); // back up to the fold: closed, the slicing still to see
      await craftIsClosed(page);
    });

  test('the box moving 10000px further down in the middle of the glide: followed all the way, no jump at the end', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await nav(page).evaluate((a: HTMLElement) => {
      const box = document.getElementById('box')!;
      const tops: number[] = ((window as unknown as { tops: number[] }).tops = []);
      const tick = () => {
        // after the glide's own step in the same frame
        if (!tops.length && scrollY >= 1) box.insertAdjacentHTML('beforebegin', '<div style="height:10000px"></div>');
        if (scrollY >= 1) tops.push(box.getBoundingClientRect().top);
        if (tops.length < 400) requestAnimationFrame(tick);
      };
      a.click();
      requestAnimationFrame(tick);
    });
    await onTheBox(page);
    const tops = await page.evaluate(() => (window as unknown as { tops: number[] }).tops);
    const steps = tops.slice(1).map((top, i) => top - tops[i]).filter((step) => Math.abs(step) > 0.5);
    // a glide that kept the first target would reach it, then land with a jump of the whole 10000px; the real one's last step is
    // the rest of its ease, which comes to 8000px only after a frame of some 400ms
    expect(Math.abs(steps.at(-1)!)).toBeLessThan(8000);
  });

  test('a reload while on the box puts it back there, focus on its heading', async ({ page }) => {
    await page.goto('/en#box');
    await hydrated(page);
    await onTheBox(page);
    await page.reload();
    await hydrated(page);
    await loadedAndPainted(page);
    await onTheBox(page); // where the browser put it back; a keyboard carries on from the box, as the address says
  });

  test('opened at #box with focus already somewhere before the scripts ran: focus stays there', async ({ page }) => {
    const release = await holdScripts(page);
    await page.goto('/en#box', { waitUntil: 'commit' });
    await expect(page.locator('.footer__mark')).toBeAttached();
    await landed(page);
    await page.locator('.nav__brand').evaluate((a: HTMLElement) => a.focus({ preventScroll: true }));
    await notStarted(page);
    release();
    await hydrated(page);
    await loadedAndPainted(page);
    expect((await landed(page)).off).toBeLessThanOrEqual(2);
    await expect(page.locator('.nav__brand')).toBeFocused();
  });

  test('a reload stays where it was left, away from the box, and takes no focus', async ({ page }) => {
    await page.goto('/en#box');
    await hydrated(page);
    await onTheBox(page);
    await page.evaluate(() => scrollTo({ top: 300, behavior: 'instant' }));
    await landed(page);
    await page.reload();
    await hydrated(page);
    await landed(page);
    expect(Math.abs((await page.evaluate(() => scrollY)) - 300)).toBeLessThanOrEqual(2);
    await expect(heading(page)).not.toBeFocused();
  });

  for (const path of ['/en', '/en/privacy'])
    test(`without scripts, from ${path}: Tab goes on from the box`, async ({ browser, browserName, baseURL }) => {
      const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
      const page = await context.newPage();
      await page.goto(path);
      await nav(page).click();
      await page.waitForURL(/\/en#box$/);
      await expect(heading(page)).toBeInViewport();
      const off = await section(page).evaluate((el) => Math.abs(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop)));
      expect(off).toBeLessThanOrEqual(2);
      if (browserName !== 'webkit') {
        // Safari's Tab skips links unless it is set to stop at them
        await page.keyboard.press('Tab');
        await expect(page.locator('#order .close__cta a')).toBeFocused();
      }
      await context.close();
    });
});
