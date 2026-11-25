import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { BRAND_BG } from './site';

/* The brand mark for the favicon, the home-screen icon and the web app manifest's icons: the logo's mascot (a cake ball hugging
   a heart pop, cut out of the logo by scripts/logo.mjs) on the page's black cherry, square like every corner on the page.
   `maskable` draws the manifest's maskable icon: Android crops it to its own shape (a circle, a squircle...), keeping only the
   middle circle of 80% of its width for certain, so the mascot is set at 62% of its usual size to stay inside that circle with
   room to spare, on a background that runs to every edge. */
export async function markImage(px: number, { maskable = false }: { maskable?: boolean } = {}) {
  const mascot = await readFile(join(process.cwd(), 'assets/og/logo-mascot.png'));
  const side = Math.round(px * 0.94 * (maskable ? 0.62 : 1));
  return new ImageResponse(
    (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', height: '100%', background: BRAND_BG }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori's markup, drawn into the image, not a page */}
        <img src={`data:image/png;base64,${mascot.toString('base64')}`} width={side} height={side} alt="" />
      </div>
    ),
    { width: px, height: px },
  );
}
