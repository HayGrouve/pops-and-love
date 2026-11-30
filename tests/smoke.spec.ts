import { expect, test, type Locator, type Page, type Request } from '@playwright/test';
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

type Box = { left: number; top: number; right: number; bottom: number };
type Hint = {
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
type Notes = { hints: Hint[]; greetedAt: number | null; tries: number[]; random?: number; hidden?: boolean };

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

const notes = (page: Page) => page.evaluate(() => (window as unknown as { notes: Notes }).notes);
const hintsSoFar = async (page: Page) => (await notes(page)).hints;
const showing = (page: Page) => page.locator('.peep:not(.out):not([data-probe])');
const gap = (a: Box, b: Box) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);

/** The checker: rules (a) to (g) on every hint. `greeted`: the pop the greeting opened, if it did. */
function expectRules(hints: Hint[], greeted: string[]) {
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
    await page.waitForTimeout(50); // the scroll event comes with the next frame (real time: the page's clock may be paused)
  }
  return hints;
}

/** The page's clock jumps ahead `rounds` times, 7s each, with no scrolling */
async function jumps(page: Page, rounds: number) {
  for (let i = 0; i < rounds; i++) await page.clock.fastForward(7000);
  return hintsSoFar(page);
}

/** The pops have risen in (the scroll reveal's transition, which runs on real time whatever the page's clock): until then
    every box in the guide is a little lower than where it comes to rest */
async function risen(page: Page) {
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
async function scrollTopTo(page: Page, target: Locator, y: number) {
  for (let i = 0; i < 2; i++) {
    await target.evaluate((el, y) => scrollBy(0, el.getBoundingClientRect().top - y), y);
    await page.waitForTimeout(50); // the scroll event comes with the next frame (real time: the page's clock may be paused)
    await risen(page);
  }
}

async function toTheGuide(page: Page, { greet = true, random = null as number | null, scroll = true } = {}) {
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
const probeWithTail = (page: Page, flavour: string) =>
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
const probe = async (page: Page, flavour: string) => (await probeWithTail(page, flavour))[0];

const chromiumOnly = 'timing and choice, the same script in every engine: Chromium (desktop, phone) is enough';
const desktopChromium = 'mouse, keyboard or one desktop layout, the same script in every engine: desktop Chromium is enough';

/* At 600px wide the greeting's bubble reaches across the next pops' columns: their dots would sit just under it. */
test('hints wait 2.5s after the greeting opens, then play beside it: never over it or its tail, never from its pop', async ({ page }, info) => {
  test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
  if (!info.project.use.hasTouch) await page.setViewportSize({ width: 600, height: 900 });
  await toTheGuide(page);
  await page.clock.runFor(3000); // the clock's own timers, in turn: the first hint lands when it was due
  const { greetedAt, hints: first } = await notes(page);
  expect(first).toHaveLength(1);
  expect(first[0].greeting).toBe(true);
  expect(first[0].at - greetedAt!).toBeGreaterThanOrEqual(2400);
  const hints = await hintsUntil(page, 5, ['raspberry']);
  expectRules(hints, ['raspberry']);
  expect(await page.evaluate(() => localStorage.getItem('pops-talked'))).toBeNull(); // the greeting doesn't count
});

/* Five, then no more. The pops are tried in their order on the page (random 0.9999), so where a stand-in is needed while the
   greeting is open, the greeted pop is the first one tried. A desktop reaches five (three pops fit, and stand in); on a phone
   only two pops' dots clear the words above them, and a stand-in never comes while a new pop is off screen, as two always are. */
for (const greet of [true, false]) {
  test(`five hints, then no more: new pops first, never one twice running (${greet ? 'after a greeting' : 'without a greeting'})`, async ({
    page,
  }, info) => {
    test.skip(!/chromium|mobile/.test(info.project.name), chromiumOnly);
    await toTheGuide(page, { greet, random: 0.9999 });
    const hints = await hintsUntil(page, 5, greet ? ['raspberry'] : []);
    if (!info.project.use.hasTouch) expect(hints).toHaveLength(5);
    expect(hints.length).toBeGreaterThan(0);
    expectRules(hints, greet ? ['raspberry'] : []);
    expect(await jumps(page, 2)).toHaveLength(hints.length); // and that was all, however long the visitor stays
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
  expect(hints.length).toBeGreaterThan(0);
  expectRules(hints, ['raspberry']);
});

test('the greeting\'s tail is kept clear, wherever it is drawn', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // No layout puts a pop's dots near the tail (it hangs under the greeted ball, and the bubble is under it), so it is drawn
  // here as a long one standing 5px to the right of the second pop's dots, clear of the bubble; tried in page order, that pop
  // comes first.
  await toTheGuide(page, { random: 0.9999 });
  const dots = await probe(page, 'blueberry');
  await page.locator('#say-raspberry').evaluate((say, dots) => {
    const x = parseFloat(say.style.left);
    const y = parseFloat(say.style.top);
    say.dataset.lean = 'r';
    say.style.setProperty('--tail', dots.right + 5 - x + 'px');
    say.style.setProperty('--reach', y - dots.top + 'px');
  }, dots);
  const hints = await hintsUntil(page, 2, ['raspberry']);
  expect(hints).toHaveLength(2);
  expectRules(hints, ['raspberry']);
});

test('a short last line leaves room beside it', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // The intro as two lines: a long one above the fourth pop's dots, 8px clear of them, and a short one beside them, far to the
  // left. The intro's box as a whole comes within 8px of the dots; its lines don't.
  await toTheGuide(page, { greet: false, random: 0.9999 });
  const intro = page.locator('.card__intro');
  await intro.evaluate((el) => {
    el.textContent = 'Mix them however you like, in boxes of six to twenty-four.\nGo on.';
    el.style.cssText = 'position:relative;white-space:pre;text-align:left;width:max-content;margin-inline:auto';
  });
  const dots = await probe(page, 'strawberry'); // with the intro two lines tall: the pops below have moved down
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
  expect(hints.find((h) => h.flavour === 'strawberry')?.spot).toBe(''); // over its ball, beside the short line (not on a shoulder)
});

test('a pop\'s dots keep their tail clear of the words too', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // Nothing on the page sits just under a pop's dots, beside their tail, so the intro is moved there as one short line: under
  // the first pop's dots, 10px below their box, across their tail. Tried in page order, that pop comes first.
  await toTheGuide(page, { greet: false, random: 0.9999 });
  const intro = page.locator('.card__intro');
  await intro.evaluate((el) => {
    el.textContent = 'Go on.';
    el.style.cssText = 'position:relative;white-space:pre;width:max-content;margin-inline:auto';
  });
  const [dots, tail] = await probeWithTail(page, 'raspberry');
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

test('no pop hints more than twice: with two that fit, four hints and then none', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // At 940px wide (the six in a row, at their smallest), beside the greeting, only two pops' dots fit anywhere (the others meet
  // the intro, the greeting or a neighbour's ball, over the ball and on both shoulders), all on screen, so they stand in for
  // each other.
  await page.setViewportSize({ width: 940, height: 768 });
  // In page order the two hint in turn; then, with 0.5, the pops are tried in the order 1 6 2 5 3 4: the last of the two first.
  await toTheGuide(page, { random: 0.9999 });
  expect(await jumps(page, 2)).toHaveLength(2);
  await page.evaluate(() => ((window as unknown as { notes: Notes }).notes.random = 0.5));
  const hints = await jumps(page, 8);
  expectRules(hints, ['raspberry']);
  const counts = hints.map((h) => hints.filter((o) => o.flavour === h.flavour).length);
  expect(Math.max(...counts)).toBe(2); // the fixture is as meant: a pop did come again
});

test('a new pop above the top of the screen is waited for; misses back off from the third, and afresh once back in view', async ({ page }, info) => {
  test.skip(!info.project.use.hasTouch || !/mobile/.test(info.project.name), 'a phone\'s layout, where the guide is taller than the screen');
  // Tried in page order. First the second row's balls at the very top of the screen, their dots above it: they don't fit, and
  // a pop lower down hints. Then the second row a little lower, its dots on screen: they hint, and the first row, wholly above
  // the screen, is only off screen, so none of those that have hinted comes again.
  await toTheGuide(page, { greet: false, random: 0.9999, scroll: false });
  const ball = page.locator('.pops__btn[aria-controls="say-strawberry"]');
  await scrollTopTo(page, ball, 5);
  expect((await jumps(page, 3)).length).toBeGreaterThan(0);
  await scrollTopTo(page, ball, 70);
  for (let i = 0; i < 6; i++) await page.clock.runFor(7000); // the page's own timers, each when due
  const hints = await hintsSoFar(page);
  expectRules(hints, []);
  expect(hints.map((h) => h.flavour)).toContain('strawberry');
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
    test(`a phone scrolled through reaches five different pops, on their shoulders where need be (${width}px, random ${random ?? 'sequence'})`, async ({
      page,
    }, info) => {
      test.skip(!info.project.use.hasTouch || !/mobile/.test(info.project.name), 'a phone\'s layout');
      await page.setViewportSize({ width, height: 844 });
      await toTheGuide(page, { random });
      let hints = await hintsSoFar(page);
      for (let i = 0; i < 16 && hints.length < 5; i++) {
        hints = await jumps(page, 1); // one look, at most one hint, per stop
        await page.evaluate(() => scrollBy(0, 120));
        await page.waitForTimeout(50); // the scroll event comes with the next frame
      }
      expectRules(hints, ['raspberry']);
      expect(new Set(hints.map((h) => h.flavour)).size).toBe(5);
      expect(hints.filter((h) => h.spot).length).toBeGreaterThan(0);
    });
  }

test('without a greeting, the first hint comes 1.2s after the guide is in view', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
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

test('a scroll lets a showing hint ride along with its pop, and holds the next for 0.8s', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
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

test('the guide leaving the screen ends a showing hint; a hidden tab has none', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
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

test('a new pop\'s dots 10px from the greeting are ruled out: it keeps 12px', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // The greeting's bubble moved up to end 10px above the second pop's dots (its tail points up, away from them); in page order
  // that pop is the first new one tried.
  await toTheGuide(page, { random: 0.9999 });
  const dots = await probe(page, 'blueberry');
  const greeting = page.locator('#say-raspberry');
  await greeting.evaluate((say: HTMLElement, dots) => (say.style.top = dots.top - 10 - say.offsetHeight + 'px'), dots);
  const g = (await greeting.boundingBox())!;
  expect(gap(dots, { left: g.x, top: g.y, right: g.x + g.width, bottom: g.y + g.height })).toBeCloseTo(10, 0); // as meant
  const hints = await jumps(page, 2);
  expect(hints.length).toBeGreaterThan(0);
  expectRules(hints, ['raspberry']);
});

test('a shoulder that would run off the right edge of the screen is ruled out', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // No layout puts the last pop near the right edge, so the row is moved right (translate: nothing else moves) until its ball
  // is 10px from it, and the greeting's bubble is moved to stand 13px left of its right shoulder, over its other two spots.
  await toTheGuide(page, { random: 0.9999 });
  const lemon = page.locator('.pops > li').last();
  await page.locator('.pops').evaluate((pops) => {
    const b = pops.lastElementChild!.querySelector('.pops__btn')!.getBoundingClientRect();
    pops.style.translate = document.documentElement.clientWidth - 10 - b.right + 'px 0';
  });
  const spots = await lemon.evaluate((li) =>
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
  await page.locator('#say-raspberry').evaluate((say: HTMLElement, [over, left, right]) => {
    say.style.left = right.left - 13 - say.offsetWidth + 'px';
    say.style.top = Math.min(over.top, left.top) - 20 + 'px';
  }, spots);
  const hints = await jumps(page, 8);
  expectRules(hints, ['raspberry']);
  expect(hints.map((h) => h.flavour)).not.toContain('lemon');
});

test('the greeting opening ends a hint that is showing', async ({ page }, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  // The guide in view with the first ball low on the screen: no room for the greeting under it, so a hint plays first. Then
  // the page scrolls up and the greeting opens.
  await toTheGuide(page, { random: 0.9999, scroll: false });
  await scrollTopTo(page, page.locator('.pops__btn').first(), 430);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  expect(await hintsUntil(page, 1, ['raspberry'], 3)).toHaveLength(1);
  await expect(page.locator('#say-raspberry')).toBeHidden();
  await expect(showing(page)).toHaveCount(1);
  await page.evaluate(() => scrollBy(0, 200));
  await page.waitForTimeout(50); // the scroll event comes with the next frame
  await page.clock.runFor(600); // still for 0.45s: the greeting opens
  await expect(page.locator('#say-raspberry')).toBeVisible();
  await expect(showing(page)).toHaveCount(0);
});

test('while the greeting is open, the visitor at a pop or in the greeting ends a hint at once, and none starts till 2.5s after', async ({
  page,
}, info) => {
  test.skip(!/chromium/.test(info.project.name) || !!info.project.use.hasTouch, desktopChromium);
  await toTheGuide(page);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500)); // from here on, time passes only when the test says
  const greeting = page.locator('#say-raspberry');
  /** a hint showing, then `act`: it goes at once (its own end is 2.3s away on the paused clock) and none follows; then `undo` */
  async function ends(act: () => Promise<unknown>, undo: () => Promise<unknown>, mouse: boolean) {
    const count = (await hintsSoFar(page)).length + ((await showing(page).count()) ? 0 : 1);
    expect(await hintsUntil(page, count, ['raspberry'])).toHaveLength(count);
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
  await ends(() => pointAt(greeting.locator('.say__label')), () => page.mouse.move(1, 1), true);
  await ends(() => greeting.locator('.say__x').focus(), blur, false);
  expectRules(await hintsSoFar(page), ['raspberry']);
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
  // the lid gone, or there and fully out (in one read: the pin letting go at rest takes the lid away at any moment)
  await expect
    .poll(() =>
      page.evaluate((selector) => {
        const lid = document.querySelector(selector);
        return !lid || getComputedStyle(lid).opacity === '0';
      }, craft.lid),
    )
    .toBe(true);
}

/** Exactly as served: open, and the script has left nothing of its own on the figure */
async function craftIsServed(page: Page) {
  await expect(page.locator(craft.lid)).toHaveCount(0);
  await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  await expect(page.locator(craft.figure)).not.toHaveClass(/loading/);
  expect(await craftP(page)).toBe('');
  await craftIsOpen(page);
}

test('the craft pop follows the scroll: closed as it comes on screen, open once the visitor is in the section, then open for the rest of the visit', async ({ page }) => {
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
  await toCraft(page); // where a link to the section lands
  await expect.poll(() => craftP(page)).toMatch(/^(1\.0000)?$/); // open, or already let go at rest (as served, open)
  await craftIsOpen(page);
  // played once: at the first rest the pin lets go where the figure stands (nothing on screen moves), and from then on the
  // figure scrolls with the page, both ways
  await expect(page.locator('.craft')).not.toHaveClass(/craft--pin/);
  const release = await page.evaluate(() => (window as unknown as { craftSeen: { frame: number; released: number } }).craftSeen);
  expect(Math.abs(release.released - release.frame)).toBeLessThan(1.5);
  const stood = (await page.locator(craft.figure).boundingBox())!.y;
  await page.evaluate(() => scrollBy(0, -120));
  await expect.poll(async () => Math.round((await page.locator(craft.figure).boundingBox())!.y - stood)).toBe(120);
  await page.evaluate(() => scrollBy(0, 240));
  await expect.poll(async () => Math.round((await page.locator(craft.figure).boundingBox())!.y - stood)).toBe(-120);

  await craftAt(page, 1); // and back up: it stays open, as served for the rest of the page view (the slicing plays once per visit)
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
  await expect.poll(() => craftP(page)).toBe('1.0000');
  await page.evaluate(() => scrollTo(0, 0));
  await craftAt(page, 1); // scrolled back up to the fold: closed, the slicing still to see
  await expect.poll(() => craftP(page)).toBe('0.0000');
});

test.describe('on a 1440 by 900 screen', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('the craft figure is complete in the middle of the screen, its top label clear of the edge', async ({ page }) => {
    await page.goto('/en');
    await hydrated(page);
    await toCraft(page); // where a link lands: the end of the pinned stretch
    await expect.poll(() => craftP(page)).toMatch(/^(1\.0000)?$/); // open, or already let go at rest (as served, open)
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
    await expect.poll(() => craftP(page)).toMatch(/^(1\.0000)?$/); // open, or already let go at rest (as served, open)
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
  await expect.poll(() => craftP(page)).toMatch(/^(1\.0000)?$/);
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
    // a little short of the landing, in one move: the middle of the opening, well inside the stretch (the pop never yet open,
    // which would keep it open for the visit)
    await page.locator('#craft').evaluate((el) => {
      el.scrollIntoView();
      scrollBy(0, -0.25 * innerHeight);
    });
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
    const atTheEnd = () =>
      expect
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
    await atTheEnd();
    // the craft pop the scroll went past lets go of its pin a moment after the scroll rests, which shortens the page: once more
    // after that, so nothing it brings into view is still loading when the next page opens
    await page.waitForTimeout(400);
    await atTheEnd();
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
