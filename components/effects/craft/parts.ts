/** The craft section's markup, as served */
export interface CraftParts {
  section: HTMLElement;
  heading: HTMLElement;
  /** the grid: pinned whole where it fits */
  grid: HTMLElement;
  /** the figure's own box, which gets taller where the figure is pinned alone */
  runway: HTMLElement;
  fig: HTMLElement;
  /** the picture of the pop cut open */
  open: HTMLImageElement;
  callouts: HTMLElement;
  /** the callout that hangs lowest */
  lowest: HTMLElement;
  /** the whole pop's picture files */
  wholeSrcset: string;
}

/** The section's parts; null where there is none, or this browser can't play the opening (it is complete as served) */
export function findCraft(): CraftParts | null {
  const fig = document.querySelector<HTMLElement>('.craft__fig');
  const open = fig?.querySelector<HTMLImageElement>('.craft__open');
  const callouts = fig?.querySelector<HTMLElement>('.craft__parts');
  const lowest = callouts?.querySelector<HTMLElement>('li:nth-child(2)');
  const section = fig?.closest<HTMLElement>('section');
  const heading = section?.querySelector<HTMLElement>('h2');
  const grid = section?.querySelector<HTMLElement>('.craft__in');
  const runway = fig?.parentElement;
  const wholeSrcset = open?.parentElement?.dataset.whole;
  if (!fig || !open || !callouts || !lowest || !section || !heading || !grid || !runway || !wholeSrcset) return null;
  if (!('IntersectionObserver' in window) || !('ResizeObserver' in window)) return null;
  if (!CSS.supports('clip-path', 'inset(1px 2px 3px 4px round 5px 0 0 5px)') || !CSS.supports('opacity', 'clamp(0, 1 / 2, 1)')) return null;
  return { section, heading, grid, runway, fig, open, callouts, lowest, wholeSrcset };
}
