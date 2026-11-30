import { expect, test, type Page, type Request } from '@playwright/test';
import { bg } from '../dictionaries/bg';
import { en } from '../dictionaries/en';

const pages = [
  { path: '/bg', lang: 'bg', t: bg },
  { path: '/en', lang: 'en-GB', t: en },
] as const;

/** Every page a visitor can land on, for the console and CSP check, with the status it answers */
const documents = [
  ['/bg', 200],
  ['/en', 200],
  ['/bg/privacy', 200],
  ['/en/privacy', 200],
  ['/bg/offline', 200],
  ['/en/offline', 200],
  ['/xyz', 404],
] as const;

/** Collects console errors, uncaught exceptions and CSP violations from the moment the page starts loading */
async function watch(page: Page) {
  const problems: string[] = [];
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    // a 404 page's own status is reported as a failed load; that one is expected
    const url = message.location().url;
    if (message.text().startsWith('Failed to load resource') && /\/xyz$/.test(url)) return;
    problems.push(`console: ${message.text()} (${url})`);
  });
  page.on('pageerror', (error) => problems.push(`exception: ${error.message}`));
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (e) => {
      console.error(`CSP violation: ${e.violatedDirective} blocked ${e.blockedURI || 'inline'}`);
    });
  });
  return problems;
}

/** PageEffects has run: the pops answer clicks */
async function hydrated(page: Page) {
  await expect(page.locator('.pops.live')).toHaveCount(1);
}

test.describe('language routing', () => {
  // HTTP only: one browser is enough
  test.skip(({ browserName, isMobile }) => browserName !== 'chromium' || isMobile, 'HTTP only: desktop Chromium is enough');

  for (const [acceptLanguage, target] of [
    ['bg', '/bg'],
    ['bg-BG,bg;q=0.9,en;q=0.8', '/bg'],
    ['en-US,en;q=0.9', '/en'],
    ['de-DE,de;q=0.9', '/en'],
  ] as const) {
    test(`/ with Accept-Language "${acceptLanguage}" goes to ${target}`, async ({ request }) => {
      const response = await request.get('/', { headers: { 'Accept-Language': acceptLanguage }, maxRedirects: 0 });
      expect(response.status()).toBe(307);
      expect(new URL(response.headers().location, 'http://x').pathname).toBe(target);
    });
  }

  test('the NEXT_LOCALE cookie beats Accept-Language', async ({ request }) => {
    const toBg = await request.get('/', {
      headers: { 'Accept-Language': 'en-US', Cookie: 'NEXT_LOCALE=bg' },
      maxRedirects: 0,
    });
    expect(new URL(toBg.headers().location, 'http://x').pathname).toBe('/bg');
    const toEn = await request.get('/', { headers: { 'Accept-Language': 'bg', Cookie: 'NEXT_LOCALE=en' }, maxRedirects: 0 });
    expect(new URL(toEn.headers().location, 'http://x').pathname).toBe('/en');
  });

  test('/privacy (its x-default) goes to the privacy notice in the visitor\'s language', async ({ request }) => {
    for (const [headers, target] of [
      [{ 'Accept-Language': 'bg-BG,bg;q=0.9' }, '/bg/privacy'],
      [{ 'Accept-Language': 'de-DE,de;q=0.9' }, '/en/privacy'],
      [{ 'Accept-Language': 'en-US', Cookie: 'NEXT_LOCALE=bg' }, '/bg/privacy'],
      [{ 'Accept-Language': 'bg', Cookie: 'NEXT_LOCALE=en' }, '/en/privacy'],
    ] as const) {
      const response = await request.get('/privacy', { headers, maxRedirects: 0 });
      expect(response.status(), JSON.stringify(headers)).toBe(307);
      expect(new URL(response.headers().location, 'http://x').pathname, JSON.stringify(headers)).toBe(target);
      // the answer depends on the visitor: no shared cache may keep it
      expect(response.headers()['cache-control']).toContain('no-store');
    }
    // capitals and the prototype's ?lang= too
    const legacy = await request.get('/Privacy?lang=bg', { headers: { 'Accept-Language': 'en' }, maxRedirects: 0 });
    expect(legacy.status()).toBe(307);
    expect(legacy.headers().location).toMatch(/\/bg\/privacy$/);
  });

  test('an address in capitals goes to its lower-case self, query kept', async ({ request }) => {
    for (const [path, target] of [
      ['/BG/Privacy', '/bg/privacy'],
      ['/En/PRIVACY?utm_source=card&x=Y', '/en/privacy?utm_source=card&x=Y'],
      ['/BG', '/bg'],
    ] as const) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status(), path).toBe(308);
      const location = new URL(response.headers().location, 'http://x');
      expect(location.pathname + location.search, path).toBe(target);
    }
  });

  test('Vercel analytics paths are not sent to a language', async ({ request }) => {
    // the packages' default paths, and the hashed first-party ones Vercel's edge answers in production (they never reach the app
    // there; here they are a 404, and must never become a redirect)
    for (const path of ['/_vercel/insights/view', '/_vercel/speed-insights/vitals', '/18518ad607e76dff/view', '/758314d521a471c8/vitals']) {
      const response = await request.post(path, { maxRedirects: 0 });
      expect([307, 308], path).not.toContain(response.status());
    }
    for (const path of ['/18518ad607e76dff/script.js', '/758314d521a471c8/script.js']) {
      const response = await request.get(path, { maxRedirects: 0 });
      expect([307, 308], path).not.toContain(response.status());
    }
  });

  test('robots.txt allows everything, names the sitemap and has no Host line', async ({ request }) => {
    const text = await (await request.get('/robots.txt')).text();
    expect(text).toContain('Allow: /');
    expect(text).toMatch(/^Sitemap: .+\/sitemap\.xml$/m);
    expect(text).not.toMatch(/^Host:/im);
  });

  test('the 404 says noindex', async ({ request }) => {
    for (const path of ['/xyz', '/bg/nope', '/old.html']) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(404);
      expect(await response.text(), path).toMatch(/<meta name="robots" content="noindex, follow"\/>/);
    }
  });

  test('security headers are sent', async ({ request }) => {
    const response = await request.get('/bg');
    const headers = response.headers();
    expect(headers['content-security-policy']).toContain("default-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['permissions-policy']).toContain('camera=()');
  });

  test('link previews, icons and the manifest are served', async ({ request }) => {
    for (const [path, type] of [
      ['/bg/og-image.jpg', 'image/jpeg'],
      ['/en/og-image.jpg', 'image/jpeg'],
      ['/icon', 'image/png'],
      ['/apple-icon', 'image/png'],
      ['/favicon.ico', 'image/x-icon'],
      ['/manifest.webmanifest', 'application/manifest+json'],
    ] as const) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect(response.headers()['content-type'], path).toContain(type);
    }
    const manifest = await (await request.get('/manifest.webmanifest')).json();
    for (const icon of manifest.icons as { src: string }[]) {
      const response = await request.get(icon.src);
      expect(response.status(), icon.src).toBe(200);
      expect(response.headers()['content-type'], icon.src).toContain('image/png');
    }
  });
});

for (const { path, lang, t } of pages) {
  test(`${path} renders its headline, title and language`, async ({ page }) => {
    await page.goto(path);
    await expect(page.locator('html')).toHaveAttribute('lang', lang);
    await expect(page).toHaveTitle(t.meta.title);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(t.hero.line1);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(t.hero.line2);
  });
}

test('the language link opens the other language and remembers it', async ({ page, context }) => {
  await page.goto('/bg');
  await hydrated(page);
  await page.locator('a.lang').click();
  await page.waitForURL('**/en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  const cookie = (await context.cookies()).find((c) => c.name === 'NEXT_LOCALE');
  expect(cookie?.value).toBe('en');
  // and `/` now follows the choice, whatever the browser's languages
  await page.goto('/');
  await expect(page).toHaveURL(/\/en$/);
});

test('the first pop greets: its bubble opens by itself once the guide is in view', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  const bubble = page.locator('#say-raspberry');
  await expect(bubble).toBeHidden(); // the hero fills the screen: the guide is out of view
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(bubble).toBeVisible();
  await expect(page.locator('.pops__btn').first()).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#say-live')).toHaveText(''); // nothing is announced
  // on screen: at most the foot of its list below the fold
  const box = (await bubble.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.y + 0.75 * box.height).toBeLessThanOrEqual(page.viewportSize()!.height);
});

test('a flavour pop opens its speech bubble, and Esc closes it', async ({ page }, info) => {
  await page.goto('/en');
  await hydrated(page);
  // the second pop, by its ball: the first may already be greeting (a click on an open pop closes it), its bubble over the
  // middle of the column next to it
  const pop = page.locator('.pops > li').nth(1);
  const ball = pop.locator('.pops__btn');
  const bubble = page.locator('#say-blueberry');
  await ball.scrollIntoViewIfNeeded();
  if (info.project.use.hasTouch) await ball.tap();
  else await ball.click();
  await expect(bubble).toBeVisible();
  await expect(bubble).toContainText(en.flavours.items.blueberry.hi);
  await expect(ball).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(bubble).toBeHidden();
  await expect(ball).toHaveAttribute('aria-expanded', 'false');
});

test('a flavour pop opens from the keyboard', async ({ page }, info) => {
  test.skip(!!info.project.use.hasTouch, 'no keyboard on the phone');
  await page.goto('/en');
  await hydrated(page);
  const ball = page.locator('.pops__btn').nth(1);
  await ball.focus();
  // Focusing scrolls the guide into view, and the first pop's greeting may open by itself once the page is still (a moment
  // later, on a slow machine possibly just as Enter lands, and opening one bubble closes another). Let the page settle first.
  await stillFor(page, 40);
  await page.keyboard.press('Enter');
  const bubble = page.locator('#say-blueberry');
  await expect(bubble).toBeVisible();
  // Tab goes on into the bubble, to its close button, which puts focus back on the ball
  await page.keyboard.press('Tab');
  await expect(bubble.locator('.say__x')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(bubble).toBeHidden();
  await expect(ball).toBeFocused();
});

/* -- Hints: a pop hops and types • • • now and then, until the visitor opens a bubble -- */

type Hint = { flavour: string; at: number; greeting: boolean; overGreeting: boolean; freshFit: string[]; freshAway: string[] };
type Notes = { hints: Hint[]; greetedAt: number | null };

/** Notes every hint as it shows (a little bubble that stays in place: the ones tried and taken back go in the same task), measured
    here rather than with the script's own sums: its pop, the time, whether the greeting was open, whether the hint (with its
    tail) lay over the greeting's bubble or its tail (their boxes as drawn: the bubbles appear without their grow-in here), and,
    of the other pops yet to have their say (hinted, or `greeted`), which had their ball off screen and which would have fitted
    then (ball on screen, little bubble on screen, over no line of words (its box less the empty 2px at its foot) and clear of
    the greeting). Also when the greeting
    opened. `random` stands in for Math.random, which only the hints use: a constant (0.9999 tries the pops in their order on
    the page), or null for a fixed pseudo-random sequence, so each run chooses as the last did. */
function noteHints({ greeted, random }: { greeted: string[]; random: number | null }) {
  const w = window as unknown as { notes: Notes };
  w.notes = { hints: [], greetedAt: null };
  let seed = 7;
  Math.random = random === null ? () => (seed = (seed * 16807) % 2147483647) / 2147483647 : () => random;
  type Box = { left: number; top: number; right: number; bottom: number };
  const box = (left: number, top: number, right: number, bottom: number): Box => ({ left, top, right, bottom });
  const meets = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
  const flavour = (li: Element) => li.querySelector('.pops__btn')!.getAttribute('aria-controls')!.slice(4);
  function place(p: HTMLElement) {
    p.style.animation = 'none'; // its place, not its pop-in
    const q = p.getBoundingClientRect();
    p.style.animation = '';
    return box(q.left, q.top, q.right, q.bottom + 16); // with its tail
  }
  addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll<HTMLElement>('.say').forEach((say) => (say.style.transition = 'none'));
  });
  document.addEventListener(
    'toggle',
    (e) => {
      if ((e.target as Element).id === 'say-raspberry' && (e as ToggleEvent).newState === 'open') w.notes.greetedAt ??= Date.now();
    },
    true,
  );
  new MutationObserver((records) => {
    for (const r of records)
      for (const n of r.addedNodes) {
        if (!(n instanceof HTMLElement) || !n.classList.contains('peep') || !n.isConnected) continue;
        const words: Box[] = [];
        const ink = document.createRange();
        document.querySelectorAll('.card h2, .card__intro, .pops h3, .pops p').forEach((el) => {
          ink.selectNodeContents(el);
          for (const l of ink.getClientRects()) words.push(box(l.left, l.top, l.right, l.bottom - 2)); // a line's box, less its empty foot
        });
        const greeting = document.querySelector('#say-raspberry:popover-open');
        const said: Box[] = [];
        if (greeting) {
          const g = greeting.getBoundingClientRect();
          const t = getComputedStyle(greeting, '::before'); // the tail
          const left = g.left + parseFloat(t.left);
          const top = g.top + parseFloat(t.top);
          said.push(box(g.left, g.top, g.right, g.bottom), box(left, top, left + parseFloat(t.width), top + parseFloat(t.height)));
        }
        const peep = place(n);
        const done = new Set([...greeted, ...w.notes.hints.map((h) => h.flavour)]);
        const fresh = Array.from(document.querySelectorAll('.pops > li')).filter((li) => li !== n.parentElement && !done.has(flavour(li)));
        const off = (li: Element) => {
          const r = li.querySelector('.pops__btn')!.getBoundingClientRect();
          return r.top < 0 || r.bottom > innerHeight;
        };
        const freshFit = fresh
          .filter((li) => {
            if (off(li)) return false;
            const p = n.cloneNode(true) as HTMLElement;
            li.appendChild(p);
            const q = place(p);
            p.remove();
            return q.top > 0 && ![...words, ...said].some((k) => meets(k, q));
          })
          .map(flavour);
        w.notes.hints.push({
          flavour: flavour(n.parentElement!),
          at: Date.now(),
          greeting: !!greeting,
          overGreeting: said.some((k) => meets(k, peep)),
          freshFit,
          freshAway: fresh.filter(off).map(flavour),
        });
      }
  }).observe(document, { childList: true, subtree: true });
}

const notes = (page: Page) => page.evaluate(() => (window as unknown as { notes: Notes }).notes);
const hintsSoFar = async (page: Page) => (await notes(page)).hints;
const showing = (page: Page) => page.locator('.peep:not(.out)');

/** Lets the hints' time pass (the page's clock jumps ahead, 7s at a time: the longest gap between two) until there are `n`, or
    `rounds` jumps have gone by. Where none fits on screen (a phone, where the guide is taller than the screen and the greeting
    covers much of it) the pops not yet hinted, but for `skip`, are scrolled to the middle of the screen in turn. */
async function hintsUntil(page: Page, n: number, skip: string[] = [], rounds = 16) {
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
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // the scroll is noted
  }
  return hints;
}

/** The rules every hint keeps, whatever the layout: never over the greeting or its tail, never the same pop twice running,
    never the greeted pop while greeting, and a pop that has had its say (hinted, or `greeted`) only when no new pop fitted
    and none was merely off screen */
function expectRules(hints: Hint[], greeted: string[]) {
  const flavours = hints.map((h) => h.flavour);
  hints.forEach((h, i) => {
    const what = `hint ${i + 1}, ${h.flavour}`;
    expect(h.overGreeting, `${what}: over the greeting`).toBe(false);
    if (i) expect(h.flavour, `${what}: twice running`).not.toBe(flavours[i - 1]);
    if (h.greeting) expect(greeted, `${what}: the greeted pop, while greeting`).not.toContain(h.flavour);
    if ([...greeted, ...flavours.slice(0, i)].includes(h.flavour)) {
      expect(h.freshFit, `${what}: again, while a new pop fitted`).toEqual([]);
      expect(h.freshAway, `${what}: again, while a new pop was only off screen`).toEqual([]);
    }
  });
}

async function toTheGuide(page: Page, { greet = true, random = null as number | null } = {}) {
  await page.clock.install();
  await page.addInitScript(noteHints, { greeted: greet ? ['raspberry'] : [], random });
  await page.goto('/en');
  await hydrated(page);
  // a press on the pops before the guide is in view (no click: nothing opens) means no greeting
  if (!greet) await page.locator('.pops').dispatchEvent('pointerdown');
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(page.locator('#say-raspberry')).toBeVisible({ visible: greet });
}

const chromiumOnly = 'timing and choice, the same script in every engine: Chromium (desktop, phone) is enough';

/* At 600px wide the greeting's bubble reaches across the next pops' columns, so where a hint may go is decided by it. */
test('hints wait 2.5s after the greeting opens, then play beside it: never over it or its tail, never from its pop', async ({ page }, info) => {
  test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
  if (!info.project.use.hasTouch) await page.setViewportSize({ width: 600, height: 900 });
  await toTheGuide(page);
  await page.clock.runFor(3000); // the clock's own timers, in turn: the first hint lands when it was due
  const { greetedAt, hints: first } = await notes(page);
  expect(first).toHaveLength(1);
  expect(first[0].greeting).toBe(true);
  expect(first[0].at - greetedAt!).toBeGreaterThanOrEqual(2400); // 2.5s after the greeting (noted a moment after it opened)
  const hints = await hintsUntil(page, 5, ['raspberry']);
  expect(hints).toHaveLength(5);
  expect(hints.filter((h) => h.greeting).length).toBeGreaterThan(1);
  expectRules(hints, ['raspberry']);
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBeNull(); // the greeting doesn't count
});

/* Five, then no more, by the rules. The pops are tried in their order on the page (random 0.9999), so the choice is the same every
   run: where a stand-in is needed while the greeting is open (on a desktop, where the middle pops' dots would meet the intro),
   the greeted pop is the first one tried. */
for (const greet of [true, false]) {
  test(`five hints, then no more: new pops first, never one twice running (${greet ? 'after a greeting' : 'without a greeting'})`, async ({
    page,
  }, info) => {
    test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
    await toTheGuide(page, { greet, random: 0.9999 });
    const hints = await hintsUntil(page, 5, greet ? ['raspberry'] : []);
    expect(hints).toHaveLength(5);
    expectRules(hints, greet ? ['raspberry'] : []);
    // a phone, scrolled down the guide, reaches the pops lower down rather than repeating the ones above
    if (info.project.use.hasTouch) expect(new Set(hints.map((h) => h.flavour)).size).toBe(5);
    // and that was all, however long the visitor stays
    await page.clock.fastForward(7000);
    await page.clock.fastForward(7000);
    expect(await hintsSoFar(page)).toHaveLength(5);
  });
}

test('the greeted pop, its greeting closed, hints only when no new pop fits', async ({ page }, info) => {
  test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
  await toTheGuide(page, { random: 0.9999 }); // in page order: the greeted pop is tried first
  const close = page.locator('#say-raspberry .say__x');
  if (info.project.use.hasTouch) await close.tap();
  else {
    await close.click();
    await page.mouse.move(1, 1); // off the pops, which only pause the hints
  }
  await expect(page.locator('#say-raspberry')).toBeHidden();
  const hints = await hintsUntil(page, 5, ['raspberry']);
  expect(hints).toHaveLength(5);
  expect(hints[0].flavour).not.toBe('raspberry');
  expectRules(hints, ['raspberry']);
});

test('while the greeting is open, the visitor at a pop or in the greeting ends a hint at once, and none starts', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, 'mouse and keyboard, the same script in every engine: desktop Chromium is enough');
  await toTheGuide(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  const greeting = page.locator('#say-raspberry');
  let count = 0;
  /** a hint showing, then `act`: it goes at once (its own end is 2.3s away on the paused clock) and none follows */
  async function ends(act: () => Promise<unknown>, undo: () => Promise<unknown>) {
    expect(await hintsUntil(page, ++count, ['raspberry'])).toHaveLength(count);
    await expect(showing(page)).toHaveCount(1);
    await act();
    await expect(showing(page)).toHaveCount(0);
    await page.clock.fastForward(7000);
    await page.clock.fastForward(7000);
    expect(await hintsSoFar(page)).toHaveLength(count);
    await expect(greeting).toBeVisible();
    await undo();
  }
  // the mouse over a pop
  await ends(
    () => page.locator('.pops > li').last().locator('h3').hover(),
    () => page.mouse.move(1, 1),
  );
  // the keyboard on a ball
  await ends(
    async () => {
      await page.locator('.pops__btn').nth(4).focus();
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement!.matches('.pops__btn:focus-visible'))).toBe(true);
    },
    () => page.evaluate(() => (document.activeElement as HTMLElement).blur()),
  );
  // the mouse resting on the greeting
  await ends(
    () => greeting.locator('.say__label').hover(),
    () => page.mouse.move(1, 1),
  );
  // focus in the greeting
  await ends(
    () => greeting.locator('.say__x').focus(),
    () => page.evaluate(() => (document.activeElement as HTMLElement).blur()),
  );
  // and once the visitor has gone, they go on
  expect(await hintsUntil(page, count + 1, ['raspberry'])).toHaveLength(count + 1);
});

test('on a 390px phone the second pop hints: its dots are clear of the intro\'s words', async ({ page }, info) => {
  test.skip(!info.project.use.hasTouch, 'a phone\'s layout');
  await page.setViewportSize({ width: 390, height: 844 });
  await toTheGuide(page, { random: 0.9999 }); // in page order: the second pop is the first tried after the greeted one
  const hints = await hintsUntil(page, 1, ['raspberry']);
  expect(hints[0]?.flavour).toBe('blueberry');
});

test('a bubble the visitor opens ends the hints for good', async ({ page }, info) => {
  test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
  await toTheGuide(page);
  expect(await hintsUntil(page, 1, ['raspberry'])).toHaveLength(1);
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBeNull();
  const ball = page.locator('.pops > li').nth(1).locator('.pops__btn');
  await ball.scrollIntoViewIfNeeded();
  if (info.project.use.hasTouch) await ball.tap();
  else await ball.click();
  await expect(page.locator('#say-blueberry')).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBe('1');
  await page.clock.fastForward(7000);
  await expect(page.locator('.peep')).toHaveCount(0);
  await page.keyboard.press('Escape');
  if (!info.project.use.hasTouch) await page.mouse.move(1, 1); // off the pops, which only pause the hints
  await page.clock.fastForward(7000);
  await page.clock.fastForward(7000);
  expect(await hintsSoFar(page)).toHaveLength(1);
  // and on the next visit none at all
  await page.reload();
  await hydrated(page);
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await page.clock.fastForward(7000);
  await page.clock.fastForward(7000);
  expect(await hintsSoFar(page)).toEqual([]);
});

/* -- The hero's one button -- */

for (const { path, t } of pages) {
  test(`${path}: the hero has one call to action, down to the flavours`, async ({ page }) => {
    await page.goto(path);
    const links = page.locator('.hero a');
    await expect(links).toHaveCount(1);
    await expect(links).toHaveText(t.hero.cta);
    await expect(links).toHaveAttribute('href', '#flavours');
    await expect(links).toHaveClass(/\bbtn\b/);
    await hydrated(page);
    await links.click();
    await expect(page).toHaveURL(new RegExp(`${path}#flavours$`));
    await expect(page.locator('#flavours-title')).toBeInViewport();
  });
}

test('without scripts the hero still goes to the flavours', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/en');
  await page.locator('.hero a.btn').click();
  await expect(page.locator('#flavours-title')).toBeInViewport();
  await context.close();
});

/* -- The craft section: the pop that opens with the scroll (components/PageEffects.tsx craft, "3. Craft" in app/globals.css) -- */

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

const craft = {
  figure: '.craft__fig',
  lid: '.craft__lid',
  words: '.craft__parts p',
};

/** --p as the script last wrote it on the craft figure, a frame from now ('' while it has not taken over) */
async function craftP(page: Page) {
  return page.locator(craft.figure).evaluate(
    (el) => new Promise<string>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(el.style.getPropertyValue('--p'))))),
  );
}

/** Scrolls so the craft figure's top edge is `below` screens down from the top of the screen: 1 is just under the fold */
async function craftAt(page: Page, below: number) {
  await page.locator(craft.figure).evaluate((el, below) => {
    // its place on the page as it rests, not pinned: read at the top of the page, where nothing is pinned (in one task, so the
    // page is never drawn there), and whatever the scroll reveal is doing to its box
    scrollTo(0, 0);
    let top = 0;
    for (let box: HTMLElement | null = el as HTMLElement; box; box = box.offsetParent as HTMLElement | null) top += box.offsetTop;
    scrollTo(0, top - below * innerHeight);
  }, below);
}

/** Scrolls the craft figure up from the fold, a hundredth of the screen at a time, until --p has reached `target`; returns --p */
async function craftUntil(page: Page, target: number) {
  await craftAt(page, 1);
  // in the page, so a slow browser is not also paying a round trip for each step: a hundredth of the screen at a time, two
  // frames each (as a scroll would let --p follow), until --p has reached the target
  return page.locator(craft.figure).evaluate(
    (el, target) =>
      new Promise<number>((resolve) => {
        let steps = 0;
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        const step = async () => {
          const p = Number((el as HTMLElement).style.getPropertyValue('--p'));
          if (p >= target || steps++ > 200) return resolve(p);
          scrollBy(0, innerHeight / 100);
          await frame();
          step();
        };
        frame().then(step);
      }),
    target,
  );
}

/** --p once it has stopped changing (it eases to its place over a few frames) */
async function craftRest(page: Page) {
  let last = NaN;
  await expect
    .poll(async () => {
      const p = Number(await craftP(page));
      const still = p === last;
      last = p;
      return still;
    })
    .toBe(true);
  return last;
}

/** The craft section where a link to it lands: the visitor is fully scrolled into it */
async function toCraft(page: Page) {
  await page.locator('#craft').evaluate((el) => el.scrollIntoView());
}

/** The open pop with its three callouts, all there to read, and nothing of the whole pop over it */
async function craftIsOpen(page: Page) {
  for (const box of ['.craft__pop', '.craft__parts', '.craft__open']) await expect(page.locator(box)).toHaveCSS('opacity', '1');
  for (const words of await page.locator(craft.words).all()) {
    await expect(words).toBeVisible();
    await expect(words).toHaveCSS('opacity', '1');
  }
  if (await page.locator(craft.lid).count()) await expect(page.locator(craft.lid)).toHaveCSS('opacity', '0');
}

/** Exactly as served: open, and the script has left nothing of its own on the figure */
async function craftIsServed(page: Page) {
  await expect(page.locator(craft.lid)).toHaveCount(0);
  await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  await expect(page.locator(craft.figure)).not.toHaveClass(/loading/);
  expect(await craftP(page)).toBe('');
  await craftIsOpen(page);
}

test('the craft pop follows the scroll: closed as it comes on screen, open once the visitor is in the section, and back', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  const lid = page.locator(craft.lid);
  const closed = async () => {
    await expect.poll(() => craftP(page)).toBe('0.0000');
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

  await toCraft(page); // where a link to the section lands
  await expect.poll(() => craftP(page)).toBe('1.0000');
  await craftIsOpen(page);

  await craftAt(page, 1); // and back up: it closes again
  await closed();
});

test.describe('on a 1440 by 900 screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the craft figure is complete in the middle of the screen, its top label clear of the edge', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await toCraft(page); // where a link lands: the end of the pinned stretch
    await expect.poll(() => craftP(page)).toBe('1.0000');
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

test('a page opened at #craft shows the open pop at once', async ({ page }) => {
  // every value of --p the script writes, and whether the figure was ever made to wait
  await page.addInitScript(() => {
    addEventListener('DOMContentLoaded', () => {
      const figure = document.querySelector<HTMLElement>('.craft__fig')!;
      const seen = new Set<string>();
      new MutationObserver(() => {
        seen.add(figure.classList.contains('loading') ? 'loading' : figure.style.getPropertyValue('--p'));
        document.documentElement.dataset.craftSeen = [...seen].join(' ');
      }).observe(figure, { attributes: true });
    });
  });
  await page.goto('/en#craft');
  await hydrated(page);
  await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
  await expect.poll(() => craftP(page)).toBe('1.0000'); // taken over where it is: open
  await craftIsOpen(page);
  await expect(page.locator('html')).toHaveAttribute('data-craft-seen', /^(?: ?(?:1\.0000)?)+$/); // never closed, never hidden
});

test('a phone toolbar sliding away inside the pinned stretch scrolls nothing and moves nothing', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'a faked toolbar resize, the same script in every engine: Chromium (desktop, phone) is enough');
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('0.0000');
  await toCraft(page);
  await page.evaluate(() => scrollBy(0, -0.25 * innerHeight)); // in the middle of the opening, the figure pinned
  const before = await craftRest(page);
  expect(before).toBeGreaterThan(0.2);
  expect(before).toBeLessThan(0.95);
  // What a toolbar does: the window grows by its height (innerHeight, and a resize event), the small viewport (100svh), which
  // the stretch is measured against, stays as it was. Every scroll the page's own scripts ask for meanwhile is counted.
  const at = await page.evaluate(() => {
    const calls = { n: 0 };
    for (const name of ['scrollTo', 'scrollBy', 'scroll'] as const) {
      const real = window[name].bind(window) as (...args: unknown[]) => void;
      (window as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => {
        calls.n++;
        real(...args);
      };
    }
    (window as unknown as { scrollCalls: { n: number } }).scrollCalls = calls;
    const height = innerHeight + 70;
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => height });
    dispatchEvent(new Event('resize'));
    return scrollY;
  });
  expect(Math.abs((await craftRest(page)) - before)).toBeLessThan(0.01);
  expect(await stillFor(page, 10)).toBe(Math.round(at)); // the page where it was,
  expect(await page.evaluate(() => (window as unknown as { scrollCalls: { n: number } }).scrollCalls.n)).toBe(0); // and no scroll asked for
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
    await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('0.0000'); // and the scrub is on when the visitor gets there
    await toCraft(page);
    await expect.poll(() => craftP(page)).toBe('1.0000');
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
  await toCraft(page); // and when it is scrolled back to
  await expect.poll(() => craftP(page)).toBe('1.0000');
  await craftIsOpen(page);
});

test('the craft figure stands still in the middle of the screen while the pop opens, and lets go after it', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'the pin\'s geometry walk: Chromium (desktop, phone); the engines\' sticky pin is covered by the scroll and landing tests');
  await page.goto('/en');
  await hydrated(page);
  await expect(page.locator('.craft')).toHaveClass(/craft--pin/);
  await craftAt(page, 1);
  await expect.poll(() => craftP(page)).toBe('0.0000');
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

test('a reload part of the way through the pinned stretch stays where it was', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('0.0000'); // the pictures in
  await toCraft(page);
  await page.evaluate(() => scrollBy(0, -0.3 * innerHeight)); // in the middle of the opening, the figure pinned
  const before = await craftRest(page);
  const at = await stillFor(page, 10);
  const figure = (await page.locator(craft.figure).boundingBox())!;
  await page.reload();
  await hydrated(page);
  // where it was, and staying there (the same for a quarter of a second, well after the page has started)
  await expect.poll(() => page.evaluate(() => Math.round(scrollY)), { timeout: 8000 }).toBe(at);
  expect(await stillFor(page, 15)).toBe(at);
  const after = (await page.locator(craft.figure).boundingBox())!;
  expect(Math.abs(after.y - figure.y)).toBeLessThan(4); // the figure where it stood
  await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
  // --p: as it was, or (its pictures in only after the figure was on screen) the pop as served, open, which the script never
  // closes by itself
  const p = await craftP(page);
  expect(p === '' || Math.abs(Number(p) - before) < 0.15).toBe(true);
});

/** The scroll position once it has not changed for `frames` frames running (or, a page that never comes to rest, where it is
    after five seconds: the assertion that follows then says what is wrong, rather than a test timeout) */
function stillFor(page: Page, frames: number) {
  return page.evaluate(
    (frames) =>
      new Promise<number>((resolve) => {
        let last = -1;
        let same = 0;
        const began = performance.now();
        const tick = () => {
          same = scrollY === last ? same + 1 : 0;
          last = scrollY;
          if (same >= frames || performance.now() - began > 5000) resolve(Math.round(scrollY));
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    frames,
  );
}

for (const how of ['opened', 'reloaded'] as const) {
  test(`a page ${how} at #how shows How to order`, async ({ page }) => {
    if (how === 'opened') await page.goto('/en#how');
    else {
      await page.goto('/en');
      await hydrated(page);
      await page.locator('.nav__actions a[href="#how"]').evaluate((a: HTMLAnchorElement) => a.click());
      await expect(page.locator('#how-title')).toBeInViewport();
      await stillFor(page, 15); // the glide over
      await page.reload();
    }
    await hydrated(page);
    await stillFor(page, 15);
    await expect(page.locator('#how-title')).toBeInViewport();
    // at the top of the screen, where a link lands it
    await expect.poll(() => page.locator('#how').evaluate((el) => Math.abs(el.getBoundingClientRect().top))).toBeLessThan(80);
  });
}

test.describe('on a 390 by 844 phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('a page opened at #order lands on the call section, and stays', async ({ page }) => {
    await page.goto('/en#order');
    await hydrated(page);
    const off = () =>
      page.locator('#order').evaluate((el) => Math.abs(Math.round(el.getBoundingClientRect().top - parseFloat(getComputedStyle(el).scrollMarginTop))));
    await expect.poll(off, { timeout: 8000 }).toBeLessThan(2);
    await page.evaluate(() => document.fonts.ready);
    await stillFor(page, 15);
    expect(await off()).toBeLessThan(2);
  });

  test('a link to the craft section lands where the pop has opened, with nothing of How to order on screen', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'viewport arithmetic at one phone size: Chromium (desktop, phone) is enough');
    await page.goto('/en#craft');
    await hydrated(page);
    await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('1.0000');
    await stillFor(page, 15);
    await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
    const howTop = await page.locator('#how').evaluate((el) => el.getBoundingClientRect().top);
    expect(howTop).toBeGreaterThan(844);
  });
});

test('a new window height part of the way through the pinned stretch keeps the visitor as far through it, the figure centred', async ({
  page,
}) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'a resize\'s arithmetic, the same script in every engine: Chromium (desktop, phone) is enough; rotation is covered on the engines');
  // A real resize: the small viewport (100svh) changes with it, unlike a phone's toolbar ("a phone toolbar sliding away inside
  // the pinned stretch", above, leaves 100svh as it was, and so the page where it is)
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en');
  await hydrated(page);
  await craftAt(page, 1);
  await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('0.0000');
  await toCraft(page);
  await page.evaluate(() => scrollBy(0, -0.25 * innerHeight)); // in the middle of the opening
  const before = await craftRest(page);
  for (const height of [784, 904, 844]) {
    await page.setViewportSize({ width: 390, height });
    expect(Math.abs((await craftRest(page)) - before), `at ${height}px tall`).toBeLessThan(0.05);
    const box = (await page.locator(craft.figure).boundingBox())!;
    expect(box.y, `at ${height}px tall`).toBeGreaterThanOrEqual(0);
    expect(Math.abs(box.y + box.height / 2 - height / 2), `at ${height}px tall`).toBeLessThan(0.2 * height);
  }
});

test('a new window part of the way through the pinned stretch keeps the visitor as far through it', async ({ page }) => {
  for (const [from, to] of [
    [{ width: 390, height: 844 }, { width: 844, height: 390 }],
    [{ width: 844, height: 390 }, { width: 390, height: 844 }],
  ] as const) {
    await page.setViewportSize(from);
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 1);
    await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('0.0000');
    await toCraft(page); // the landing: the pop open, part of the way through the stretch
    await expect.poll(() => craftP(page)).toBe('1.0000');
    // back a little, to the middle of the opening: well inside the stretch
    await page.evaluate(() => scrollBy(0, -0.25 * innerHeight));
    const before = await craftRest(page);
    expect(before).toBeGreaterThan(0.2);
    expect(before).toBeLessThan(0.95);
    await page.setViewportSize(to);
    const after = await craftRest(page);
    expect(Math.abs(after - before), `${from.width}x${from.height} to ${to.width}x${to.height}`).toBeLessThan(0.15);
    await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.6 });
  }
});

test.describe('the craft figure is as served', () => {
  test.use({ serviceWorkers: 'block' }); // or the worker would answer for the pictures these tests hold back

  for (const [name, files, how] of [
    ['the whole pop fails', 'whole', 'abort'],
    ['the whole pop never arrives', 'whole', 'stall'],
    ['its own picture fails', 'open', 'abort'],
    ['its own picture never arrives', 'open', 'stall'],
  ] as const) {
    test(`when ${name}`, async ({ page }) => {
      await page.route(`**/img/pop-09-craft-${files}-*`, (route) => (how === 'abort' ? route.abort() : new Promise(() => {})));
      await page.goto('/en');
      await hydrated(page);
      await toCraft(page);
      const figure = (await page.locator(craft.figure).boundingBox())!;
      await expect(page.locator(craft.lid)).toHaveCount(0, { timeout: 8000 }); // on screen, the pictures have 3s
      await craftIsServed(page);
      // let go of where it stood: the page moved only as much as keeps the figure where it was on screen
      const after = (await page.locator(craft.figure).boundingBox())!;
      expect(Math.abs(after.y - figure.y)).toBeLessThan(4);
      await page.unrouteAll({ behavior: 'ignoreErrors' });
    });
  }

  test('when the whole pop is slow: open as served meanwhile, then the scrub takes over', async ({ page }) => {
    // the whole pop held back until the figure has been seen open (when it is asked for depends on the page's load and the
    // screen; held, its arrival is the test's to decide), then let through inside the 3s the pictures are given
    const held: (() => void)[] = [];
    await page.route('**/img/pop-09-craft-whole-*', (route) => new Promise<void>((resolve) => held.push(() => resolve(route.continue()))));
    await page.goto('/en');
    await hydrated(page);
    await toCraft(page);
    await expect(page.locator(craft.figure)).not.toHaveClass(/loading/, { timeout: 1500 }); // its own picture is in: shown
    expect(await craftP(page)).toBe('');
    await craftIsOpen(page);
    await expect.poll(() => held.length).toBeGreaterThan(0);
    held.forEach((release) => release());
    await expect.poll(() => craftP(page), { timeout: 8000 }).toBe('1.0000'); // the lid has arrived
    await craftIsOpen(page);
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('a pop that is already showing open is never closed by the script: the scroll takes it over where that shows nothing', async ({ page }) => {
    // the whole pop late, as on a slow connection (or after a reload part of the way in, which takes the same path)
    await page.route('**/img/pop-09-craft-whole-*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 0.45); // part of the way in: the scroll alone would have the lid half off
    const lid = page.locator(craft.lid);
    // the whole pop has arrived and the script is listening (the lid is on its own layer while it does)
    await expect.poll(() => lid.evaluate((el: HTMLElement) => el.style.willChange), { timeout: 8000 }).not.toBe('');
    expect(await craftP(page)).toBe(''); // and still nothing is written: as served,
    await craftIsOpen(page); // open, the lid nowhere to be seen
    await toCraft(page); // on to where it is open anyway: taken over there,
    await expect.poll(() => craftP(page)).toBe('1.0000');
    await craftAt(page, 1); // and from then on it follows the scroll
    await expect.poll(() => craftP(page)).toBe('0.0000');
    await page.unrouteAll({ behavior: 'ignoreErrors' });
  });

  test('with reduced motion: static and open, nothing added, nothing hidden', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce', serviceWorkers: 'block' });
    const page = await context.newPage();
    await page.goto('/en');
    await hydrated(page);
    await craftIsServed(page); // while it is still below the fold
    await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/); // nothing pinned: the page scrolls as it always did
    await craftAt(page, 0.7);
    await craftIsServed(page); // and part of the way in
    await context.close();
  });

  test('when reduced motion is switched on part of the way in', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await craftAt(page, 1);
    await expect.poll(() => craftP(page)).toBe('0.0000');
    await craftUntil(page, 0.15);
    await toCraft(page); // part of the way through the pinned stretch
    const figure = (await page.locator(craft.figure).boundingBox())!;
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await craftIsServed(page);
    const after = (await page.locator(craft.figure).boundingBox())!;
    expect(Math.abs(after.y - figure.y)).toBeLessThan(4); // unpinned where it stood, no jump
    // and nothing inside the figure is still moving (the figure's own rise belongs to the scroll reveal)
    const moving = () =>
      page.locator(craft.figure).evaluate((el) => el.getAnimations({ subtree: true }).filter((a) => (a.effect as KeyframeEffect | null)?.target !== el).length);
    await expect.poll(moving).toBe(0);
  });

  test('without scripts: one picture, three callouts', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/bg');
    await page.locator(craft.figure).scrollIntoViewIfNeeded();
    await expect(page.locator('.craft__pop img')).toHaveCount(1); // the whole pop is the script's
    await expect(page.locator(craft.figure)).not.toHaveClass(/loading/);
    await expect(page.locator(craft.figure)).not.toHaveAttribute('style', /--p/);
    for (const words of await page.locator(craft.words).all()) {
      await expect(words).toBeVisible();
      await expect(words).toHaveCSS('opacity', '1');
    }
    await context.close();
  });
});

test('with reduced motion nothing is hidden for a scroll reveal and the hero does not move', async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/en');
  await hydrated(page);
  await page.mouse.wheel(0, 20_000);
  await expect(page.locator('.wait')).toHaveCount(0);
  const animation = await page.locator('h1 span').first().evaluate((el) => getComputedStyle(el).animationName);
  expect(animation).toBe('none');
  await context.close();
});

test('no console errors or CSP violations on any page', async ({ page }) => {
  const problems = await watch(page);
  // images still loading: going on to the next page would cut them off, which Firefox reports from the service worker as an error
  const loading = new Set<Request>();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') loading.add(request);
  });
  page.on('requestfinished', (request) => loading.delete(request));
  page.on('requestfailed', (request) => loading.delete(request));
  for (const [path, status] of documents) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(status);
    await page.waitForLoadState('networkidle');
    // scroll through, so the lazy images and the effects below the fold load too. The second networkidle above would return at
    // once (the page reached it already), so wait for the end of the page and for the images the scroll asked for.
    await page.mouse.wheel(0, 20_000);
    await expect
      .poll(() =>
        page.evaluate(() => {
          const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
          const inView = [...document.images].filter((img) => {
            const box = img.getBoundingClientRect();
            return box.bottom > 0 && box.top < innerHeight && box.width > 0;
          });
          return end && inView.every((img) => img.complete);
        }),
      )
      .toBe(true);
    await expect.poll(() => loading.size).toBe(0);
  }
  expect(problems).toEqual([]);
});

test('the service worker registers and installs under the CSP', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Chromium is enough to check registration');
  const problems = await watch(page);
  await page.goto('/en');
  const state = await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready;
    return { active: registration.active?.state, script: registration.active?.scriptURL };
  });
  expect(state.script).toMatch(/\/sw\.js\?v=/);
  expect(['activating', 'activated']).toContain(state.active);
  expect(problems).toEqual([]);
});

test('an unknown path is a 404', async ({ page }) => {
  const response = await page.goto('/xyz');
  expect(response?.status()).toBe(404);
});
