import { expect, type Page } from '@playwright/test';
import { bg } from '../dictionaries/bg';
import { en } from '../dictionaries/en';

/* Shared by the smoke-*.spec.ts files */

export const pages = [
  { path: '/bg', lang: 'bg', t: bg },
  { path: '/en', lang: 'en-GB', t: en },
] as const;

/** PageEffects has run: the pops answer clicks */
export async function hydrated(page: Page) {
  await expect(page.locator('.pops.live')).toHaveCount(1);
}

/** The scroll position once it has not changed for `frames` frames running (or, a page that never comes to rest, where it is
    after five seconds: the assertion that follows then says what is wrong, rather than a test timeout) */
export function stillFor(page: Page, frames: number) {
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
