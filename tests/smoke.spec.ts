import { expect, test, type Page, type Request } from '@playwright/test';
import { bg } from '../dictionaries/bg';
import { en } from '../dictionaries/en';
import type { GuideTarget } from '../dictionaries';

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

/* -- The hero's one button, and the guide: the "next section" link at the bottom right (components/Guide.tsx) -- */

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

  test(`${path}: the guide names the next section, takes the visitor through every one in turn and goes at the end`, async ({
    page,
  }) => {
    // the same walk in either language: both on Chromium (desktop, phone), English on Firefox and WebKit
    test.skip(path === '/bg' && !/chromium|mobile/.test(test.info().project.name), 'the Bulgarian walk: Chromium (desktop, phone) is enough');
    await page.emulateMedia({ reducedMotion: 'reduce' }); // each step a jump
    await page.goto(path);
    await hydrated(page);
    const link = page.locator('.guide');
    // on the first screen the hero's button is the one way in: the guide waits until it has gone
    await expect(link).toHaveAttribute('href', '#flavours');
    await expect(link).not.toHaveAttribute('data-shown');
    await guideWalk(page, t);
  });
}

/** Viewports the walk is taken at in desktop Chromium, besides each project's own */
const walkSizes = [
  [1440, 900],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [844, 390],
] as const;
for (const [width, height] of walkSizes) {
  for (const { path, t } of pages) {
    test(`${path} at ${width} by ${height}: the guide alone takes the visitor to the call section, never sitting on words or controls`, async ({
      page,
      browserName,
    }, info) => {
      test.skip(!!info.project.use.hasTouch || browserName !== 'chromium', 'the viewports: desktop Chromium is enough');
      await page.setViewportSize({ width, height });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(path);
      await hydrated(page);
      await guideWalk(page, t);
    });
  }
}

/** What of the page's words (their line boxes) and controls the guide's box lies on, and what it is doing: where it has found
    its place after its own step, nothing. Only what is seen counts: not hidden, not faded to nothing (the craft callouts before
    the pop opens), not a 1px screen-reader box. */
function guideClashes(page: Page) {
  return page.evaluate(() => {
    const guide = document.querySelector<HTMLElement>('.guide')!;
    const g = guide.getBoundingClientRect();
    const hit = (r: DOMRect) => r.width > 1 && r.height > 1 && r.left < g.right && r.right > g.left && r.top < g.bottom && r.bottom > g.top;
    const seen = (el: Element) => {
      const box = el.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    };
    const words: string[] = [];
    const controls: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!node.textContent!.trim() || !el || el.closest('.guide, script, style, noscript') || !seen(el)) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some(hit)) words.push(node.textContent!.trim().slice(0, 40));
    }
    // (a pop's ball opens its bubble like the rest of its column: part of what the column shows, not a control on its own)
    for (const el of document.querySelectorAll('a[href], button:not(.pops__btn), input, select, textarea')) {
      if (el.closest('.guide') || !seen(el)) continue;
      if (hit(el.getBoundingClientRect())) controls.push(el.textContent!.trim().slice(0, 40) || String(el.className));
    }
    return {
      words,
      controls,
      lift: parseFloat(guide.style.getPropertyValue('--lift')) || 0,
      folded: guide.hasAttribute('data-folded'),
      faded: guide.hasAttribute('data-faded'),
      shown: guide.hasAttribute('data-shown'),
    };
  });
}

/** In by the hero's button, then the guide alone, step after step, to the call section: after each step it is there, lifted no
    more than its limit, on no control (and its tab on no words); once the call section's own button is on screen it has
    arrived and fades */
async function guideWalk(page: Page, t: typeof en) {
  const link = page.locator('.guide');
  const ids: GuideTarget[] = ['flavours', 'craft', 'how', ...((await page.locator('#box').count()) ? (['box'] as const) : []), 'order'];
  const most = await page.evaluate(() => Math.min(120, 0.18 * innerHeight));
  // in by the hero's button (a step: the guide lands clear after it, as after its own)
  await page.locator('.hero a.btn').click();
  await expect(page).toHaveURL(/#flavours$/);
  await expect(link).toHaveAttribute('data-shown', '');
  const first = ids.indexOf((await link.getAttribute('href'))!.slice(1) as GuideTarget);
  expect(first).toBe(1); // the flavour guide in view: on to the craft section
  await expect(page.getByRole('link', { name: t.guide.next.replace('{label}', t.guide.labels[ids[first]]) })).toBeVisible();
  for (const [i, id] of ids.entries()) {
    if (i < first) continue;
    const label = t.guide.labels[id];
    await expect(link).toHaveAttribute('href', `#${id}`);
    await expect(link).toHaveAttribute('aria-label', t.guide.next.replace('{label}', label));
    await expect(link).toContainText(label, { useInnerText: false });
    if (id === 'order' && (await link.getAttribute('data-faded')) !== null) {
      // the call section's own button is on screen already: the guide has arrived, and steps back for it
      await expect(page.locator('.close__cta .btn')).toBeInViewport();
      return;
    }
    await expect(link).toHaveAttribute('data-shown', ''); // never stepped aside after its own step
    await expect(link).not.toHaveAttribute('data-faded');
    await link.click();
    await expect(page).toHaveURL(new RegExp(`#${id}$`));
    if (i === ids.length - 1) break;
    await expect(page.locator(`#${id}`)).toBeInViewport();
    await expect(link).toHaveAttribute('href', `#${ids[i + 1]}`);
    await expect
      .poll(async () => {
        const at = await guideClashes(page);
        // arrived (the call button on screen) it fades. Otherwise: never on a control, lifted no more than its limit, and its
        // tab (the label showing) never on words; the arrow alone may lie on words where nothing within that limit is clear
        // (it is an opaque tab, and a longer lift would be the restless kind)
        if (at.faded) return (await page.locator('.close__cta .btn').isVisible()) ? 'arrived' : 'faded';
        // (the arrow alone may also go higher where a control fills its corner, such as the box builder's cards)
        const open = !at.folded && (await page.evaluate(() => innerWidth > 640 && innerHeight > 520));
        return at.controls.length || (open && (at.words.length || at.lift > most + 0.5)) ? JSON.stringify(at) : 'clear';
      }, { message: `after the step to #${id}` })
      .toMatch(/^(clear|arrived)$/);
    if ((await link.getAttribute('data-faded')) !== null) return;
  }
  // the call section: nowhere further to go, and out of the tab order
  await expect(link).toHaveAttribute('data-gone', '');
  await expect(link).toBeHidden();
  await expect(link).toHaveAttribute('tabindex', '-1');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(link).toBeHidden();
  // and back up past the hero it starts over
  await pastHeroButton(page);
  await expect(link).toHaveAttribute('data-shown', '');
  await expect(link).toHaveAttribute('href', /^#(flavours|craft)$/);
}

/** Scrolls the hero's button just off the top of the screen */
async function pastHeroButton(page: Page) {
  await page.locator('.hero__cta').evaluate((el) => scrollTo(0, el.getBoundingClientRect().bottom + scrollY + 1));
}

/** Focus watched every frame from now until the page has moved and then been still for half a second: anything other than
    the guide that had focus meanwhile */
function focusWatch(page: Page) {
  return page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen: string[] = [];
        const start = scrollY;
        let moved = false;
        let last = -1;
        let still = 0;
        const began = performance.now();
        const tick = () => {
          const el = document.activeElement;
          if (!el?.classList.contains('guide')) seen.push(el?.id || String(el?.className) || el?.localName || 'none');
          if (scrollY !== start) moved = true;
          still = scrollY === last ? still + 1 : 0;
          last = scrollY;
          // over once it has moved and come to rest (or, if it never moves, after five seconds)
          if ((moved && still > 30) || performance.now() - began > 5000) resolve(seen);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

/** From the top of the page by keyboard alone: Tab from the hero's button to the guide, then Enter after Enter (up to `stop`,
    or all the way). After each one, focus has stayed on the guide the whole way, it names the next section, and the live
    region says where it went. At the call section it goes, and focus goes to the section. */
async function keyboardWalk(page: Page, stop?: GuideTarget) {
  const link = page.locator('.guide');
  const ids = ['flavours', 'craft', 'how', ...((await page.locator('#box').count()) ? ['box'] : []), 'order'] as GuideTarget[];
  await page.locator('.hero a.btn').focus(); // on screen, at the top
  await page.keyboard.press('Tab');
  await expect(link).toBeFocused();
  await expect(link).toBeVisible(); // unseen under the hero's button, but shown while it has focus
  await expect(link).toHaveAttribute('href', '#flavours');
  for (const [i, id] of ids.entries()) {
    await expect(link).toHaveAttribute('href', `#${id}`);
    const watched = focusWatch(page); // armed before Enter
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(new RegExp(`#${id}$`), { timeout: 10_000 });
    const last = i === ids.length - 1;
    if (!last) {
      expect(await watched, `focus left the guide on the way to #${id}`).toEqual([]);
      await expect(link).toBeFocused();
      await expect(link).toHaveAttribute('href', `#${ids[i + 1]}`, { timeout: 10_000 });
    } else {
      await watched;
      // nowhere further: focus goes to the section in view
      await expect(link).toHaveAttribute('data-gone', '');
      await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('order');
    }
    await expect(page.locator('.guide + [aria-live]')).toHaveText(en.guide.labels[id]);
    if (id === stop) return;
  }
}

test('from the top, Tab after the hero\'s button reaches the guide, and Enter takes the keyboard through every section', async ({
  page,
}, info) => {
  test.skip(!!info.project.use.hasTouch, 'no keyboard on the phone');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en');
  await hydrated(page);
  await keyboardWalk(page);
});

test('Tab from the guide, after it has moved the page, goes on from the section it brought the visitor to', async ({ page }, info) => {
  test.skip(!!info.project.use.hasTouch, 'no keyboard on the phone');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en');
  await hydrated(page);
  // How to order has nothing to press; Create your box, the step after it, does: one Tab reaches its first control
  const box = (await page.locator('#box').count()) > 0;
  await keyboardWalk(page, box ? 'box' : 'how');
  await expect(page.locator('.guide')).toBeFocused();
  const at = await page.evaluate(() => scrollY);
  await page.keyboard.press('Tab');
  const section = box ? '#box' : '#how';
  await expect
    .poll(() => page.evaluate((section) => {
      const el = document.activeElement;
      return !!el?.closest(section) && el.matches('a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])');
    }, section))
    .toBe(box);
  expect(await page.evaluate(() => scrollY)).toBe(at); // not back up to the flavours, and nothing moved
});

test('an Enter while the guide\'s own glide is still going is ignored: it never repeats the same step', async ({ page, browserName }, info) => {
  test.skip(!!info.project.use.hasTouch || browserName !== 'chromium', 'the glide: desktop Chromium is enough');
  await page.goto('/en');
  await hydrated(page);
  await page.locator('.hero a.btn').click();
  await expect(page).toHaveURL(/#flavours$/);
  await stillFor(page, 20);
  const link = page.locator('.guide');
  await expect(link).toHaveAttribute('href', '#craft');
  await toCraftPicturesIn(page);
  // the slow glide's marker on the page, frame by frame, from before the first Enter until the page has been still a while
  const marks = page.evaluate(
    () =>
      new Promise<string[]>((resolve) => {
        const seen: string[] = [document.documentElement.dataset.glide ?? 'none'];
        let last = -1;
        let still = 0;
        let moved = false;
        const start = scrollY;
        const tick = () => {
          const now = document.documentElement.dataset.glide ?? 'none';
          if (now !== seen[seen.length - 1]) seen.push(now);
          if (scrollY !== start) moved = true;
          still = scrollY === last ? still + 1 : 0;
          last = scrollY;
          if (moved && still > 40) resolve(seen);
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
  await link.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.documentElement.dataset.glide === 'slow');
  await page.keyboard.press('Enter'); // while it glides
  await page.keyboard.press('Enter');
  // one slow glide, start to finish: not cut short by the presses, not started again
  expect(await marks).toEqual(['none', 'slow', 'none']);
  await expect(page).toHaveURL(/#craft$/);
  await expect(link).toHaveAttribute('href', '#how');
  const landed = await page.locator('.craft').evaluate((s) => Math.abs(s.getBoundingClientRect().top - parseFloat(getComputedStyle(s).scrollMarginTop)));
  expect(landed).toBeLessThan(2);
});

/** The craft pictures asked for and in (so that a glide into the section goes slow): a scroll down to near it and back */
async function toCraftPicturesIn(page: Page) {
  const at = await page.evaluate(() => scrollY);
  await page.locator('.craft__fig').evaluate((el) => {
    let top = 0;
    for (let box: HTMLElement | null = el as HTMLElement; box; box = box.offsetParent as HTMLElement | null) top += box.offsetTop;
    scrollTo(0, top - 2 * innerHeight);
  });
  await expect.poll(() => page.evaluate(() => !!document.querySelector<HTMLImageElement>('.craft__lid')?.complete), { timeout: 10_000 }).toBe(true);
  await page.evaluate((y) => scrollTo(0, y), at);
  await stillFor(page, 20);
}

test('a glide by the guide that the visitor takes over ends as their scroll: the guide stays in place, not lifted', async ({
  page,
  browserName,
}, info) => {
  test.skip(!!info.project.use.hasTouch || browserName !== 'chromium', 'the wheel: desktop Chromium is enough');
  await page.goto('/en');
  await hydrated(page);
  await page.locator('.hero a.btn').click();
  await expect(page).toHaveURL(/#flavours$/);
  await stillFor(page, 20);
  const link = page.locator('.guide');
  await expect(link).toHaveAttribute('data-placed', 'step'); // after a step: placed by the landing rule
  await page.mouse.move(400, 300);
  await link.click();
  await page.mouse.wheel(0, 120); // the visitor takes the page mid-glide
  await stillFor(page, 40);
  await expect(link).toHaveAttribute('data-placed', 'hand');
  expect(await link.evaluate((el) => parseFloat(el.style.getPropertyValue('--lift')) || 0)).toBe(0);
});

for (const [width, height] of [
  [1024, 768],
  [1440, 900],
] as const) {
  test(`at ${width} by ${height}, with motion, the keyboard keeps focus on the guide through every glide`, async ({ page, browserName }, info) => {
    test.skip(!!info.project.use.hasTouch || browserName !== 'chromium', 'the glides: desktop Chromium is enough');
    await page.setViewportSize({ width, height });
    await page.goto('/en');
    await hydrated(page);
    await keyboardWalk(page);
  });
}

for (const [width, height] of [
  [1440, 900],
  [390, 844],
] as const) {
  test(`at ${width} by ${height}, scrolled slowly by hand, the guide holds still: it never moves up or down, and folds or fades only now and then`, async ({
    page,
    browserName,
  }, info) => {
    test.skip(!!info.project.use.hasTouch || browserName !== 'chromium', 'the wheel: desktop Chromium is enough');
    await page.setViewportSize({ width, height });
    await page.goto('/en');
    await hydrated(page);
    // in by the hero's button, a step by the guide (it may land lifted), then the visitor's wheel: it eases home once and
    // stays there
    await page.locator('.hero a.btn').click();
    await expect(page).toHaveURL(/#flavours$/);
    await expect(page.locator('.guide')).not.toHaveAttribute('data-faded');
    await page.locator('.guide').click();
    await expect(page).toHaveURL(/#craft$/);
    await stillFor(page, 40);
    // every change of its place, from now on, frame by frame
    await page.evaluate(() => {
      const g = document.querySelector<HTMLElement>('.guide')!;
      const log: string[] = [];
      let last = '';
      const tick = () => {
        const now = `${g.style.getPropertyValue('--lift') || '0px'}|${g.hasAttribute('data-folded')}|${g.hasAttribute('data-faded')}`;
        if (now !== last) log.push(now);
        last = now;
        requestAnimationFrame(tick);
      };
      tick();
      (window as unknown as { guideLog: string[] }).guideLog = log;
    });
    await page.mouse.move(width / 2, height / 2);
    const end = await page.evaluate(() => document.querySelector('#order')!.getBoundingClientRect().top + scrollY - innerHeight);
    // a slow wheel: three notches, a pause to read, again, down to the call section
    for (let rounds = 0; rounds < 60 && (await page.evaluate(() => scrollY)) < end; rounds++) {
      for (let notch = 0; notch < 3; notch++) {
        await page.mouse.wheel(0, 100);
        await page.waitForTimeout(80);
      }
      // at rest (the guide marks it once the page has gone its rest time without a scroll, the wheel's smooth scroll included):
      // it may fold or fade in place, never move
      await expect(page.locator('.guide')).toHaveAttribute('data-rest', '', { timeout: 5000 });
      const at = await guideClashes(page);
      if (at.shown && !at.faded) {
        expect(at.controls, `on a control at ${await page.evaluate(() => Math.round(scrollY))}`).toEqual([]);
        if (!at.folded && width > 640) expect(at.words, `its tab on words at ${await page.evaluate(() => Math.round(scrollY))}`).toEqual([]);
      }
    }
    const log = await page.evaluate(() => (window as unknown as { guideLog: string[] }).guideLog);
    const lifts = [...new Set(log.map((entry) => entry.split('|')[0]))];
    // home at the first notch (if its step had lifted it), and there from then on
    expect(lifts.filter((lift) => lift !== '0px').length, log.join(' ')).toBeLessThanOrEqual(1);
    expect(log.slice(1).every((entry) => entry.startsWith('0px|')), log.join(' ')).toBe(true);
    expect(log.length, log.join(' ')).toBeLessThanOrEqual(10); // folds and fades now and then, not at every line
  });
}

test('the guide follows the scroll by hand: always the section after the one in view', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'the guide\'s observers, the same script in every engine: Chromium (desktop, phone) is enough');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/en');
  await hydrated(page);
  const link = page.locator('.guide');
  const withBox = (await page.locator('#box').count()) > 0;
  await page.locator('#how').evaluate((el) => el.scrollIntoView());
  await expect(link).toHaveAttribute('href', withBox ? '#box' : '#order');
  await page.locator('#craft').evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - 0.2 * innerHeight));
  await expect(link).toHaveAttribute('href', '#how');
  await expect(link).toHaveAttribute('data-shown', '');
});

test('offline, the guide stands clear of the connection banner', async ({ page, context }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'placement arithmetic, the same script in every engine: Chromium (desktop, phone) is enough');
  await page.goto('/en');
  await hydrated(page);
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(page.locator('.guide')).toHaveAttribute('data-shown', '');
  await context.setOffline(true);
  await page.evaluate(() => dispatchEvent(new Event('offline')));
  const banner = page.locator('.netbar__say');
  await expect(banner).toBeVisible();
  // clear of it, or (scrolled there by hand, where it never lifts) faded away where it stands
  await expect
    .poll(async () => {
      if ((await page.locator('.guide').getAttribute('data-faded')) !== null) return false;
      const [g, b] = [(await page.locator('.guide').boundingBox())!, (await banner.boundingBox())!];
      return g.x < b.x + b.width && g.x + g.width > b.x && g.y < b.y + b.height && g.y + g.height > b.y;
    })
    .toBe(false);
  await context.setOffline(false);
});

test('without scripts there is no guide, and the hero still goes to the flavours', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/en');
  await expect(page.locator('.guide')).toHaveCount(0);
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

test('a glide into the craft section plays the opening slowly', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'timing: Chromium is enough');
  await page.goto('/en');
  await hydrated(page);
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(page.locator('.guide')).toHaveAttribute('href', '#craft');
  await expect.poll(() => craftP(page)).toBe('0.0000');
  // the time --p takes from a tenth to nine tenths open as the guide glides there
  const took = await page.locator(craft.figure).evaluate(
    (el) =>
      new Promise<number>((resolve) => {
        let from = 0;
        const tick = (now: number) => {
          const p = Number(el.style.getPropertyValue('--p'));
          if (!from && p >= 0.1) from = now;
          if (p >= 0.9) return resolve(now - from);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
        document.querySelector<HTMLElement>('.guide')!.click();
      }),
  );
  expect(took).toBeGreaterThan(1200);
  await expect.poll(() => craftP(page)).toBe('1.0000');
  await expect(page).toHaveURL(/#craft$/);
});

test('the guide glides into the pinned stretch, the pop opening on the way, and on out of it to How to order', async ({ page }) => {
  await page.goto('/en');
  await hydrated(page);
  await page.locator('.hero a.btn').click(); // in by the hero's button: the guide lands clear after it
  const link = page.locator('.guide');
  await expect(link).toHaveAttribute('href', '#craft');
  await expect.poll(() => craftP(page)).toBe('0.0000');
  await link.click();
  await expect(page).toHaveURL(/#craft$/);
  await expect.poll(() => craftP(page), { timeout: 10_000 }).toBe('1.0000');
  // landed where a link lands: the end of the stretch, the figure whole on screen, and the guide on to How to order
  const landed = () =>
    page.locator('.craft').evaluate((s) => Math.abs(s.getBoundingClientRect().top - parseFloat(getComputedStyle(s).scrollMarginTop)));
  await expect.poll(landed, { timeout: 10_000 }).toBeLessThan(2);
  await expect(page.locator(craft.figure)).toBeInViewport({ ratio: 0.9 });
  await expect(link).toHaveAttribute('href', '#how');
  await expect(link).toBeVisible();
  await link.click();
  await expect(page).toHaveURL(/#how$/);
  await expect(page.locator('#how-title')).toBeInViewport({ timeout: 10_000 });
  await craftIsOpen(page); // and left open above
});

test('only the guide slows down for the opening: the nav and the footer keep the browser\'s pace, and nothing going up is slowed', async ({
  page,
}) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'which glide goes slow, the same script in every engine: Chromium (desktop, phone) is enough');
  await page.goto('/en');
  await hydrated(page);
  // the pictures in, so that the opening is there to slow down for
  await toCraft(page);
  await expect.poll(() => craftP(page)).toBe('1.0000');
  await page.evaluate(() => scrollTo(0, 0));
  /** Clicks `selector` and waits for `section` to land: did the glide go slow (the script's own glide marks the page)? */
  const slowed = (selector: string, section: string) =>
    page.evaluate(
      ([selector, section]) =>
        new Promise<boolean>((resolve) => {
          const t = document.querySelector<HTMLElement>(section)!;
          let slow = false;
          let last = -1;
          let still = 0;
          const tick = () => {
            if (document.documentElement.dataset.glide === 'slow') slow = true;
            const off = Math.abs(t.getBoundingClientRect().top - parseFloat(getComputedStyle(t).scrollMarginTop));
            still = scrollY === last ? still + 1 : 0;
            last = scrollY;
            if (off < 3 && still > 10) return resolve(slow);
            requestAnimationFrame(tick);
          };
          document.querySelector<HTMLElement>(selector)!.click();
          requestAnimationFrame(tick);
        }),
      [selector, section],
    );
  expect(await slowed('.nav__actions a[href="#how"]', '#how')).toBe(false); // down past the opening, by the nav
  expect(await slowed('.footer a[href="#flavours"]', '#flavours')).toBe(false); // and back up, by the footer
  await page.locator('#flavours').evaluate((el) => el.scrollIntoView());
  await expect(page.locator('.guide')).toHaveAttribute('href', '#craft');
  expect(await slowed('.guide', '#craft')).toBe(true); // the guide, down into it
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

  test('the guide lands on the craft section where the pop has opened, with nothing of How to order on screen', async ({ page }) => {
  test.skip(!/chromium|mobile/.test(test.info().project.name), 'viewport arithmetic at one phone size: Chromium (desktop, phone) is enough');
    await page.goto('/en');
    await hydrated(page);
    await page.locator('.hero a.btn').click(); // in by the hero's button: the guide lands clear after it
    const link = page.locator('.guide');
    await expect(link).toHaveAttribute('href', '#craft');
    await link.click();
    await expect(page).toHaveURL(/#craft$/);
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
