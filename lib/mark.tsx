import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { BRAND_BG, BRAND_TEXT } from './site';

/* The brand mark for the favicon, the home-screen icon and the web app manifest's icons: the initial, a Fraunces Black "P" in
   cream on the page's black cherry, square like every corner on the page.
   `maskable` draws the manifest's maskable icon: Android crops it to its own shape (a circle, a squircle...), keeping only the
   middle circle of 80% of its width for certain, so the letter is set at 62% of its usual size to stay inside that circle with room
   to spare, on a background that runs to every edge. */
export async function markImage(px: number, { maskable = false }: { maskable?: boolean } = {}) {
  const font = await readFile(join(process.cwd(), 'assets/og/fraunces-normal-latin.ttf'));
  const scale = maskable ? 0.62 : 1;
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '100%',
          height: '100%',
          background: BRAND_BG,
          color: BRAND_TEXT,
          fontFamily: 'Fraunces',
          fontWeight: 900,
          fontSize: px * 0.82 * scale,
          lineHeight: 1,
          paddingBottom: px * 0.06 * scale,
        }}
      >
        P
      </div>
    ),
    { width: px, height: px, fonts: [{ name: 'Fraunces', data: font, weight: 900, style: 'normal' }] },
  );
}
