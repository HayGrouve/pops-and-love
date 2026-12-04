import { defineConfig, devices } from '@playwright/test';

const port = Number(process.env.PORT ?? 3100);
/* FACTS=sample builds run only the @sample tests */
const sample = process.env.FACTS === 'sample';
const only = (project: { grep?: RegExp; grepInvert?: RegExp }) =>
  sample
    ? { ...project, grep: /@sample/ }
    : { ...project, grepInvert: project.grepInvert ? new RegExp(`${project.grepInvert.source}|@sample`) : /@sample/ };
const baseURL = `http://localhost:${port}`;

/*
 * Tags choose the projects, not test.skip (which still costs fixtures and unbalances CI's shards): @chromium (the same in every
 * engine), @desktop (not on the phone), @phone (only there). Firefox and WebKit run the smoke tests and what differs by engine:
 * @engines (happy paths), @focus, @webkit (WebKit only).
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
    // grep matches a test's file, title and tags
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
    // touch, no hover: the hover touches and the parallax stay off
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
