import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { BRAND_BG, BRAND_TEXT } from './site';

/* The brand mark for the favicon and the home-screen icon: the initial, a Fraunces Black "P" in cream on the page's black
   cherry, square like every corner on the page. */
export async function markImage(px: number) {
  const font = await readFile(join(process.cwd(), 'assets/og/fraunces-normal-latin.ttf'));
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
          fontSize: px * 0.82,
          lineHeight: 1,
          paddingBottom: px * 0.06,
        }}
      >
        P
      </div>
    ),
    { width: px, height: px, fonts: [{ name: 'Fraunces', data: font, weight: 900, style: 'normal' }] },
  );
}
