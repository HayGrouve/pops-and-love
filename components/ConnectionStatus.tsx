'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

/*
 * A slim cream bubble at the foot of the screen while the browser is offline; when the connection comes back it says so for a
 * moment and goes. It is fixed, so nothing moves, and it sits at the bottom, clear of the nav's button.
 * The live region itself is always in the page (server-rendered empty, so nothing shows without scripts or before hydration), which
 * lets screen readers announce the words when they appear. Styles: "Connection banner" at the end of app/globals.css; on the offline
 * page the offline line is hidden there (that page says it already), the "back online" one is not.
 */

const BACK_FOR = 2600; // ms the "back online" line stays
const LEAVE_FOR = 300; // ms its exit takes (the CSS transition)

function subscribe(onChange: () => void) {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

export function ConnectionStatus({ offline, online }: { offline: string; online: string }) {
  // Online on the server and during hydration; the browser's own answer right after
  const isOnline = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  // After an outage: 'back' shows the online line, 'leaving' fades it out, then the bubble is empty again
  const [after, setAfter] = useState<'idle' | 'back' | 'leaving'>('idle');

  useEffect(() => {
    let timers: number[] = [];
    const clear = () => {
      timers.forEach(clearTimeout);
      timers = [];
    };
    const onOffline = () => {
      clear();
      setAfter('idle');
    };
    const onOnline = () => {
      clear();
      setAfter('back');
      timers.push(
        window.setTimeout(() => setAfter('leaving'), BACK_FOR),
        window.setTimeout(() => setAfter('idle'), BACK_FOR + LEAVE_FOR),
      );
    };
    window.addEventListener('offline', onOffline);
    window.addEventListener('online', onOnline);
    return () => {
      clear();
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('online', onOnline);
    };
  }, []);

  const state = !isOnline ? 'offline' : after === 'idle' ? 'idle' : after;
  return (
    <div className="netbar" role="status" aria-live="polite" data-state={state}>
      {state === 'offline' ? (
        <p className="netbar__say">
          <span className="netbar__dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {offline}
        </p>
      ) : state !== 'idle' ? (
        <p className="netbar__say">{online}</p>
      ) : null}
    </div>
  );
}
