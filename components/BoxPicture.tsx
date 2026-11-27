/* eslint-disable @next/next/no-img-element -- the box is layered from plain pictures placed in percentages (lib/box-art.ts);
   next/image would wrap each layer and re-derive sizes the layout already fixes. */
import type { CSSProperties, MouseEvent, PointerEvent } from 'react';
import type { FlavourId } from '@/dictionaries';
import type { BoxSize } from '@/lib/box';
import { boxArt, POP_SIDE_PER_BALL, popSrc, popVariant, slotScale, type PopLayer } from '@/lib/box-art';
import type { PopSize } from '@/lib/pop-size';

/*
 * Create your box: the box, drawn the way lib/box-art.ts says (#26 "Laying it out"). A wrapper the size of the box itself, the box
 * picture hung over it, then for each filled slot the layers its pop size has (lib/box-art.ts `pops`): a Classic's shadow under
 * every pop, the pops, the rims over them (a Classic's lip, a Mini's deep hole), and a Large's cast shadow over everything. Every
 * layer is in percentages of the picture, so the box scales smoothly to any width. Empty slots get nothing: the hole shows
 * through. Server-renderable (no hooks); the builder (components/BoxBuilder.tsx) passes a slot handler for the fill step.
 *
 * Every layer is one element per filled slot, keyed by slot, flavour and pop size and marked with data-slot, so the drop and lift
 * (#30, components/box/motion.ts) animate exactly that slot's pop, shadow and lip: a Large's cast is a .boxpic__shadow too (it
 * softens on hover and settles in on a drop like any shadow), only placed after the rims. A pop listed in `drops` carries data-drop
 * and its stagger delay for as long as it stays, so a later render never restarts its drop. The pop's per-slot size comes from CSS
 * `scale` (slotScale), never `transform`, which stays free for that motion (spec ruling 8).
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

/** A cast's clip to the box (lib/box-art.ts `box`: its shadow runs on up the inner wall, never onto the page): CSS inset() of the
    square of `side` on slot `slot`, drawn at CSS `scale` k (the clip is in the image's own frame, so it is scaled back) */
function castClip(size: BoxSize, slot: number, side: number, k: number): string {
  const art = boxArt[size];
  const [cx, cy] = art.balls[slot];
  const [bx0, by0, bx1, by1] = art.box;
  const inset = (v: number) => pct(Math.max(0, side / 2 - v / k) / side);
  return `inset(${inset(cy - by0)} ${inset(bx1 - cx)} ${inset(by1 - cy)} ${inset(cx - bx0)})`;
}

/** Which slot a point on the box falls in (a Large pop's disc around its slot centre: the biggest), or null. Coordinates relative to the wrapper. */
export function slotAt(size: BoxSize, x: number, y: number, width: number, height: number): number | null {
  const art = boxArt[size];
  const { x0, y0, w, h } = boxRect(size);
  const px = x0 + (x / width) * w;
  const py = y0 + (y / height) * h;
  let best: number | null = null;
  let bestD = Math.max(art.ballR * 1.08, art.pops.large.r); // a Large's whole disc, just under half the pitch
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
  slots: readonly ({ flavour: FlavourId; size: PopSize } | null)[];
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
  const filled = slots.flatMap((pop, slot) => (pop ? [{ slot, ...pop, key: `${slot}-${pop.flavour}-${pop.size}` }] : []));

  function click(e: MouseEvent<HTMLDivElement>) {
    // a screen reader's double-tap on the picture clicks its centre with detail 0: it must take out no pop (#27 item 3)
    if (!onSlot || e.detail === 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const slot = slotAt(size, e.clientX - rect.left, e.clientY - rect.top, rect.width, rect.height);
    if (slot !== null && slots[slot]) onSlot(slot);
  }

  /** The hover hint (#30 item 3; the stylesheet shows it to a mouse or trackpad only): the pop under the pointer lifts in CSS
      (:hover), and its shadow, a layer below every pop (a Large's above), is marked here to soften with it */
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

  /** One layer (shadow, rim or a Large's cast) for every filled slot whose pop size has it */
  const layer = (which: 'shadow' | 'rim' | 'cast') =>
    filled.flatMap(({ slot, size: pop, key }) => {
      const l: PopLayer | null = art.pops[pop][which];
      if (!l) return [];
      const k = l.follow && !flat ? slotScale[size][slot] : 1;
      return [
        <img
          key={`${which}-${key}`}
          className={which === 'rim' ? 'boxpic__rim' : 'boxpic__shadow'}
          data-slot={slot}
          data-drop={drop(slot)['data-drop']}
          src={l.src}
          style={{
            ...square(size, slot, l.side),
            ...(k !== 1 ? { scale: String(k) } : {}),
            ...(which === 'cast' ? { clipPath: castClip(size, slot, l.side, k) } : {}),
            ...drop(slot).delay,
          }}
          alt=""
          decoding="async"
          draggable={false}
        />,
      ];
    });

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
        {filled.map(({ slot, flavour, size: pop, key }) => {
          const { r, clip } = art.pops[pop];
          const side = 2 * r * POP_SIDE_PER_BALL;
          const k = flat ? 1 : slotScale[size][slot];
          // its clip circle (a hair inside a Classic's own edge, a Mini's edge), in the pop's own frame: so no resampled pop pixel
          // shows past its lip at any size or pixel ratio (the lip's layer alone left a hairline of the pop's colour on a phone). Set
          // as --clip, which the stylesheet applies to the pop (box.css); a lifting copy has none and rises whole.
          const clipVar: Vars = clip ? { '--clip': `circle(${pct((clip.follow ? clip.r : clip.r / k) / side)} at 50% 50%)` } : {};
          return (
            <img
              key={`pop-${key}`}
              className="boxpic__pop"
              data-slot={slot}
              data-flavour={flavour}
              data-pop-size={pop}
              data-drop={drop(slot)['data-drop']}
              src={popSrc[flavour][popVariant(size, slot)]}
              style={
                flat
                  ? { ...square(size, slot, side), ...clipVar }
                  : { ...square(size, slot, side), scale: String(k), ...clipVar, ...drop(slot).delay }
              }
              alt=""
              decoding="async"
              draggable={false}
            />
          );
        })}
        {layer('rim')}
        {layer('cast')}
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
