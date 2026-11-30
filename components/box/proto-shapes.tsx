'use client';
/* eslint-disable @next/next/no-img-element -- small decorative thumbnails, as the rest of the builder draws them */

/*
 * PROTOTYPE (issue #51, branch prototype/pop-shapes; never merged). "How does each shape show in the menu on the right?"
 * Three answers, switched with ?shape=a|b|c (default a) and the floating bar at the bottom (development only):
 *   a  realistic thumbnails: each size row's picture is that shape, in the flavour's coating, growing a little small to large
 *   b  neutral line icons: one cream outline per shape, the same for every flavour; the flavour's round pop stays at its header
 *   c  the lineup: the three shapes stand side by side on one line, drawn to scale in the flavour's coating, each over its name,
 *      price and stepper (the rows become three columns)
 * The same mark goes on the "Fill and mix with" choice (a and c in the plain vanilla coating, as no flavour is chosen there yet).
 * Shapes by pop size id: mini = the round cake pop, classic = the disc, large = the cakesicle.
 */

import { useEffect, useId, useSyncExternalStore, type CSSProperties } from 'react';
import type { FlavourId } from '@/dictionaries';
import type { PopSize } from '@/lib/pop-size';
import { shapeMeta, shapeSrc, type Shape } from '@/lib/proto-shape-art';

export type ShapeVariant = 'a' | 'b' | 'c';
const VARIANTS: readonly ShapeVariant[] = ['a', 'b', 'c'];
const NAMES: Record<ShapeVariant, string> = { a: 'Realistic thumbnails', b: 'Neutral line icons', c: 'Lineup to scale' };
export const shapeOf: Record<PopSize, Shape> = { mini: 'round', classic: 'disc', large: 'cakesicle' };

const EVENT = 'proto-shape';
function read(): ShapeVariant {
  const v = new URLSearchParams(window.location.search).get('shape');
  return v === 'b' || v === 'c' ? v : 'a';
}
function subscribe(cb: () => void) {
  window.addEventListener('popstate', cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener('popstate', cb);
    window.removeEventListener(EVENT, cb);
  };
}
export function useShapeVariant(): ShapeVariant {
  return useSyncExternalStore(subscribe, read, () => 'a');
}
function go(v: ShapeVariant) {
  const url = new URL(window.location.href);
  url.searchParams.set('shape', v);
  window.history.replaceState(window.history.state, '', url);
  window.dispatchEvent(new Event(EVENT));
}

/** a: how tall each shape's head is drawn beside its row, CSS px: a little bigger each size (its stick comes on top, so the
    pictures are 59, 63 and 65 px tall, inside a 72 px row, all standing on its bottom) */
const HEAD_H: Record<Shape, number> = { round: 28, disc: 38, cakesicle: 47 };
/** and on the "Fill and mix with" choice */
const SEG_HEAD_H: Record<Shape, number> = { round: 19, disc: 26, cakesicle: 32 };

/** a: the realistic thumbnail beside a size row, drawn so its head is `head` px tall */
export function ShapeThumb({ flavour, size, head }: { flavour: FlavourId; size: PopSize; head?: number }) {
  const shape = shapeOf[size];
  const m = shapeMeta[shape];
  const height = Math.round((head ?? HEAD_H[shape]) / (m.headBottom - m.headTop));
  return (
    <img
      className="proto-thumb"
      src={shapeSrc[shape][flavour]}
      width={m.width}
      height={m.height}
      alt=""
      decoding="async"
      style={{ height, width: 'auto' }}
    />
  );
}

/** c: a shape drawn to scale (css px per cm `k`), standing on the lineup's line */
export function ShapeToScale({ flavour, size, k }: { flavour: FlavourId; size: PopSize; k: string }) {
  const shape = shapeOf[size];
  const m = shapeMeta[shape];
  return (
    <img
      className="proto-scale"
      src={shapeSrc[shape][flavour]}
      width={m.width}
      height={m.height}
      alt=""
      decoding="async"
      style={{ '--cm': m.cmHigh, '--k': k } as CSSProperties}
    />
  );
}

/** b: one cream outline per shape, drawn to one scale in a 32 x 44 box (the ball the smallest, the cakesicle the tallest) */
export function ShapeIcon({ size, className }: { size: PopSize; className?: string }) {
  const shape = shapeOf[size];
  const mask = `proto-disc-${useId().replace(/:/g, '')}`;
  return (
    <svg className={`proto-icon${className ? ` ${className}` : ''}`} viewBox="0 0 32 44" aria-hidden="true" focusable="false">
      {shape === 'round' && (
        <>
          <circle cx="16" cy="20" r="7" />
          <path d="M16 27v14" />
        </>
      )}
      {shape === 'disc' && (
        <>
          {/* the face, turned and leant back a little, and its thick edge showing along the top and right (the face's twin
              behind it, masked where the face covers it), as the thumbnails draw it */}
          <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="32" height="44">
            <rect width="32" height="44" fill="#fff" />
            <ellipse cx="13.5" cy="18.5" rx="8.6" ry="9.2" fill="#000" />
          </mask>
          <ellipse cx="16" cy="15.8" rx="8.6" ry="9.2" mask={`url(#${mask})`} />
          <ellipse cx="13.5" cy="18.5" rx="8.6" ry="9.2" />
          <path d="M13.5 27.7V41" />
        </>
      )}
      {shape === 'cakesicle' && (
        <>
          <path d="M9 31V10.5a7 7 0 0 1 14 0V29a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2Z" />
          <path d="M14.2 31v9.3a1.8 1.8 0 0 0 3.6 0V31" />
        </>
      )}
    </svg>
  );
}

/** The mark on a "Fill and mix with" choice */
export function SegMark({ variant, size }: { variant: ShapeVariant; size: PopSize }) {
  if (variant === 'b') return <ShapeIcon size={size} className="proto-segicon" />;
  if (variant === 'c') return <ShapeToScale flavour="vanilla" size={size} k="var(--segk)" />;
  return <ShapeThumb flavour="vanilla" size={size} head={SEG_HEAD_H[shapeOf[size]]} />;
}

/** The floating switcher: development only, obviously not part of the page */
export function ShapeSwitcher() {
  const v = useShapeVariant();
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest('input, textarea, [contenteditable]')) return;
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      const i = VARIANTS.indexOf(read());
      go(VARIANTS[(i + (e.key === 'ArrowRight' ? 1 : VARIANTS.length - 1)) % VARIANTS.length]);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);
  if (process.env.NODE_ENV === 'production') return null;
  const i = VARIANTS.indexOf(v);
  return (
    <div className="proto-switch" role="group" aria-label="Prototype variant">
      <button type="button" aria-label="Previous variant" onClick={() => go(VARIANTS[(i + 2) % 3])}>
        ‹
      </button>
      <span>
        <b>{v.toUpperCase()}</b>
        <i>{` ${NAMES[v]}`}</i>
      </span>
      <button type="button" aria-label="Next variant" onClick={() => go(VARIANTS[(i + 1) % 3])}>
        ›
      </button>
    </div>
  );
}
