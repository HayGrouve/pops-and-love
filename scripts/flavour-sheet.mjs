// A contact sheet of the six flavours' pictures, to judge whether they are told apart on the page: docs/art/flavours-sheet.png.
//
//   node scripts/flavour-sheet.mjs      (after scripts/flavour-pops.mjs and scripts/box-pops.mjs)
//
// On the page colour #1F0D17, left to right in the guide's order: the guide pops (pop-15-flavour-<id>-cut.webp, 700 px tall shown
// 360); the box pops as they sit in a slot, about 70 px across (variants 0 to 2); and a box of 6 filled with one of each, laid
// out the way lib/box-art.ts says (shadows, pops clipped to clipR, rims), its balls about 70 px across.
import sharp from 'sharp';
import { readFileSync } from 'node:fs';

const PAGE = { r: 0x1f, g: 0x0d, b: 0x17 };
const OUT = 'docs/art/flavours-sheet.png';
const FLAVOURS = process.env.FLAVOURS ? process.env.FLAVOURS.split(',')
  : JSON.parse(readFileSync('dictionaries/types.ts', 'utf8').match(/flavourIds = (\[[^\]]*\])/)[1].replace(/'/g, '"'));
const data = JSON.parse(readFileSync('lib/box-art.ts', 'utf8').match(/\/\* data \*\/ (.*) \/\* end data \*\//s)[1]);
const img = (src) => `public${src}`;
const COL = 250, SLOT = 70;
const W = COL * FLAVOURS.length + 40;
const label = (text, x, y, size = 22) => ({ input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${COL}" height="${size + 10}"><text x="${COL / 2}" y="${size}" font-family="sans-serif" font-size="${size}" fill="#e8dce2" text-anchor="middle">${text}</text></svg>`), left: x, top: y });
const comp = [];
let y = 20;
// 1. the guide pops
for (const [i, f] of FLAVOURS.entries()) {
  comp.push({ input: await sharp(`public/img/pop-15-flavour-${f}-cut.webp`).resize({ height: 360 }).png().toBuffer(), left: 20 + i * COL + Math.round((COL - 280) / 2), top: y });
  comp.push(label(f, 20 + i * COL, y + 365));
}
y += 420;
// 2. the box pops at slot size, three variants each
for (const [i, f] of FLAVOURS.entries()) for (let v = 0; v < 3; v++) {
  comp.push({ input: await sharp(img(data.pops[f][v])).resize(SLOT, SLOT).png().toBuffer(), left: 20 + i * COL + 8 + v * (SLOT + 8), top: y });
}
y += SLOT + 40;
// 3. a box of 6, one of each, laid out as lib/box-art.ts says
{
  const b = data.boxes[6], s = SLOT / (2 * b.ballR), PW = Math.round(b.width * s), PH = Math.round(b.height * s);
  const layers = [];
  const sq = async (src, side) => sharp(img(src)).resize(Math.round(side * s), Math.round(side * s)).png().toBuffer();
  const at = (x, yy, side) => ({ left: Math.round((x - side / 2) * s), top: Math.round((yy - side / 2) * s) });
  const shadow = await sq(b.shadow.src, b.shadow.side), rim = await sq(b.rim.src, b.rim.side);
  const popSide = 2 * b.ballR * (data.popSide / data.popBall);
  for (const [x, yy] of b.balls) layers.push({ input: shadow, ...at(x, yy, b.shadow.side) });
  for (const [k, [x, yy]] of b.balls.entries()) {
    const f = FLAVOURS[k % FLAVOURS.length], side = Math.round(popSide * s), r = b.clipR * s;
    const clip = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${side}" height="${side}"><circle cx="${side / 2}" cy="${side / 2}" r="${r}" fill="#fff"/></svg>`);
    const pop = await sharp(await sharp(img(data.pops[f][b.variant[k]])).resize(side, side).png().toBuffer()).composite([{ input: clip, blend: 'dest-in' }]).png().toBuffer();
    layers.push({ input: pop, ...at(x, yy, popSide) });
  }
  for (const [x, yy] of b.balls) layers.push({ input: rim, ...at(x, yy, b.rim.side) });
  const pic = await sharp(img(b.picture)).resize(PW, PH).composite(layers.filter((l) => l.left > -1000)).png().toBuffer();
  comp.push({ input: pic, left: Math.round((W - PW) / 2), top: y });
  y += PH + 10;
}
await sharp({ create: { width: W, height: y + 10, channels: 3, background: PAGE } }).composite(comp).png().toFile(OUT);
console.log(`wrote ${OUT}, ${W}x${y + 10}`);
