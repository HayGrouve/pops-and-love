import { defineConfig, devices } from '@playwright/test';

/*
 * Browser tests against two production builds of the site (tests/; the browserless ones in tests/logic/ have their own config,
 * playwright.logic.config.ts):
 *   sample  `pnpm build` into .next: the site as previews, CI and local builds see it (Create your box with sample prices, once it
 *           exists). Served on PORT (default 3100).
 *   hidden  `NEXT_DIST_DIR=.next-hidden VERCEL_ENV=production pnpm build`: the site as production sees it before the prices are
 *           confirmed, with the section hidden. Served on PORT + 1 (3101). Today's smoke and a11y tests and the flag-off
 *           snapshots run here: they describe today's production.
 * Build both first; Playwright then starts `pnpm start` on each itself, or reuses a server already listening on its port.
 * Until the price flag exists (slice 2 of #33) the two builds are the same site.
 */
const port = Number(process.env.PORT ?? 3100);
const sample = { port, baseURL: `http://localhost:${port}` };
const hidden = { port: port + 1, baseURL: `http://localhost:${port + 1}`, distDir: '.next-hidden' };

/* Hidden-server specs; sample-server specs arrive with the section (issue #31, decision 6). Projects choose tests by file and by
   tag (grep/grepInvert here), never with test.skip inside a test for that purpose. Playwright tests these patterns against the
   absolute path, so each starts at a path separator: a11y.spec.ts must not catch box-a11y.spec.ts (tests/logic/projects.spec.ts). */
export const hiddenSpecs = /[\\/](smoke-[\w-]+|a11y|box-flag-off)\.spec\.ts$/;
export const sampleSpecs = /[\\/]box-(page|flow|a11y|motion|storage)\.spec\.ts$/;

export default defineConfig({
  testDir: './tests',
  testIgnore: 'logic/**',
  // the golden snapshots are stored once, not per project or platform
  snapshotPathTemplate: '{testDir}/{testFileDir}/{testFileName}-snapshots/{arg}{ext}',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    trace: 'retain-on-failure',
  },
  projects: [
    // the hidden build: production as it is today. Firefox and WebKit never run box-flag-off.spec.ts (testIgnore); the phone runs
    // its targeted checks (the phone nav, from slice 4) but not the desktop-only golden snapshots (grepInvert @golden).
    {
      name: 'hidden-chromium',
      testMatch: hiddenSpecs,
      use: { ...devices['Desktop Chrome'], baseURL: hidden.baseURL },
    },
    {
      name: 'hidden-firefox',
      testMatch: hiddenSpecs,
      testIgnore: ['logic/**', /box-flag-off/],
      use: { ...devices['Desktop Firefox'], baseURL: hidden.baseURL },
    },
    {
      name: 'hidden-webkit',
      testMatch: hiddenSpecs,
      testIgnore: ['logic/**', /box-flag-off/],
      use: { ...devices['Desktop Safari'], baseURL: hidden.baseURL },
    },
    // a phone: 412px wide, touch, no hover, so the hover-only touches and the parallax stay off. The golden snapshots are desktop's.
    {
      name: 'hidden-mobile',
      testMatch: hiddenSpecs,
      grepInvert: /@golden/,
      use: { ...devices['Pixel 7'], baseURL: hidden.baseURL },
    },

    // the sample build: Create your box with sample prices (issue #31, decision 6). Desktop Chromium runs all but the phone's own
    // tests (@phone). Firefox and WebKit run the tests tagged @engines (the happy paths), @focus (keyboard and focus, which differ by
    // engine) and, WebKit only, @webkit (two-tab sync). The phone runs all but the desktop-only tests (@desktop: per-language strings
    // and semantics, sending, the picture's geometry) and the saved box's spec.
    {
      name: 'sample-chromium',
      testMatch: sampleSpecs,
      grepInvert: /@phone/,
      use: { ...devices['Desktop Chrome'], baseURL: sample.baseURL },
    },
    {
      name: 'sample-firefox',
      testMatch: sampleSpecs,
      grep: /@engines|@focus/,
      use: { ...devices['Desktop Firefox'], baseURL: sample.baseURL },
    },
    {
      name: 'sample-webkit',
      testMatch: sampleSpecs,
      grep: /@engines|@focus|@webkit/,
      use: { ...devices['Desktop Safari'], baseURL: sample.baseURL },
    },
    {
      name: 'sample-mobile',
      testMatch: sampleSpecs,
      testIgnore: ['logic/**', /box-storage/],
      grepInvert: /@desktop/,
      use: { ...devices['Pixel 7'], baseURL: sample.baseURL },
    },
  ],
  webServer: [
    {
      name: 'sample',
      command: `pnpm start -p ${sample.port}`,
      url: `${sample.baseURL}/en`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
    {
      name: 'hidden',
      command: `pnpm start -p ${hidden.port}`,
      // next.config.ts reads NEXT_DIST_DIR at start too, to find the build; VERCEL_ENV as production has it
      env: { NEXT_DIST_DIR: hidden.distDir, VERCEL_ENV: 'production' },
      url: `${hidden.baseURL}/en`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
    },
  ],
});
