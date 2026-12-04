import type { ReactNode } from 'react';

/*
 * The page's icons: one hand-drawn line set on a 24px grid, so they read as one family. Square line ends and mitred corners, like
 * every corner on the page (only the things that are round in life, a pop's ball, a camera lens, stay round). They draw in
 * currentColor at a 1.75 stroke, so each takes the colour of the text or button it sits in, and they are pure decoration:
 * aria-hidden, every one next to words that already say it. Styles: "Icons" in app/globals.css.
 */

export type IconName =
  | 'pop'
  | 'envelope'
  | 'phone'
  | 'calendar'
  | 'swatches'
  | 'gift'
  | 'steps'
  | 'arrow-down'
  | 'arrow-left'
  | 'retry'
  | 'undo'
  | 'trash'
  | 'copy'
  | 'shuffle'
  | 'chevron-down'
  | 'instagram'
  | 'tiktok'
  | 'viber'
  | 'whatsapp'
  | 'shield'
  | 'cake'
  | 'info'
  | 'document'
  | 'heart';

const paths: Record<IconName, ReactNode> = {
  // a cake pop held at a slant, the way a lollipop is drawn (upright, a ball on a stick reads as a map pin), with the two
  // drizzle stripes the real ones have
  pop: (
    <>
      <circle cx="14.5" cy="9.5" r="6.2" />
      <path d="M10.1 13.9L3.5 20.5" />
      <path d="M8.6 9.2c2.3-1.7 6.6-2.8 11.6-1M9.6 12.6c2.6-1.6 6.2-2.3 10.1-1.2" />
    </>
  ),
  envelope: (
    <>
      <path d="M3 5h18v14H3z" />
      <path d="M3 5.5l9 7 9-7" />
    </>
  ),
  // the classic handset, earpiece top left and mouthpiece bottom right, the way "call" is drawn everywhere
  phone: <path d="M3.5 5.5L7.5 3l3 5.5-2.5 2c1.2 2.4 3 4.3 5.5 5.5l2-2.5 5.5 3-2.5 4C11.5 20 4.5 13 3.5 5.5z" />,
  // a calendar with the chosen day marked
  calendar: (
    <>
      <path d="M3 5h18v16H3zM3 10h18M8 3v4M16 3v4" />
      <path d="M14 14h3v3h-3z" />
    </>
  ),
  // three flavours overlapping: mix them as you like
  swatches: (
    <>
      <circle cx="8.5" cy="9" r="4.5" />
      <circle cx="15.5" cy="9" r="4.5" />
      <circle cx="12" cy="15.2" r="4.5" />
    </>
  ),
  // a box with a bow: boxed and ready to give. Drawn 2 units high: the thin bow weighs little, so the box itself (lid to foot) is
  // what the eye centres on the text, and it sits on the middle of the frame
  gift: (
    <>
      <path d="M3 6h18v4H3zM5 10v9h14v-9M12 6v13" />
      <path d="M12 6C10.5 2.5 6.5 1.6 6.5 4 6.5 5.6 9 6 12 6zM12 6c1.5-3.5 5.5-4.4 5.5-2 0 1.6-2.5 2-5.5 2z" />
    </>
  ),
  // three things to do, one after the other
  steps: <path d="M3 4h3v3H3zM3 10.5h3v3H3zM3 17h3v3H3zM11 5.5h10M11 12h10M11 18.5h10" />,
  'arrow-down': <path d="M12 4v15M6 13.5l6 6 6-6" />,
  'arrow-left': <path d="M20 12H5M10.5 6l-6 6 6 6" />,
  retry: <path d="M19.5 12A7.5 7.5 0 1 1 17 6.4M18 2.5v4.5h-4.5" />,
  // the box builder's tools (components/box/): the arrow that turns back on itself, the bin, two sheets, the crossing arrows of a
  // shuffle, and the disclosure's chevron
  undo: (
    <>
      <path d="M8.5 13.5L4 9l4.5-4.5" />
      <path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H10" />
    </>
  ),
  trash: <path d="M3.5 6.5h17M9 6.5V3.5h6v3M5.5 6.5l1 14h11l1-14M10 10.5v6.5M14 10.5v6.5" />,
  copy: (
    <>
      <path d="M8.5 8.5h12v12h-12z" />
      <path d="M15.5 8.5v-5h-12v12h5" />
    </>
  ),
  shuffle: (
    <>
      <path d="M3 7h3.5c4.5 0 6.5 10 11 10H21M3 17h3.5c1.5 0 2.7-1.1 3.7-2.6M13.8 9.6C14.8 8.1 16 7 17.5 7H21" />
      <path d="M18 4l3 3-3 3M18 14l3 3-3 3" />
    </>
  ),
  'chevron-down': <path d="M6 9.5l6 6 6-6" />,
  // the Instagram glyph, as its own drawing keeps it: the rounded square, the lens, the flash
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8h.01" />
    </>
  ),
  // the TikTok glyph as a line: the note's stem and head, and the flag that curls off its top
  tiktok: <path d="M14 2.5v14a4.5 4.5 0 1 1-4.5-4.5M14 2.5c0 3.3 2.7 6 6 6" />,
  // the two order channels, told apart the way their own marks are: Viber a squarish speech bubble with its tail straight down
  // and a wave beside the handset, WhatsApp a round bubble with its tail out to the side. The handset is a line drawing (the
  // phone icon's outline would close up at this size), about 8 units in both, and each group sits on the middle of its bubble,
  // not of the frame. The tails' mitred tips land level, about 21.7, just short of the frame's foot.
  viber: (
    <>
      <path d="M7 17.9V20l3-2H16a5 5 0 0 0 5-5V8a5 5 0 0 0-5-5H8a5 5 0 0 0-5 5v5a5 5 0 0 0 4 4.9z" />
      <path d="M9.31 8.14L8.61 7 7.2 7.53c0 3.78 3.26 7.04 7.04 7.04l.53-1.41-1.14-.7" />
      <path d="M13 6.5a3.1 3.1 0 0 1 3.1 3.1" />
    </>
  ),
  whatsapp: (
    <>
      <path d="M5.04 16.38L3.5 20.5l4.91-1.3A8.5 8.5 0 1 0 5.04 16.38z" />
      <path d="M10.48 8.54L9.72 7.3l-1.52.57c0 4.09 3.51 7.6 7.6 7.6l.57-1.52-1.24-.76" />
    </>
  ),
  shield: <path d="M12 3l8 3v6c0 4.6-3.3 7.9-8 9-4.7-1.1-8-4.4-8-9V6z" />,
  // a celebration cake with one candle
  cake: (
    <>
      <path d="M3 21h18M5 21v-8h14v8" />
      <path d="M5 16.5c2.3 1.4 4.7 1.4 7 0s4.7-1.4 7 0" />
      <path d="M12 13V9.5" />
      <path d="M12 3.5c1 1.2 1.4 2.1 1 2.9a1.1 1.1 0 0 1-2 0c-.4-.8 0-1.7 1-2.9z" />
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 10.5v6M12 7v1.75" />
    </>
  ),
  // a page with a folded corner
  document: (
    <>
      <path d="M5.5 3.5h9l4 4v13h-13z" />
      <path d="M14.5 3.5v4h4M9 12h6M9 15.5h6" />
    </>
  ),
  heart: <path d="M12 20l-7.6-7.7a4.5 4.5 0 0 1 6.4-6.4L12 7.1l1.2-1.2a4.5 4.5 0 0 1 6.4 6.4z" />,
};

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg
      className={className ? `icon ${className}` : 'icon'}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="square"
      strokeLinejoin="miter"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
