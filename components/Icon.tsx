import type { ReactNode } from 'react';

/*
 * The page's icons: one hand-drawn line set on a 24px grid, so they read as one family. Square line ends and mitred corners, like
 * every corner on the page (only the things that are round in life, a pop's ball, a camera lens, stay round). They draw in
 * currentColor at a 1.75 stroke, so each takes the colour of the text or button it sits in, and they are pure decoration:
 * aria-hidden, every one next to words that already say it. Styles: "Icons" in app/globals.css.
 */

export type IconName =
  | 'pop'
  | 'whisk'
  | 'list'
  | 'envelope'
  | 'calendar'
  | 'swatches'
  | 'gift'
  | 'arrow-down'
  | 'arrow-left'
  | 'retry'
  | 'instagram'
  | 'shield'
  | 'cake';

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
  // a balloon whisk, slanted like the pop (upright, it reads as a balloon): its wires, the collar, the handle
  whisk: (
    <g transform="rotate(40 12 12)">
      <path d="M12 14.5c-3.4 0-5-4.6-5-7.6C7 4 9.2 2 12 2s5 2 5 4.9c0 3-1.6 7.6-5 7.6z" />
      <path d="M12 14.5c-1.3 0-2.1-4.8-2.1-7.6S10.8 2 12 2s2.1 2.1 2.1 4.9-.8 7.6-2.1 7.6z" />
      <path d="M12 14.5V22M10.5 15.5h3" />
    </g>
  ),
  // three steps in order
  list: <path d="M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h10" />,
  envelope: (
    <>
      <path d="M3 5h18v14H3z" />
      <path d="M3 5.5l9 7 9-7" />
    </>
  ),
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
  // a box with a bow: boxed and ready to give
  gift: (
    <>
      <path d="M3 8h18v4H3zM5 12v9h14v-9M12 8v13" />
      <path d="M12 8C10.5 4.5 6.5 3.6 6.5 6 6.5 7.6 9 8 12 8zM12 8c1.5-3.5 5.5-4.4 5.5-2 0 1.6-2.5 2-5.5 2z" />
    </>
  ),
  'arrow-down': <path d="M12 4v15M6 13.5l6 6 6-6" />,
  'arrow-left': <path d="M20 12H5M10.5 6l-6 6 6 6" />,
  retry: <path d="M19.5 12A7.5 7.5 0 1 1 17 6.4M18 2.5v4.5h-4.5" />,
  // the Instagram glyph, as its own drawing keeps it: the rounded square, the lens, the flash
  instagram: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4" />
      <path d="M17.2 6.8h.01" />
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
