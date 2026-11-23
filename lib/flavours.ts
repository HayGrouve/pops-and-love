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
  raspberry: { r: '3.5deg', s: 1, flip: 1, sat: 0.78, tick: 'rgba(176,42,85,.9)' },
  blueberry: { r: '-2deg', s: 0.95, flip: -1, sat: 0.88, tick: 'rgba(97,92,173,.9)' },
  caramel: { r: '.5deg', s: 1.04, flip: 1, tick: 'rgba(183,136,75,.75)' },
  strawberry: { r: '-3.5deg', s: 0.97, flip: -1, tick: 'rgba(209,160,170,.6)' },
  vanilla: { r: '2deg', s: 1.02, flip: 1, tick: 'rgba(209,204,189,.5)' },
  lemon: { r: '-.5deg', s: 0.96, flip: -1, tick: 'rgba(212,188,96,.6)' },
};
