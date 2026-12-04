import { openedAfresh } from '../navigation';

/* What this visit (this tab) remembers: that the pop has been opened, and where the page was left */

const OPENED_KEY = 'pops-craft-opened';

export function openedBefore() {
  try {
    return sessionStorage.getItem(OPENED_KEY) === '1';
  } catch {
    return false;
  }
}
export function rememberOpened() {
  try {
    sessionStorage.setItem(OPENED_KEY, '1');
  } catch {}
}

/** Keeps where the page is, in its history entry, as it is left */
export function keepPlace(signal: AbortSignal, before?: () => void) {
  addEventListener(
    'pagehide',
    () => {
      before?.();
      try {
        history.replaceState({ ...(history.state ?? {}), craftY: Math.round(scrollY), craftW: innerWidth }, '');
      } catch {}
    },
    { signal },
  );
}

/** The place kept, on a reload, back or forward in a window of the same width; else null */
export function keptPlace(): number | null {
  const state = (history.state ?? {}) as { craftY?: number; craftW?: number };
  return !openedAfresh() && typeof state.craftY === 'number' && state.craftW === innerWidth ? state.craftY : null;
}

