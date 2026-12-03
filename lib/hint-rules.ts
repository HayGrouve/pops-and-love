/*
 * When a pop hints (hops and types • • •), and which one: the rules of components/effects/flavours/hints.ts, with no page.
 * At most five hints per page view, and none once the visitor has opened a bubble.
 */

export const MAX_HINTS = 5;
/** The first hint after the guide comes into view; when it comes back into view with a hint already given */
export const FIRST_MS = 1200;
export const BACK_MS = 2500;
/** Left alone this long after the visitor (or the greeting) has been at the pops */
const QUIET_MS = 2500;
/** None this soon after a scroll, so a glide arrives quiet; the next look then comes after RETRY_MS */
const SCROLL_MS = 800;
const RETRY_MS = 700;

/** How long after one hint the next comes: 5 to 7 seconds */
export const nextHint = (random: () => number) => 5000 + random() * 2000;

/** How long to hold the hint that is due now; 0: give it */
export function holdOff(state: {
  now: number;
  /** the visitor is at a pop or in the greeting */
  busy: boolean;
  tabHidden: boolean;
  scrolledAt: number;
  /** when the greeting opened, while it is open; else 0 */
  greetedAt: number;
  /** when the mouse last left the pops or the greeting */
  leftAt: number;
}): number {
  if (state.busy) return QUIET_MS;
  if (state.tabHidden || state.now - state.scrolledAt < SCROLL_MS) return RETRY_MS;
  return Math.max(0, Math.max(state.greetedAt, state.leftAt) + QUIET_MS - state.now);
}

/** What has been said so far: which pops have had their say (hinted, or greeted), and how the looks for one have gone */
export class HintLog<Pop> {
  private said = new Set<Pop>();
  private times = new Map<Pop, number>();
  private last: Pop | null = null;
  private count = 0;
  private misses = 0;

  constructor(private readonly pops: number) {}

  /** Five hints, or every pop has had its say */
  get over() {
    return this.count >= MAX_HINTS || this.said.size >= this.pops;
  }
  get any() {
    return this.count > 0;
  }
  hasSaid(pop: Pop) {
    return this.said.has(pop);
  }
  /** Not the pop that hinted last, and no pop more than twice */
  mayHint(pop: Pop) {
    return pop !== this.last && (this.times.get(pop) ?? 0) < 2;
  }
  /** The greeting's words are out: no hint needed for it */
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
  /** No pop fitted: how long until the next look (it backs off from the third miss in a row) */
  missed() {
    return ++this.misses >= 3 ? QUIET_MS : RETRY_MS;
  }
  backInView() {
    this.misses = 0;
  }
}

export interface HintPop {
  said: boolean;
  /** it may hint now: not the last, not twice already, not the pop whose greeting is open */
  may: boolean;
  onScreen: boolean;
  /** where it rests on the page, to tell the rows apart */
  top: number;
}

/**
 * The pops to try, in order, as indices. First those that have not had their say, from the top of the screen down (the next to
 * leave it as the page scrolls on), at random within a row. Then, at random, those that have, as stand-ins: but only if no pop
 * yet to speak is merely off screen, since it is better to wait for that one than to repeat another.
 */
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
