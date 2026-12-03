/* What this visit remembers: that the pop has been opened once (sessionStorage: this tab, until it is closed), and, for a reload,
   back or forward, where the page was left (in its history entry, beside Next's own state). */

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

/** Is this page opened afresh, not a reload, back or forward? */
export function openedAfresh() {
  const entry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  return !entry || entry.type === 'navigate' || (entry.type as string) === 'prerender';
}

/** Keeps where the page is as it is left; `before` runs first */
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
