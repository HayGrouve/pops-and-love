/* Written by scripts/logo.mjs. /img is cached for a year (next.config.ts), so the logo's files carry a hash of the logo in their
   names: a new logo gets new names, and no browser keeps showing the old one. */

/** The widths the logo comes in, in px (2718×1136 at full size) */
export type LogoWidth = 140 | 280 | 420 | 600 | 900 | 1200;
export const LOGO_RATIO = 2718 / 1136;
/** The logo at one width */
export const logoSrc = (w: LogoWidth) => `/img/logo-81fe1631-${w}.webp`;
/** A srcset of the logo at these widths */
export const logoSrcSet = (widths: LogoWidth[]) => widths.map((w) => `${logoSrc(w)} ${w}w`).join(', ');
