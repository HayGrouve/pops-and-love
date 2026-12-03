import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import sharp from 'sharp';
import { photos, photosOf, srcSet, type Photo } from '../../lib/photos';
import { BRAND_BG } from '../../lib/site';
import * as intake from '../../scripts/photos/photos.mjs';

const { checkPhoto, hasLocation, parseName, removePhoto, takeIn } = intake;

/** A soft gradient, so the pictures have something to compress */
async function picture(width: number, height: number, background = '#b02a55') {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="100%" height="100%" fill="${background}"/><circle cx="50%" cy="40%" r="30%" fill="#f4e6df"/></svg>`;
  return sharp(Buffer.from(svg)).removeAlpha();
}
const located = { IFD0: { Make: 'Phone' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '42/1 41/1 0/1' } };

function folders() {
  const dir = test.info().outputPath('photos');
  rmSync(dir, { recursive: true, force: true });
  const at = { drop: join(dir, 'drop'), out: join(dir, 'img'), manifest: join(dir, 'manifest.json') };
  for (const folder of [at.drop, at.out]) mkdirSync(folder, { recursive: true });
  const lines: string[] = [];
  return { ...at, lines, log: (line: string) => lines.push(line), saved: () => JSON.parse(readFileSync(at.manifest, 'utf8')) as Photo[] };
}

test.describe('names', () => {
  test('say what is in the photo', () => {
    expect(parseName('flavour-lemon-1.jpg')).toEqual({ name: 'flavour-lemon-1', kind: 'flavour', n: 1, flavour: 'lemon', shape: 'cakepop' });
    expect(parseName('Flavour-Lemon-Disc-2.JPG')).toMatchObject({ name: 'flavour-lemon-disc-2', shape: 'disc', n: 2 });
    expect(parseName('shape-cakesicle-1.png')).toMatchObject({ kind: 'shape', shape: 'cakesicle' });
    expect(parseName('cut-raspberry-3.webp')).toMatchObject({ kind: 'cut', flavour: 'raspberry' });
    expect(parseName('box-12-1.tiff')).toMatchObject({ kind: 'box', size: 12 });
    expect(parseName('hero-10.jpeg')).toEqual({ name: 'hero-10', kind: 'hero', n: 10 });
    expect(parseName('shapes-1.jpg')).toEqual({ name: 'shapes-1', kind: 'shapes', n: 1 });
    expect(parseName('process-dipped-1.jpg')).toMatchObject({ kind: 'process', step: 'dipped' });
  });
  for (const file of [
    'IMG_1234.jpg',
    'flavour-lemon.jpg',
    'flavour-cherry-1.jpg',
    'flavour-lemon-ball-1.jpg',
    'flavour-lemon-disc-x-1.jpg',
    'box-1.jpg',
    'box-big-1.jpg',
    'box-7-1.jpg',
    'box-26-1.jpg',
    'box-06-1.jpg',
    'shapes-disc-1.jpg',
    'hero-0.jpg',
    'hero-lemon-1.jpg',
    'process-mixing-1.jpg',
    'constructor-1.jpg',
    'hero-1.gif',
  ])
    test(`${file} is refused`, () => expect(parseName(file).error).toBeTruthy());
  test('a number with a zero in front: says how to write it', () => expect(parseName('hero-01.jpg').error).toContain('hero-1'));
  test('HEIC: says what to do', () => expect(parseName('hero-1.HEIC').error).toContain('JPEG'));
});

test.describe('checks', () => {
  const lemon = parseName('flavour-lemon-1.jpg');
  test('too small for its kind is refused', async () => {
    expect((await checkPhoto(await (await picture(1199, 1600)).jpeg().toBuffer(), lemon)).errors).toHaveLength(1);
    expect((await checkPhoto(await (await picture(1200, 1600)).jpeg().toBuffer(), lemon)).errors).toEqual([]);
    expect((await checkPhoto(await (await picture(1200, 1600)).jpeg().toBuffer(), parseName('hero-1.jpg'))).errors).toHaveLength(1);
  });
  test('a photo stored lying down counts the way it is seen', async () => {
    const lying = await (await picture(1600, 1200)).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    expect(await checkPhoto(lying, lemon)).toMatchObject({ width: 1200, height: 1600, warnings: [], errors: [] });
    expect((await checkPhoto(await (await picture(1600, 1200)).jpeg().toBuffer(), lemon)).warnings).toHaveLength(1);
  });
  test('colour: CMYK is refused, black and white is questioned', async () => {
    expect((await checkPhoto(await (await picture(1200, 1600)).toColourspace('cmyk').jpeg().toBuffer(), lemon)).errors).toHaveLength(1);
    expect((await checkPhoto(await (await picture(1200, 1600)).toColourspace('b-w').jpeg().toBuffer(), lemon)).warnings).toEqual(['black and white']);
  });
  test('the place it was taken is found', async () => {
    const exif = async (data: object) =>
      (await sharp(await (await picture(20, 20)).withExif(data).jpeg().toBuffer()).metadata()).exif!;
    expect(hasLocation(await exif(located))).toBe(true);
    expect(hasLocation(await exif({ IFD0: { Make: 'Phone' } }))).toBe(false);
    expect(hasLocation(Buffer.from('Exif'))).toBe(false);
  });
  test('a file that isn’t what its ending says is refused', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1300" height="1600"><rect width="9" height="9"/></svg>');
    expect((await checkPhoto(svg, { ...lemon, file: 'flavour-lemon-1.jpg' })).errors[0]).toContain('svg');
    expect((await checkPhoto(svg, lemon)).errors).toHaveLength(1);
    const png = await (await picture(1200, 1600)).png().toBuffer();
    expect((await checkPhoto(png, { ...lemon, file: 'flavour-lemon-1.jpg' })).errors[0]).toContain('png');
  });
  test('a file damaged half-way is refused', async () => {
    const whole = await (await picture(1200, 1600)).jpeg().toBuffer();
    expect((await checkPhoto(whole.subarray(0, whole.length / 2), lemon)).errors[0]).toContain('damaged');
  });
  test('a file that is no picture is refused, not thrown', async () => {
    expect((await checkPhoto(Buffer.from('not a picture'), lemon)).errors).toHaveLength(1);
  });
});

test.describe('taking photos in', () => {
  test.describe.configure({ timeout: 120_000 });

  test('writes every size in both formats, upright, with no metadata, and lists them', async () => {
    const at = folders();
    await (await picture(1500, 1250)).withExif(located).withMetadata({ orientation: 6 }).jpeg().toFile(join(at.drop, 'flavour-lemon-1.jpg'));
    const located2 = await sharp(join(at.drop, 'flavour-lemon-1.jpg')).metadata();
    expect(located2.orientation).toBe(6);
    const { failed } = await takeIn(at);
    expect(failed).toBe(0);
    const [photo] = at.saved();
    expect(photo).toMatchObject({ name: 'flavour-lemon-1', kind: 'flavour', flavour: 'lemon', shape: 'cakepop', width: 1250, height: 1500 });
    expect(photo.avif.map((file) => [file.width, file.height])).toEqual([
      [400, 480],
      [800, 960],
      [1200, 1440],
    ]);
    expect(photo.webp.map((file) => file.width)).toEqual([400, 800, 1200]);
    const files = [...photo.avif, ...photo.webp].map((file) => file.src);
    expect(readdirSync(at.out).map((file) => `/img/${file}`).sort()).toEqual([...files].sort());
    for (const src of files) {
      expect(src).toMatch(/^\/img\/photo-flavour-lemon-1-\d+-[0-9a-f]{8}\.(avif|webp)$/);
      const meta = await sharp(join(at.out, src.slice(5))).metadata();
      expect([meta.exif, meta.xmp, meta.iptc, meta.icc, meta.orientation]).toEqual(Array(5).fill(undefined));
      expect(meta.space).toBe('srgb');
    }
    expect(srcSet(photo.webp)).toMatch(/^\S+ 400w, \S+ 800w, \S+ 1200w$/);
  });

  test('colours outside sRGB are converted through the photo’s own profile', async () => {
    const at = folders();
    // a mid red in Display P3 is a stronger red in sRGB numbers
    const p3 = await sharp({ create: { width: 1200, height: 1200, channels: 3, background: { r: 180, g: 60, b: 60 } } })
      .withIccProfile('p3')
      .jpeg({ quality: 100 })
      .toBuffer();
    writeFileSync(join(at.drop, 'shape-disc-1.jpg'), p3);
    const raw = await sharp(p3).raw().toBuffer();
    await takeIn(at);
    const [photo] = at.saved();
    const written = await sharp(join(at.out, photo.webp[0].src.slice(5))).raw().toBuffer();
    for (let channel = 0; channel < 3; channel++) expect(Math.abs(written[channel] - raw[channel])).toBeLessThan(6);
    expect(written[0] - written[1]).toBeGreaterThan(100);
  });

  test('never enlarges, and a refused photo doesn’t stop the others', async () => {
    const at = folders();
    await (await picture(1300, 1250)).jpeg().toFile(join(at.drop, 'process-dipped-1.jpg'));
    await (await picture(300, 300)).jpeg().toFile(join(at.drop, 'cut-lemon-1.jpg'));
    writeFileSync(join(at.drop, 'IMG_1.jpg'), 'x');
    mkdirSync(join(at.drop, 'hero-3.jpg'));
    await (await picture(1300, 1250)).png().toFile(join(at.drop, 'process-dipped-1.png'));
    // the start of a real photo: its size reads fine, its picture doesn't
    const whole = await (await picture(1300, 1250)).jpeg().toBuffer();
    writeFileSync(join(at.drop, 'hero-1.jpg'), (await (await picture(2000, 2000)).jpeg().toBuffer()).subarray(0, 4000));
    writeFileSync(join(at.drop, 'cut-lemon-2.jpg'), whole.subarray(0, whole.length / 2));
    expect((await takeIn({ ...at, check: true })).failed).toBe(6);
    expect((await takeIn(at)).failed).toBe(6);
    expect(at.lines.at(-1)).toContain('1 photo taken in, 6 refused');
    expect(at.saved().map((photo) => [photo.name, photo.webp.map((file) => file.width)])).toEqual([['process-dipped-1', [640, 1080, 1300]]]);
    expect(at.lines.join('\n')).toContain('the same name as process-dipped-1.jpg');
    expect(at.lines.join('\n')).toContain('✗ hero-3.jpg\n    a folder: put the photos themselves here');
  });

  test('see-through parts take the page’s colour, never black or see-through', async () => {
    const at = folders();
    const image = sharp({ create: { width: 1200, height: 1200, channels: 4, background: { r: 255, g: 0, b: 0, alpha: 0 } } });
    await image.png().toFile(join(at.drop, 'shapes-1.png'));
    await takeIn(at);
    expect(at.lines.join('\n')).toContain('see-through');
    const { data, info } = await sharp(join(at.out, at.saved()[0].webp[0].src.slice(5))).raw().toBuffer({ resolveWithObject: true });
    expect(info.channels).toBe(3);
    const page = BRAND_BG.match(/[0-9a-f]{2}/gi)!.map((hex) => parseInt(hex, 16));
    for (let channel = 0; channel < 3; channel++) expect(Math.abs(data[channel] - page[channel])).toBeLessThan(10);
  });

  test('--check writes nothing', async () => {
    const at = folders();
    await (await picture(1300, 1250)).jpeg().toFile(join(at.drop, 'process-rolled-1.jpg'));
    await takeIn({ ...at, check: true });
    expect(readdirSync(at.out)).toEqual([]);
    expect(() => at.saved()).toThrow();
  });

  test('a new photo replaces its old files, an empty drop folder keeps everything, removing one takes its files', async () => {
    const at = folders();
    const file = join(at.drop, 'shape-disc-1.jpg');
    await (await picture(1200, 1200)).jpeg().toFile(file);
    await takeIn(at);
    const before = readdirSync(at.out);
    await takeIn(at);
    expect(readdirSync(at.out)).toEqual(before); // the same photo, the same names
    await (await picture(1200, 1200, '#61c0ad')).jpeg().toFile(file);
    await takeIn(at);
    const after = readdirSync(at.out);
    expect(after).toHaveLength(before.length);
    expect(after.some((name) => before.includes(name))).toBe(false);
    rmSync(file);
    await takeIn(at);
    expect(readdirSync(at.out)).toEqual(after);
    expect(at.saved()).toHaveLength(1);
    expect(() => removePhoto({ ...at, name: 'hero-9' })).toThrow('no photo called hero-9');
    removePhoto({ ...at, name: 'shape-disc-1' });
    expect(readdirSync(at.out)).toEqual([]);
    expect(at.saved()).toEqual([]);
  });
});

test('pnpm photos: an unknown flag or name stops it with a plain line', () => {
  const run = (...args: string[]) => spawnSync(process.execPath, ['scripts/photos/photos.mjs', ...args], { encoding: 'utf8' });
  for (const args of [['--chek'], ['--check', 'x'], ['--remove'], ['--remove', 'hero-99']]) {
    const { status, stderr, stdout } = run(...args);
    expect(status, args.join(' ')).toBe(1);
    expect(stderr).not.toMatch(/\bat .*photos\.mjs/);
    expect(stdout).toBe('');
  }
  expect(run('--remove', 'hero-99').stderr).toContain('no photo called hero-99');
});

test('the site’s list: every photo’s files exist, the best of a kind first', () => {
  for (const photo of photos) for (const { src } of [...photo.avif, ...photo.webp]) expect(readdirSync('public/img')).toContain(src.slice(5));
  const base = { width: 1, height: 1, avif: [], webp: [] };
  const list: Photo[] = [
    { ...base, name: 'hero-2', kind: 'hero', n: 2 },
    { ...base, name: 'box-6-1', kind: 'box', size: 6, n: 1 },
    { ...base, name: 'hero-1', kind: 'hero', n: 1 },
  ];
  expect(photosOf('hero', list).map((photo) => photo.name)).toEqual(['hero-1', 'hero-2']);
  expect(photosOf('box', list)[0].size).toBe(6);
});
