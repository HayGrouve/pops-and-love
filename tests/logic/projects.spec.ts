import { expect, test } from '@playwright/test';
import { hiddenSpecs, sampleSpecs } from '../../playwright.config';

/*
 * Which build each browser spec runs against (playwright.config.ts). Playwright tests a project's testMatch against the spec's
 * absolute path, so a pattern without a leading separator would also catch a longer name ending the same way.
 */
const root = '/home/ci/pops-and-love/tests';
const hidden = ['smoke-page.spec.ts', 'smoke-craft-pin.spec.ts', 'a11y.spec.ts', 'box-flag-off.spec.ts'];
const sample = ['box-page.spec.ts', 'box-flow.spec.ts', 'box-a11y.spec.ts', 'box-motion.spec.ts', 'box-storage.spec.ts'];

test('each browser spec runs against exactly one build: today’s specs on hidden, the section’s on sample', () => {
  for (const file of hidden) {
    expect(hiddenSpecs.test(`${root}/${file}`), `${file} on hidden`).toBe(true);
    expect(sampleSpecs.test(`${root}/${file}`), `${file} not on sample`).toBe(false);
  }
  for (const file of sample) {
    expect(sampleSpecs.test(`${root}/${file}`), `${file} on sample`).toBe(true);
    expect(hiddenSpecs.test(`${root}/${file}`), `${file} not on hidden`).toBe(false);
  }
  // Windows paths too
  expect(hiddenSpecs.test(`C:\\pops\\tests\\a11y.spec.ts`)).toBe(true);
  expect(hiddenSpecs.test(`C:\\pops\\tests\\box-a11y.spec.ts`)).toBe(false);
});
