import { landing } from './landing';

/** An element's top edge on the page as laid out, whatever an animation does to its box */
export function pageTop(el: HTMLElement) {
  let y = 0;
  for (let box: HTMLElement | null = el; box; box = box.offsetParent as HTMLElement | null) y += box.offsetTop;
  return y;
}

const sections = () => [...document.querySelectorAll<HTMLElement>('main > section, body > footer')];

/** Where the visitor is: the section with most of the screen (`at`), and how far past where a link lands it (`into`) */
export interface Place {
  at: number;
  into: number;
  height: number;
  width: number;
  y: number; // the scroll position, where the browser puts it back
}

export function placeNow(): Place | null {
  let best: Place | null = null;
  let most = 0;
  sections().forEach((section, at) => {
    const top = pageTop(section) - scrollY;
    const shown = Math.min(innerHeight, top + section.offsetHeight) - Math.max(0, top);
    if (shown <= most) return;
    most = shown;
    best = { at, into: Math.round(scrollY - landing(section)), height: section.offsetHeight, width: innerWidth, y: Math.round(scrollY) };
  });
  return best;
}

/** The scroll position that puts it back: the same share of the section, which may now be another height */
export function placeTop({ at, into, height }: Place): number | null {
  const section = sections()[at];
  if (!section) return null;
  const y = landing(section) + (into > 0 && height > 0 ? (into * section.offsetHeight) / height : into);
  return Math.min(Math.max(0, Math.round(y)), document.documentElement.scrollHeight - innerHeight);
}

export function asPlace(value: unknown): Place | null {
  const p = value as Partial<Place> | null;
  return p && [p.at, p.into, p.height, p.width, p.y].every((n) => typeof n === 'number') ? (p as Place) : null;
}
