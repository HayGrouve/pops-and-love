import { defineConfig, devices } from '@playwright/test';

/*
 * Browser tests of the production build (tests/; the browserless ones in tests/logic/ have their own config,
 * playwright.logic.config.ts). Run `pnpm build` first; Playwright then starts `pnpm start` on PORT (default 3100), or reuses a server
 * already listening there.
 */
const port = Number(process.env.PORT ?? 3100);
/* A build with the made-up answers (FACTS=sample, lib/facts-load.ts) runs only the @sample tests, which need every answer in; any
   other build runs everything else */
const sample = process.env.FACTS === 'sample';
const only = (project: { grep?: RegExp; grepInvert?: RegExp }) =>
  sample
    ? { ...project, grep: /@sample/ }
    : { ...project, grepInvert: project.grepInvert ? new RegExp(`${project.grepInvert.source}|@sample`) : /@sample/ };
const baseURL = `http://localhost:${port}`;

/*
 * Which project runs which test is decided here, by tag, never with test.skip inside a test (a skipped test still costs its
 * fixtures, and unbalances CI's shards):
 *   @chromium  the same script in every engine, so Chromium is enough (desktop and phone)
 *   @desktop   not on the phone
 *   @phone     only on the phone
 * Firefox and WebKit run every smoke test that isn't @chromium. Of the other specs they run only what differs by engine:
 *   @engines   the happy paths
 *   @focus     keyboard and focus
 *   @webkit    two-tab sync, WebKit only
 * The phone leaves out the saved box's spec.
 */
export default defineConfig({
  testDir: './tests',
  testIgnore: 'logic/**',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      grepInvert: /@phone/,
      use: { ...devices['Desktop Chrome'] },
    },
    // grep is matched against a test's file, title and tags together
    {
      name: 'firefox',
      grep: /smoke-[\w-]+\.spec\.ts|@engines|@focus/,
      grepInvert: /@chromium|@phone/,
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      grep: /smoke-[\w-]+\.spec\.ts|@engines|@focus|@webkit/,
      grepInvert: /@chromium|@phone/,
      use: { ...devices['Desktop Safari'] },
    },
    // 412px wide, touch, no hover, so the hover-only touches and the parallax stay off
    {
      name: 'phone',
      testIgnore: ['logic/**', /box-storage/],
      grepInvert: /@desktop/,
      use: { ...devices['Pixel 7'] },
    },
  ].map(only),
  webServer: {
    command: `pnpm start -p ${port}`,
    url: `${baseURL}/en`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
