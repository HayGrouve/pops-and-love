import { defineConfig } from '@playwright/test';

/*
 * Pure logic tests (tests/logic/): plain functions and numbers, no browser and no web server, so they run in seconds and need no
 * build. CI runs them right after the type-check: `pnpm exec playwright test -c playwright.logic.config.ts`.
 * A test here takes no `page`, `context` or `request` fixture; anything that needs a browser belongs in tests/ (playwright.config.ts).
 */
export default defineConfig({
  testDir: './tests/logic',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  projects: [{ name: 'logic' }],
});
