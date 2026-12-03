import { reducedMotion } from '../media';

/** The flavour guide's markup. A column is a pop's <li> (ball, stick, name and note); its bubble is a popover elsewhere in the page. */
export interface Guide {
  list: HTMLElement;
  card: HTMLElement;
  /** the link to the box, under the pops */
  more: HTMLElement | null;
  /** the polite live region */
  live: HTMLElement;
  /** this browser has popovers: the pops talk */
  talks: boolean;
  /** motion is allowed: a pop that comes forward rises and grows */
  lifts: boolean;
}

/** The guide, its balls unhidden (without scripts they are not there); null on a page without one */
export function findGuide(): Guide | null {
  const list = document.querySelector<HTMLElement>('.pops');
  const live = document.getElementById('say-live');
  if (!list || !live) return null;
  const talks = typeof HTMLElement.prototype.togglePopover === 'function';
  for (const ball of list.querySelectorAll<HTMLButtonElement>('.pops__btn')) {
    ball.hidden = false;
    if (talks) continue;
    ball.tabIndex = -1; // there is nothing to open: it only lifts
    ball.setAttribute('aria-hidden', 'true');
  }
  if (talks) list.classList.add('live');
  const card = list.closest<HTMLElement>('.card') ?? list;
  return { list, live, talks, card, more: card.querySelector<HTMLElement>('.card__more a'), lifts: !reducedMotion() };
}

export const columns = (guide: Guide) => Array.from(guide.list.children) as HTMLElement[];
export const ballOf = (column: Element) => column.querySelector<HTMLButtonElement>('.pops__btn')!;
export const bubbleOf = (column: Element) => document.getElementById(ballOf(column).getAttribute('aria-controls')!)!;

/** The column an event happened in */
export const columnAt = (target: EventTarget | null) =>
  target instanceof Element ? target.closest<HTMLElement>('.pops > li') : null;

/** The column whose ball was reached from the keyboard, if that is what this focus event is */
export function keyboardColumn(e: FocusEvent): HTMLElement | null {
  const ball = e.target as Element;
  try {
    return ball.matches('.pops__btn:focus-visible') ? (ball.parentNode as HTMLElement) : null;
  } catch {
    return null; // a browser without :focus-visible
  }
}

export const isMouse = (e: PointerEvent) => e.pointerType === 'mouse';

/** Leaves the guide as the server rendered it, with every bubble closed */
export function resetGuide({ list, more }: Guide) {
  for (const say of document.querySelectorAll<HTMLElement>('.say')) {
    try {
      if (say.matches(':popover-open')) say.hidePopover();
    } catch {}
  }
  list.querySelectorAll('.peep').forEach((el) => el.remove());
  list.querySelectorAll('.up, .hush, .hint').forEach((el) => el.classList.remove('up', 'hush', 'hint'));
  list.classList.remove('has-up');
  more?.classList.remove('hush');
}
