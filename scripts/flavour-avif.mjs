// Writes the flavour guide's photographs as AVIF, beside the WebP ones they are made from (public/img): about a third of the bytes
// (the large ones a little more), and the same to the eye (PSNR 48 dB or more against the WebP, on the card's colour).
// scripts/flavour-pops.mjs writes both formats itself, from the same pixels; this is for a WebP changed by other means.
//
//   node scripts/flavour-avif.mjs
//
// /img is cached for a year: photographs that change need new names here and in components/Home.tsx.
import sharp from 'sharp';

for (const id of ['cocoa', 'vanilla', 'brownie', 'redvelvet', 'funfetti', 'oreo']) {
  for (const [name, quality] of [[`pop-15-flavour-${id}-400`, 60], [`pop-15-flavour-${id}-cut`, 70]]) {
    const { size } = await sharp(`public/img/${name}.webp`)
      .avif({ quality, effort: 9, chromaSubsampling: '4:4:4' })
      .toFile(`public/img/${name}.avif`);
    console.log(name, size);
  }
}
