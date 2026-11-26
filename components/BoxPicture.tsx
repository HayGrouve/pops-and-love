/* eslint-disable @next/next/no-img-element -- the box is layered from plain pictures placed in percentages (lib/box-art.ts);
   next/image would wrap each layer and re-derive sizes the layout already fixes. */
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import type { FlavourId } from '@/dictionaries';
import type { BoxSize } from '@/lib/box';
import { boxArt, POP_SIDE_PER_BALL, popSrc, popVariant, slotScale } from '@/lib/box-art';

/*
 * Create your box: the box, drawn the way lib/box-art.ts says (#26 "Laying it out"). A wrapper the size of the box itself, the box
 * picture hung over it, then for each filled slot its shadow, its pop and the hole's lip over the pop, every layer in percentages of
 * the picture, so the box scales smoothly to any width. Empty slots get nothing: the hole shows through. Server-renderable (no
 * hooks); the builder (components/BoxBuilder.tsx) passes a slot handler for the fill step.
 *
 * Every layer is one element per filled slot, keyed by slot and flavour and marked with data-slot, so the drop and lift (#30,
 * components/box/motion.ts) animate exactly that slot's pop, shadow and lip: a pop listed in `drops` carries data-drop and its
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

/** Which slot a point on the box falls in (a pop's disc around its slot centre), or null. Coordinates relative to the wrapper. */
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
  slots: readonly (FlavourId | null)[];
  /** The box's label (#27: one role="img" that sums it up). Without one the picture is decoration (the strip). */
  label?: string;
  /** A pointer tap on a filled slot's pop (the fill step). Clicks from assistive technology (detail 0) never reach it. */
  onSlot?: (slot: number) => void;
  /** Every pop at its plain size, without the per-slot variation (the strip's small copy) */
  flat?: boolean;
  /** The pops going in (slot → delay, ms): they drop (the strip's only fade, at once). Omitted: everything is simply there. */
  drops?: ReadonlyMap<number, number>;
  className?: string;
}

export function BoxPicture({ size, slots, label, onSlot, flat, drops, className }: BoxPictureProps) {
  const art = boxArt[size];
  const { x0, y0, w, h } = boxRect(size);
  const filled = slots.flatMap((flavour, slot) => (flavour ? [{ slot, flavour }] : []));
  const popSide = 2 * art.ballR * POP_SIDE_PER_BALL;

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
        {filled.map(({ slot, flavour }) => (
          <img
            key={`shadow-${slot}-${flavour}`}
            className="boxpic__shadow"
            data-slot={slot}
            data-drop={drop(slot)['data-drop']}
            src={art.shadow}
            style={{ ...square(size, slot, art.shadowSide), ...drop(slot).delay }}
            alt=""
            decoding="async"
            draggable={false}
          />
        ))}
        {filled.map(({ slot, flavour }) => (
          <img
            key={`pop-${slot}-${flavour}`}
            className="boxpic__pop"
            data-slot={slot}
            data-flavour={flavour}
            data-drop={drop(slot)['data-drop']}
            src={popSrc[flavour][popVariant(size, slot)]}
            style={
              flat
                ? square(size, slot, popSide)
                : { ...square(size, slot, popSide), scale: String(slotScale[size][slot]), ...drop(slot).delay }
            }
            alt=""
            decoding="async"
            draggable={false}
          />
        ))}
        {filled.map(({ slot, flavour }) => (
          <img
            key={`rim-${slot}-${flavour}`}
            className="boxpic__rim"
            data-slot={slot}
            data-drop={drop(slot)['data-drop']}
            src={art.rim}
            style={{ ...square(size, slot, art.rimSide), ...drop(slot).delay }}
            alt=""
            decoding="async"
            draggable={false}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * An empty box drawn to scale in CSS, for the size cards on step 1: the box's shape and its holes where the picture has them. Not the
 * box picture itself, which is fetched only once its size is chosen (#26, #31).
 */
export function BoxThumb({ size }: { size: BoxSize }) {
  const art = boxArt[size];
  const { x0, y0, w, h } = boxRect(size);
  return (
    <span className="boxthumb" style={boxVars(size)} data-size={size} aria-hidden="true">
      {art.balls.map(([cx, cy], i) => (
        <span
          key={i}
          className="boxthumb__hole"
          style={{
            left: pct((cx - x0 - art.holeR) / w),
            top: pct((cy - y0 - art.holeR) / h),
            width: pct((2 * art.holeR) / w),
          }}
        />
      ))}
    </span>
  );
}
