import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { getDictionary } from '@/dictionaries';
import { isLocale, locales } from '@/lib/i18n';
import { OG_IMAGE } from '@/lib/seo';
import { BRAND_BG, BRAND_TEXT } from '@/lib/site';

/* The link preview (1200×630), one per language, at /bg/og-image.jpg and /en/og-image.jpg: the logo (scripts/logo.mjs) above the hero's headline in Fraunces
   (Vollkorn for the Cyrillic letters, as on the page) beside the bouquet. assets/og holds TrueType copies of the page's font
   subsets (Satori reads no WOFF2) and the bouquet, baked onto the page colour with the hero's fade at its foot. Satori draws a PNG;
   it goes out as a JPEG (about a quarter of the size), since some messengers drop previews over ~300 KB.
   A plain route handler rather than the opengraph-image file convention: that convention's per-language alt text needs
   generateImageMetadata, whose route Next 16 cannot prerender under a dynamic segment ([locale]), so every first share waited on
   Satori. This one is drawn once at build, has a stable URL with a file extension, and the pages point to it themselves
   (lib/seo.ts), with its size, type and alt text. */

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}
export const dynamicParams = false;

const asset = (file: string) => readFile(join(process.cwd(), 'assets/og', file));

export async function GET(_request: Request, { params }: RouteContext<'/[locale]/og-image.jpg'>) {
  const { locale } = await params;
  const t = getDictionary(isLocale(locale) ? locale : 'en');
  const [frauncesNormal, frauncesItalic, vollkornNormal, vollkornItalic, bouquet, logoFile] = await Promise.all([
    asset('fraunces-normal-latin.ttf'),
    asset('fraunces-italic-latin.ttf'),
    asset('vollkorn-normal-cyrillic.ttf'),
    asset('vollkorn-italic-cyrillic.ttf'),
    asset('hero-bouquet.jpg'),
    asset('logo.png'),
  ]);
  const photo = `data:image/jpeg;base64,${bouquet.toString('base64')}`;
  const logo = `data:image/png;base64,${logoFile.toString('base64')}`;
  const display = 'Fraunces, Vollkorn';

  const png = new ImageResponse(
    (
      <div style={{ display: 'flex', width: '100%', height: '100%', background: BRAND_BG, color: BRAND_TEXT, position: 'relative' }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- Satori's markup, drawn into the image, not a page */}
        <img src={photo} width={600} height={630} alt="" style={{ position: 'absolute', right: 0, top: 0 }} />
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: 760,
            height: '100%',
            padding: '64px 0 60px 72px',
            fontFamily: display,
            fontWeight: 900,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- Satori's markup, drawn into the image, not a page */}
          <img src={logo} width={260} height={109} alt="" style={{ marginTop: -24, marginLeft: -6 }} />
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: 96, lineHeight: 0.95, letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
            <span>{t.hero.line1}</span>
            <span style={{ fontStyle: 'italic' }}>{t.hero.line2}</span>
          </div>
          <div style={{ display: 'flex', width: 72, height: 4, background: '#E1939C' }} />
        </div>
      </div>
    ),
    {
      width: OG_IMAGE.width,
      height: OG_IMAGE.height,
      fonts: [
        { name: 'Fraunces', data: frauncesNormal, weight: 900, style: 'normal' },
        { name: 'Fraunces', data: frauncesItalic, weight: 900, style: 'italic' },
        { name: 'Vollkorn', data: vollkornNormal, weight: 900, style: 'normal' },
        { name: 'Vollkorn', data: vollkornItalic, weight: 900, style: 'italic' },
      ],
    },
  );
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer()))
    .jpeg({ quality: 84, chromaSubsampling: '4:4:4', mozjpeg: true })
    .toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { 'Content-Type': OG_IMAGE.type } });
}
