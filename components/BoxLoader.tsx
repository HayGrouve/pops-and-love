'use client';

import { startTransition, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode, type RefObject } from 'react';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';
import type { BoxBuilderProps } from './BoxBuilder';

/*
 * Fetches the builder (its script, styles and pictures) after the first screen, which it would only slow down: the section is
 * several screens below. Until it arrives, and without scripts, `children` (the server's fallback, as tall as the builder) is shown.
 *
 * A fresh visit at the top of the page waits for the first sign of the visitor (a scroll, a touch, a key), or for an idle moment a
 * while after loading, so assistive technology and find-in-page meet the real controls even if nothing is touched. A visit that may
 * land on the section, or past it, must not wait: a #section in the address, a reload or a back or forward (which put the scroll
 * back), and a saved box, which is another height.
 */
const IDLE_AFTER_LOAD = 3000;
const SIGNS = ['scroll', 'pointerdown', 'touchstart', 'wheel', 'keydown', 'focusin', 'hashchange'] as const;
/** After this many failed tries the fallback says so; the waits between tries double, up to the longest (ms) */
const TRIES = 3;
const FIRST_WAIT = 1000;
const LONGEST_WAIT = 30_000;

function mustNotWait() {
  if (location.hash || scrollY > 0) return true;
  const [entry] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (entry && entry.type !== 'navigate') return true;
  try {
    return localStorage.getItem(SAVED_BOX_KEY) !== null;
  } catch {
    return false;
  }
}

const whenIdle = (then: () => void) => {
  if ('requestIdleCallback' in window) requestIdleCallback(then, { timeout: 2000 });
  else setTimeout(then, 0);
};

/** Notes, as it goes, whether focus was in it: asked any later, the browser has already dropped it */
function Fallback({ hadFocus, failed, children }: { hadFocus: RefObject<boolean>; failed: boolean; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = root.current;
    return () => {
      hadFocus.current = !!el?.contains(document.activeElement);
    };
  }, [hadFocus]);
  return (
    <div ref={root} data-failed={failed || undefined}>
      {children}
    </div>
  );
}

export function BoxLoader({ children, notLoaded, ...props }: BoxBuilderProps & { children: ReactNode; notLoaded: string }) {
  const [Builder, setBuilder] = useState<ComponentType<BoxBuilderProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const hadFocus = useRef(false);

  useEffect(() => {
    const stop = new AbortController();
    const { signal } = stop;
    let asked = false;
    let tries = 0;
    let idleTimer = 0;
    let retryTimer = 0;
    function load() {
      if (asked) return;
      asked = true;
      import('@/components/BoxBuilder').then(
        ({ BoxBuilder }) => {
          if (signal.aborted) return;
          stop.abort();
          // the builder is as tall as what it replaces, so nothing needs holding; Safari, left to it, moves a page further down by
          // what the fonts had shifted before
          document.documentElement.dataset.boxSwap = '';
          startTransition(() => setBuilder(() => BoxBuilder));
        },
        () => {
          if (signal.aborted) return;
          tries += 1;
          if (tries === TRIES) setFailed(true);
          retryTimer = window.setTimeout(retry, Math.min(FIRST_WAIT * 2 ** (tries - 1), LONGEST_WAIT));
        },
      );
    }
    function retry() {
      clearTimeout(retryTimer);
      asked = false;
      load();
    }
    if (mustNotWait()) load();
    for (const sign of SIGNS) addEventListener(sign, load, { passive: true, capture: true, signal });
    addEventListener('online', () => tries > 0 && retry(), { signal });
    const loaded = () => {
      // the service worker keeps what it sees fetched for a visit without a network, so with it in charge (a later visit, its files
      // saved) the builder comes as soon as the page is loaded: a short visit then keeps its files and pictures too
      if (navigator.serviceWorker?.controller) whenIdle(load);
      else idleTimer = window.setTimeout(() => whenIdle(load), IDLE_AFTER_LOAD);
    };
    if (document.readyState === 'complete') loaded();
    else addEventListener('load', loaded, { signal });
    return () => {
      clearTimeout(idleTimer);
      clearTimeout(retryTimer);
      stop.abort();
    };
  }, []);

  useEffect(() => {
    const live = document.getElementById('box-live');
    if (failed && live) live.textContent = notLoaded;
  }, [failed, notLoaded]);

  useLayoutEffect(() => {
    if (!Builder) return;
    if (hadFocus.current) document.getElementById('box-title')?.focus({ preventScroll: true });
    const live = document.getElementById('box-live');
    if (live) live.textContent = '';
    const restore = () => delete document.documentElement.dataset.boxSwap;
    const timer = window.setTimeout(restore, 300);
    return () => {
      clearTimeout(timer);
      restore();
    };
  }, [Builder]);

  if (Builder) return <Builder {...props} />;
  return (
    <Fallback hadFocus={hadFocus} failed={failed}>
      {children}
    </Fallback>
  );
}
