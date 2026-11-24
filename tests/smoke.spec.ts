import { expect, test, type Page } from '@playwright/test';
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
  for (const [path, status] of documents) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(status);
    await page.waitForLoadState('networkidle');
    // scroll through, so the lazy images and the effects below the fold load too
    await page.mouse.wheel(0, 20_000);
    await page.waitForLoadState('networkidle');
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
