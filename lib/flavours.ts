import type { FlavourId } from '@/dictionaries';

/**
 * How each pop rests in the flavour guide (see .pops in app/globals.css): its angle --r, size --s, mirror --flip, an optional
 * saturation --sat, and --t, the flavour's colour (the tick under its stick, the strip along its speech bubble).
 */
export interface FlavourLook {
  r: string;
  s: number;
  flip: 1 | -1;
  sat?: number;
  tick: string;
}

export const flavourLooks: Record<FlavourId, FlavourLook> = {
  cocoa: { r: '3.5deg', s: 1, flip: 1, tick: 'rgba(176,120,80,.85)' },
  vanilla: { r: '-2deg', s: 0.95, flip: -1, tick: 'rgba(240,226,196,.55)' },
  // dark fudge brown, lifted so it still shows on the page's plum (#1F0D17)
  brownie: { r: '.5deg', s: 1.04, flip: 1, tick: 'rgba(138,90,62,.95)' },
  redvelvet: { r: '-3.5deg', s: 0.97, flip: -1, tick: 'rgba(196,46,60,.9)' },
  funfetti: { r: '2deg', s: 1.02, flip: 1, tick: 'rgba(255,255,255,.7)' },
  oreo: { r: '-.5deg', s: 0.96, flip: -1, tick: 'rgba(200,205,212,.55)' },
};
