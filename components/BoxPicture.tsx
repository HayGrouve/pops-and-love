/* eslint-disable @next/next/no-img-element -- the box is layered from plain pictures placed in percentages (lib/box-art.ts);
   next/image would wrap each layer and re-derive sizes the layout already fixes. */
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import type { BoxSize, Pop } from '@/lib/box';
import { boxArt, POP_SIDE_PER_BALL, popSrc, popVariant, slotScale } from '@/lib/box-art';
import type { PopShape } from '@/lib/pop-shape';
import { shapeMetrics, shapeSrc } from '@/lib/shape-art';

/*
 * Create your box: the box, drawn the way lib/box-art.ts says (#26 "Laying it out"). A wrapper the size of the box itself, the box
 * picture hung over it, then the shadows under every pop, the pops, and the lips over them. While filling every slot shows the same
 * round pop; on "Your box" (`shapes`) a disc or a cakesicle is drawn as itself, its head lying face up over its hole, sized to the
 * slot rather than to scale (docs/adr/0002). Every layer is in percentages of the picture, so the box scales smoothly to any width. Empty slots get nothing: the hole
 * shows through. Server-renderable (no hooks); the builder (components/BoxBuilder.tsx) passes a slot handler for the fill step.
 *
 * Every layer is one element per filled slot, keyed by slot, flavour and pop shape and marked with data-slot, so the drop and lift
 * (#30, components/box/motion.ts) animate exactly that slot's pop, shadow and lip. A pop listed in `drops` carries data-drop and its
 * stagger delay for as long as it stays, so a later render never restarts its drop. The pop's per-slot size comes from CSS `scale`
 * (slotScale), never `transform`, which stays free for that motion (spec ruling 8).
 */

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const pct = (value: number) => `${Number((value * 100).toFixed(4))}%`;

/** The box rectangle's size inside its picture, px */
function boxRect(size: BoxSize) {
  const [x0, y0, x1, y1] = boxArt[size].box;
  return { x0, y0, w: x1 - x0, h: y1 - y0 };
}

/** The custom properties a box's CSS sizes it by: its ratio, columns and rows (landscape on every screen, #25) */
export function boxVars(size: BoxSize): Vars {
  const { w, h } = boxRect(size);
  const { cols, rows } = boxArt[size];
  return { '--ratio': Number((w / h).toFixed(5)), '--cols': cols, '--rows': rows };
}

/** A square layer of `side` px centred on slot `slot`, in percentages of the picture */
function square(size: BoxSize, slot: number, side: number): CSSProperties {
  const art = boxArt[size];
  const [cx, cy] = art.balls[slot];
  return {
    left: pct((cx - side / 2) / art.width),
    top: pct((cy - side / 2) / art.height),
    width: pct(side / art.width),
    height: pct(side / art.height),
  };
}

/** The flat shapes' height against the closest two slots' distance: a disc never meets its neighbour, nor two cakesicles in a honeycomb */
const SHAPE_FIT: Partial<Record<PopShape, number>> = { disc: 0.94, cakesicle: 0.86 };

/** What of a flat shape's picture shows, px of the picture (lib/shape-art.ts, the same in every flavour): the disc's round head without
    the collar it meets its stick in, and the cakesicle down to just above where its stick shows */
const FLAT_HEAD: Partial<Record<PopShape, { left: number; top: number; right: number; bottom: number; round?: boolean }>> = {
  disc: { left: 6, top: 6, right: 240, bottom: 240, round: true },
  cakesicle: { left: 6, top: 5, right: 174, bottom: 294.5 },
};

/** The distance between the closest two slot centres, px of the picture */
function pitch(size: BoxSize): number {
  const { balls } = boxArt[size];
  let best = Infinity;
  balls.forEach(([x, y], i) => balls.slice(i + 1).forEach(([u, v]) => (best = Math.min(best, Math.hypot(u - x, v - y)))));
  return best;
}

/** A disc's or a cakesicle's picture from the menu, its head centred on its slot and `fit` of the pitch tall: where the whole picture
    goes, in percentages, and the clip that leaves only the head */
function flatShape(size: BoxSize, slot: number, shape: PopShape, fit: number): { frame: CSSProperties; clipPath: string } {
  const { width, height } = shapeMetrics[shape];
  const head = FLAT_HEAD[shape]!;
  const k = (fit * pitch(size)) / (head.bottom - head.top);
  const art = boxArt[size];
  const [cx, cy] = art.balls[slot];
  const [hx, hy] = [(head.left + head.right) / 2, (head.top + head.bottom) / 2];
  const r = (head.right - head.left) / 2 + 0.5; // its anti-aliased rim inside
  return {
    frame: { left: pct((cx - hx * k) / art.width), top: pct((cy - hy * k) / art.height), width: pct((width * k) / art.width), height: pct((height * k) / art.height) },
    // a circle's radius in percentages is of the picture's diagonal over √2
    clipPath: head.round
      ? `circle(${pct(r / Math.sqrt((width ** 2 + height ** 2) / 2))} at ${pct(hx / width)} ${pct(hy / height)})`
      : `inset(0 0 ${pct((height - head.bottom) / height)} 0)`,
  };
}

/** Which slot a point on the box falls in (a pop's disc round its slot centre, a touch generous), or null. Coordinates relative to
    the wrapper. */
export function slotAt(size: BoxSize, x: number, y: number, width: number, height: number): number | null {
  const art = boxArt[size];
  const { x0, y0, w, h } = boxRect(size);
  const px = x0 + (x / width) * w;
  const py = y0 + (y / height) * h;
  let best: number | null = null;
  let bestD = art.ballR * 1.08;
  art.balls.forEach(([cx, cy], i) => {
    const d = Math.hypot(px - cx, py - cy);
    if (d < bestD) {
      best = i;
      bestD = d;
    }
  });
  return best;
}

interface BoxPictureProps {
  size: BoxSize;
  /** One entry per slot, in slot order (row by row from the top left): its pop, or null for an empty slot */
  slots: readonly (Pop | null)[];
  /** The box's label (#27: one role="img" that sums it up). Without one the picture is decoration (the strip). */
  label?: string;
  /** A pointer tap on a filled slot's pop (the fill step). Clicks from assistive technology (detail 0) never reach it. */
  onSlot?: (slot: number) => void;
  /** Every pop at its plain size, without the per-slot variation (the strip's small copy) */
  flat?: boolean;
  /** Each pop drawn as its shape ("Your box") */
  shapes?: boolean;
  /** The pops going in (slot → delay, ms): they drop (the strip's only fade, at once). Omitted: everything is simply there. */
  drops?: ReadonlyMap<number, number>;
  className?: string;
}

export function BoxPicture({ size, slots, label, onSlot, flat, shapes, drops, className }: BoxPictureProps) {
  const art = boxArt[size];
  const { x0, y0, w, h } = boxRect(size);
  const filled = slots.flatMap((pop, slot) => (pop ? [{ slot, ...pop, key: `${slot}-${pop.flavour}-${pop.shape}` }] : []));
  // a flat shape lies over its hole: no shadow into it, no lip over it
  const inHole = filled.filter(({ shape }) => !shapes || !SHAPE_FIT[shape]);
  const side = 2 * art.ballR * POP_SIDE_PER_BALL;

  function click(e: MouseEvent<HTMLDivElement>) {
    // a screen reader's double-tap on the picture clicks its centre with detail 0: it must take out no pop (#27 item 3)
    if (!onSlot || e.detail === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const slot = slotAt(size, e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    if (slot !== null && slots[slot]) onSlot(slot);
  }

  /** The hover hint (#30 item 3; the stylesheet shows it to a mouse or trackpad only): the pop under the pointer lifts in CSS
      (:hover), and its shadow, a layer below every pop, is marked here to soften with it */
  function hover(e: PointerEvent<HTMLDivElement>, on: boolean) {
    const slot = (e.target as Element).closest?.('.boxpic__pop')?.getAttribute('data-slot');
    if (slot) e.currentTarget.querySelector(`.boxpic__shadow[data-slot="${slot}"]`)?.toggleAttribute('data-hover', on);
  }

  /** A going-in pop's layers: data-drop, and its delay in the big box */
  const drop = (slot: number): { 'data-drop'?: ''; delay?: CSSProperties } => {
    const delay = drops?.get(slot);
    if (delay === undefined) return {};
    return { 'data-drop': '', delay: !flat && delay > 0 ? { animationDelay: `${delay}ms` } : undefined };
  };

  /** The shadow or the rim, for every filled slot: the hole's, so it keeps its size whatever the slot's pop scale */
  const layer = (which: 'shadow' | 'rim') =>
    inHole.map(({ slot, key }) => (
      <img
        key={`${which}-${key}`}
        className={`boxpic__${which}`}
        data-slot={slot}
        data-drop={drop(slot)['data-drop']}
        src={art[which].src}
        style={{ ...square(size, slot, art[which].side), ...drop(slot).delay }}
        alt=""
        decoding="async"
        draggable={false}
      />
    ));
  // its clip circle, whatever the pop's own scale: under the middle of the lip, which hides it even when a browser draws the pop half a
  // pixel off its hole, and a quarter of a screen pixel inside that, for a box drawn small (a phone's, where the lip is under a pixel
  // wide). Set as --clip, which the stylesheet applies to the pop (box.css); a lifting copy has none and rises whole.
  const clip = (scale: number): Vars => ({ '--clip': `circle(calc(${pct(art.clipR / side / scale)} - 0.25px) at 50% 50%)` });

  return (
    <div
      className={`boxpic${onSlot ? ' boxpic--live' : ''}${className ? ` ${className}` : ''}`}
      style={boxVars(size)}
      data-size={size}
      {...(label ? { role: 'img', 'aria-label': label } : {})}
      onClick={onSlot ? click : undefined}
      onPointerOver={onSlot ? (e) => hover(e, true) : undefined}
      onPointerOut={onSlot ? (e) => hover(e, false) : undefined}
    >
      <div
        className="boxpic__pic"
        style={{ left: pct(-x0 / w), top: pct(-y0 / h), width: pct(art.width / w), height: pct(art.height / h) }}
      >
        <img className="boxpic__plate" src={art.picture} width={art.width} height={art.height} alt="" decoding="async" draggable={false} />
        {layer('shadow')}
        {filled.map(({ slot, flavour, shape, key }) => {
          const fit = shapes ? SHAPE_FIT[shape] : undefined;
          if (fit) {
            const { frame, clipPath } = flatShape(size, slot, shape, fit);
            // the shadow on the wrapper: on the picture itself, the clip would cut it off
            return (
              <span key={`pop-${key}`} className="boxpic__pop boxpic__pop--flat" data-slot={slot} data-flavour={flavour} data-pop-shape={shape} style={frame}>
                <img src={shapeSrc[shape][flavour]} style={{ clipPath }} alt="" decoding="async" draggable={false} />
              </span>
            );
          }
          return (
            <img
              key={`pop-${key}`}
              className="boxpic__pop"
              data-slot={slot}
              data-flavour={flavour}
              data-pop-shape={shape}
              data-drop={drop(slot)['data-drop']}
              src={popSrc[flavour][popVariant(size, slot)]}
              style={
                flat
                  ? { ...square(size, slot, side), ...clip(1) }
                  : { ...square(size, slot, side), scale: String(slotScale[size][slot]), ...clip(slotScale[size][slot]), ...drop(slot).delay }
              }
              alt=""
              decoding="async"
              draggable={false}
            />
          );
        })}
        {layer('rim')}
      </div>
    </div>
  );
}
