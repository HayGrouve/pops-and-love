/* When a pop hints (hops and types • • •), and which (components/effects/flavours/hints.ts) */

export const MAX_HINTS = 5;
/** The guide is in view: the first hint, or the next one (ms) */
export const FIRST_MS = 1200;
export const BACK_MS = 2500;
/** After the visitor, or the greeting, was at the pops */
const QUIET_MS = 2500;
/** None this soon after a scroll: a glide arrives quiet */
const SCROLL_MS = 800;
const RETRY_MS = 700;

export const nextHint = (random: () => number) => 5000 + random() * 2000;

/** How long to hold the hint that is due; 0: give it */
export function holdOff(state: {
  now: number;
  busy: boolean;
  tabHidden: boolean;
  scrolledAt: number;
  /** 0 unless the greeting is open */
  greetedAt: number;
  /** by the mouse */
  leftAt: number;
}): number {
  if (state.busy) return QUIET_MS;
  if (state.tabHidden || state.now - state.scrolledAt < SCROLL_MS) return RETRY_MS;
  return Math.max(0, Math.max(state.greetedAt, state.leftAt) + QUIET_MS - state.now);
}

/** Which pops have had their say (hinted, or greeted) */
export class HintLog<Pop> {
  private said = new Set<Pop>();
  private times = new Map<Pop, number>();
  private last: Pop | null = null;
  private count = 0;
  private misses = 0;

  constructor(private readonly pops: number) {}

  get over() {
    return this.count >= MAX_HINTS || this.said.size >= this.pops;
  }
  get any() {
    return this.count > 0;
  }
  hasSaid(pop: Pop) {
    return this.said.has(pop);
  }
  /** Never twice running, nor more than twice */
  mayHint(pop: Pop) {
    return pop !== this.last && (this.times.get(pop) ?? 0) < 2;
  }
  greeted(pop: Pop) {
    this.said.add(pop);
  }
  hinted(pop: Pop) {
    this.said.add(pop);
    this.times.set(pop, (this.times.get(pop) ?? 0) + 1);
    this.last = pop;
    this.count++;
    this.misses = 0;
  }
  /** How long until the next look */
  missed() {
    return ++this.misses >= 3 ? QUIET_MS : RETRY_MS;
  }
  backInView() {
    this.misses = 0;
  }
}

export interface HintPop {
  said: boolean;
  may: boolean;
  onScreen: boolean;
  /** on the page */
  top: number;
}

/** The pops to try, in order: those yet to have their say, top row first, then the others at random, unless one yet to speak is
    merely off screen (worth waiting for) */
export function hintCandidates(pops: HintPop[], random: () => number): number[] {
  const order = pops.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const ready = order.filter((i) => pops[i].may);
  const fresh = ready.filter((i) => !pops[i].said).sort((a, b) => pops[a].top - pops[b].top);
  const seen = (i: number) => pops[i].onScreen;
  return [...fresh.filter(seen), ...(fresh.every(seen) ? ready.filter((i) => pops[i].said && seen(i)) : [])];
}
