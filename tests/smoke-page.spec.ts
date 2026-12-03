import { expect, test, type Page, type Request } from '@playwright/test';
import { hydrated, pages } from './page-helpers';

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

/** Scrolls to the end of the page, so that the effects below the fold run, and waits for every image on it: asked for outright,
    since one a lazy load starts later would be cut off by going on to the next page */
async function throughThePage() {
  const root = document.documentElement;
  do {
    scrollBy({ top: 0.8 * innerHeight, behavior: 'instant' });
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  } while (scrollY + innerHeight < root.scrollHeight - 2);
  for (const img of document.images) img.loading = 'eager';
  await Promise.all(Array.from(document.images, (img) => img.complete || new Promise((done) => (img.onload = img.onerror = done))));
}

test('no console errors or CSP violations on any page', async ({ page }) => {
  const problems = await watch(page);
  // requests still under way: going on to the next page would cut them off, which Firefox reports from the service worker as an error
  const loading = new Set<Request>();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') loading.add(request);
  });
  page.on('requestfinished', (request) => loading.delete(request));
  page.on('requestfailed', (request) => loading.delete(request));
  for (const [path, status] of documents) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(status);
    await page.waitForLoadState('networkidle'); // and the errors that come a moment after the load
    if (/^\/(bg|en)$/.test(path)) await hydrated(page);
    await page.evaluate(throughThePage);
    await expect.poll(() => loading.size).toBe(0);
  }
  expect(problems).toEqual([]);
});

test('the service worker registers and installs under the CSP', { tag: '@chromium' }, async ({ page }) => {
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
