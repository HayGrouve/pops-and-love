// Takes in the owners' photographs: checks each one, strips its metadata (the place it was taken, the phone), and writes the sizes the
// site serves. The drop folder, the file names and what is checked are in scripts/photos/README.md.
//
//   pnpm photos                 checks scripts/photos/drop, writes public/img/photo-* and lib/photo-manifest.json
//   pnpm photos --check         only checks
//   pnpm photos --remove NAME   takes a photo off the site, e.g. --remove hero-1
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import sharp from 'sharp';

// run from the repository's root, as the other scripts are
const listIn = (file, name) => JSON.parse(readFileSync(file, 'utf8').match(new RegExp(`${name} = (\\[[^\\]]*\\])`))[1].replace(/'/g, '"'));
const FLAVOURS = listIn('dictionaries/types.ts', 'flavourIds');
const BOX_SIZES = listIn('lib/box.ts', 'drawnSizes');
const SHAPES = ['cakepop', 'disc', 'cakesicle'];
const STEPS = ['rolled', 'dipped', 'finished'];
/** The endings it takes, and what sharp calls each */
const READS = { '.jpg': 'jpeg', '.jpeg': 'jpeg', '.png': 'png', '.webp': 'webp', '.tif': 'tiff', '.tiff': 'tiff', '.avif': 'heif' };
/** The page's colour (lib/site.ts BRAND_BG): what shows where a photo is see-through */
const BACKGROUND = '#1F0D17';

/** Per kind: the shortest side it needs, the shape it should have, and the widths it is written in (never enlarged) */
const KINDS = {
  flavour: { min: 1200, fits: 'portrait', widths: [400, 800, 1200] },
  shape: { min: 1200, fits: 'portrait', widths: [400, 800, 1200] },
  shapes: { min: 1200, fits: 'any', widths: [640, 1080, 1600] },
  cut: { min: 1200, fits: 'any', widths: [400, 800, 1200] },
  box: { min: 1600, fits: 'any', widths: [640, 1080, 1600] },
  hero: { min: 1800, fits: 'any', widths: [640, 1080, 1600, 2400] },
  process: { min: 1200, fits: 'any', widths: [640, 1080, 1600] },
};

/**
 * What a file name says: the photo's name, kind and what is in it; or why it can't be read
 * @returns {{ name?: string, kind?: string, n?: number, flavour?: string, shape?: string, size?: number, step?: string, error?: string }}
 */
export function parseName(file) {
  const ext = extname(file).toLowerCase();
  if (['.heic', '.heif'].includes(ext)) return { error: 'HEIC can’t be read: export it as a JPEG at full size' };
  if (!Object.hasOwn(READS, ext)) return { error: `not a picture this reads (${Object.keys(READS).join(' ')})` };
  const name = file.slice(0, -ext.length).toLowerCase();
  const [kind, ...parts] = name.split('-');
  const n = Number(parts.pop());
  if (!Object.hasOwn(KINDS, kind)) return { error: 'not a name this knows (scripts/photos/README.md)' };
  if (!/-[1-9]\d*$/.test(name)) {
    const number = name.match(/-0+([1-9]\d*)$/)?.[1];
    return { error: number ? `write the number without a zero in front: ${name.replace(/-0+\d+$/, `-${number}`)}` : 'the name must end in a number from 1, e.g. hero-1' };
  }
  const photo = { name, kind, n };
  const [first, second] = parts;
  const bad = (what) => ({ error: `"${name}": ${what}` });
  if (kind === 'flavour' || kind === 'cut') {
    if (!FLAVOURS.includes(first)) return bad(`the flavour must be one of ${FLAVOURS.join(', ')}`);
    if (second !== undefined && !SHAPES.includes(second)) return bad(`the shape must be one of ${SHAPES.join(', ')}`);
    if (parts.length > 2) return bad('too many parts');
    return { ...photo, flavour: first, shape: second ?? 'cakepop' };
  }
  if (kind === 'shape') {
    if (!SHAPES.includes(first) || parts.length > 1) return bad(`the shape must be one of ${SHAPES.join(', ')}`);
    return { ...photo, shape: first };
  }
  if (kind === 'box') {
    const size = Number(first);
    if (!BOX_SIZES.includes(size) || String(size) !== first || parts.length > 1) return bad(`write how many pops the box holds (${BOX_SIZES.join(', ')}), e.g. box-12-1`);
    return { ...photo, size };
  }
  if (kind === 'process') {
    if (!STEPS.includes(first) || parts.length > 1) return bad(`the step must be one of ${STEPS.join(', ')}`);
    return { ...photo, step: first };
  }
  return parts.length > 0 ? bad(`write just ${kind} and a number, e.g. ${kind}-1`) : photo;
}

/** A photo against what the site needs: `errors` keep it off the site, `warnings` are for a person to look at. It is read to its last
    pixel, so a file damaged half-way is found here too. */
export async function checkPhoto(input, photo) {
  const errors = [];
  const warnings = [];
  let meta;
  try {
    meta = await sharp(input).metadata();
    const format = READS[extname(photo.file ?? '').toLowerCase()];
    if (!Object.values(READS).includes(meta.format) || (format && meta.format !== format))
      return { errors: [`not a ${extname(photo.file ?? '') || 'picture this reads'}: inside it is ${meta.format}. Ask for the original file`], warnings };
    await sharp(input, { failOn: 'warning' }).stats();
  } catch (error) {
    return { errors: [`damaged, or not a picture: ${error.message.split('\n')[0]}`], warnings };
  }
  const { min, fits } = KINDS[photo.kind];
  // as it is seen: cameras store many portraits lying down, with a note to turn them
  const { width, height } = meta.autoOrient;
  if (Math.min(width, height) < min) errors.push(`${width}×${height}: the shorter side must be at least ${min} px. Ask for the original file`);
  if (fits === 'portrait' && width > height) warnings.push(`${width}×${height}: a pop on its stick should be taller than wide`);
  if (width / height > 2.5 || height / width > 2.5) warnings.push(`${width}×${height}: very long and thin, check it isn’t a screenshot`);
  if (meta.space === 'cmyk') errors.push('CMYK (a print file): ask for the original, or export it as sRGB');
  else if (meta.space === 'b-w') warnings.push('black and white');
  else if (!meta.icc && meta.space !== 'srgb') warnings.push(`colour space ${meta.space}, no profile: compare its colours with the original`);
  if (meta.hasAlpha) warnings.push('it has see-through parts: they take the page’s colour');
  return { errors, warnings, width, height, located: !!meta.exif && hasLocation(meta.exif) };
}

/** Whether EXIF data has a GPS section (tag 0x8825 in its first directory) */
export function hasLocation(exif) {
  const tiff = exif.subarray(0, 4).toString('latin1') === 'Exif' ? exif.subarray(6) : exif;
  if (tiff.length < 8) return false;
  const little = tiff.toString('latin1', 0, 2) === 'II';
  const u16 = (at) => (at + 2 > tiff.length ? 0 : little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const start = little ? tiff.readUInt32LE(4) : tiff.readUInt32BE(4);
  for (let i = 0; i < u16(start); i++) if (u16(start + 2 + i * 12) === 0x8825) return true;
  return false;
}

/** The photo turned upright, in sRGB, without metadata, in one width and format */
async function render(input, width, format) {
  // sharp converts to sRGB through the photo's own colour profile, and writes no metadata unless asked to
  const image = sharp(input).autoOrient().flatten({ background: BACKGROUND }).resize({ width, withoutEnlargement: true }).toColourspace('srgb');
  const out = format === 'avif' ? image.avif({ quality: 58, effort: 5 }) : image.webp({ quality: 80, effort: 5, smartSubsample: true });
  const data = await out.toBuffer();
  const left = await sharp(data).metadata();
  if (left.exif || left.xmp || left.iptc || left.icc) throw new Error('metadata left in the written file');
  return { data, width: left.width, height: left.height };
}

const readManifest = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : []);
const writeManifest = (path, photos) =>
  writeFileSync(path, `${JSON.stringify(photos.toSorted((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true })), null, 2)}\n`);
const filesOf = (photo) => [...photo.avif, ...photo.webp].map(({ src }) => src.split('/').pop());

/**
 * Takes in every picture in `drop`. A photo already in the manifest is replaced by a new one of the same name and otherwise stays:
 * the drop folder isn't in the repository, so an empty one doesn't mean "no photos".
 */
export async function takeIn({ drop, out, manifest, check = false, log = console.log }) {
  const entries = readdirSync(drop, { withFileTypes: true }).filter(({ name }) => !name.startsWith('.'));
  const folders = new Set(entries.filter((entry) => entry.isDirectory()).map(({ name }) => name));
  const files = entries.map(({ name }) => name).sort();
  const photos = new Map(readManifest(manifest).map((photo) => [photo.name, photo]));
  const taken = new Map();
  let failed = 0;
  for (const file of files) {
    const photo = parseName(file);
    const fail = (errors) => {
      failed++;
      log(`✗ ${file}`);
      for (const error of errors) log(`    ${error}`);
    };
    if (folders.has(file)) {
      fail(['a folder: put the photos themselves here']);
      continue;
    }
    if (photo.error) {
      fail([photo.error]);
      continue;
    }
    if (taken.has(photo.name)) {
      fail([`the same name as ${taken.get(photo.name)}`]);
      continue;
    }
    const input = join(drop, file);
    const { errors, warnings, width, height, located } = await checkPhoto(input, { ...photo, file });
    if (errors.length > 0) {
      fail(errors);
      continue;
    }
    const accept = () => {
      taken.set(photo.name, file);
      log(`✓ ${file}  ${width}×${height}${located ? ', location removed' : ''}`);
      for (const warning of warnings) log(`    look: ${warning}`);
    };
    if (check) {
      accept();
      continue;
    }

    const { widths } = KINDS[photo.kind];
    const entry = { ...photo, width, height, avif: [], webp: [] };
    const fitting = [...new Set(widths.map((w) => Math.min(w, width)))];
    const written = [];
    try {
      // every size first, then the files: a photo that can't be written leaves nothing behind
      for (const format of ['avif', 'webp']) {
        for (const w of fitting) {
          const { data, ...size } = await render(input, w, format);
          const hash = createHash('sha256').update(data).digest('hex').slice(0, 8);
          const name = `photo-${photo.name}-${w}-${hash}.${format}`;
          written.push({ name, data });
          entry[format].push({ src: `/img/${name}`, ...size });
        }
      }
    } catch (error) {
      fail([`can’t be converted: ${error.message.split('\n')[0]}`]);
      continue;
    }
    mkdirSync(out, { recursive: true });
    for (const { name, data } of written) writeFileSync(join(out, name), data);
    accept();
    const before = photos.get(photo.name);
    photos.set(photo.name, entry);
    // the manifest first: a run that stops half-way never leaves it naming a file that is gone
    writeManifest(manifest, [...photos.values()]);
    for (const old of before ? filesOf(before) : []) if (!filesOf(entry).includes(old)) rmSync(join(out, old), { force: true });
  }
  log(`\n${taken.size} ${taken.size === 1 ? 'photo' : 'photos'} ${check ? 'fine' : 'taken in'}, ${failed} refused.`);
  return { failed, photos: [...photos.values()] };
}

/** Takes a photo off the site: out of the manifest, and its files */
export function removePhoto({ name, out, manifest }) {
  const photos = readManifest(manifest);
  const photo = photos.find((other) => other.name === name);
  if (!photo) throw new Error(`no photo called ${name}`);
  writeManifest(manifest, photos.filter((other) => other !== photo));
  for (const file of filesOf(photo)) rmSync(join(out, file), { force: true });
}

const USAGE = `pnpm photos                 take in the photos in scripts/photos/drop
pnpm photos --check         only check them
pnpm photos --remove NAME   take a photo off the site, e.g. --remove hero-1`;

async function main(args) {
  const out = 'public/img';
  const manifest = 'lib/photo-manifest.json';
  const stop = (message) => {
    console.error(message);
    process.exitCode = 1;
  };
  if (args[0] === '--remove' && args.length === 2) {
    try {
      removePhoto({ name: args[1], out, manifest });
      console.log(`${args[1]} is off the site.`);
    } catch (error) {
      const names = readManifest(manifest).map((photo) => photo.name);
      stop(`${error.message}. ${names.length > 0 ? `On the site: ${names.join(', ')}` : 'There are no photos on the site.'}`);
    }
    return;
  }
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) return stop(`Not understood: ${args.join(' ')}\n\n${USAGE}`);
  const drop = 'scripts/photos/drop';
  mkdirSync(drop, { recursive: true });
  const { failed } = await takeIn({ drop, out, manifest, check: args.includes('--check') });
  if (failed > 0) process.exitCode = 1;
}

// the tests import this file; only running it does anything
if (process.argv[1]?.endsWith('photos.mjs')) main(process.argv.slice(2));
