const entry = () => performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;

/** Not a reload, back or forward */
export function openedAfresh() {
  const e = entry();
  return !e || e.type === 'navigate' || (e.type as string) === 'prerender';
}

/** A reload, back or forward no link has moved since: the browser puts it back */
export function leftBefore() {
  const e = entry();
  return !openedAfresh() && !!e && new URL(e.name).hash === location.hash;
}
