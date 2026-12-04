import type { FlavourId } from '@/dictionaries';
import manifest from './photo-manifest.json';
import type { PopShape } from './pop-shape';

/**
 * The owners' photographs the site can show. lib/photo-manifest.json is written by scripts/photos/photos.mjs: run it again rather than
 * editing it. The words for a photo (its alt text) belong in the dictionaries, where it is used.
 */
export interface PhotoFile {
  src: string;
  width: number;
  height: number;
}

interface PhotoFiles {
  /** The file name it came in with, without its ending: "flavour-raspberry-1" */
  name: string;
  /** The last part of the name: several photos of the same thing, the best first */
  n: number;
  width: number;
  height: number;
  /** Narrowest first */
  avif: readonly PhotoFile[];
  webp: readonly PhotoFile[];
}

export type Photo = PhotoFiles &
  (
    | { kind: 'flavour' | 'cut'; flavour: FlavourId; shape: PopShape }
    | { kind: 'shape'; shape: PopShape }
    /** The three shapes side by side */
    | { kind: 'shapes' }
    | { kind: 'box'; size: number }
    | { kind: 'process'; step: 'rolled' | 'dipped' | 'finished' }
    | { kind: 'hero' }
  );
export type PhotoKind = Photo['kind'];

export const photos = manifest as readonly Photo[];

/** The photos of one kind, the best first */
export function photosOf<K extends PhotoKind>(kind: K, from: readonly Photo[] = photos): Extract<Photo, { kind: K }>[] {
  return from.filter((photo): photo is Extract<Photo, { kind: K }> => photo.kind === kind).sort((a, b) => a.n - b.n);
}

/** A srcset of one format: "/img/a.webp 400w, /img/b.webp 800w" */
export function srcSet(files: readonly PhotoFile[]): string {
  return files.map(({ src, width }) => `${src} ${width}w`).join(', ');
}
