'use client';

import { startTransition, useEffect, useLayoutEffect, useRef, useState, type ComponentType, type ReactNode, type RefObject } from 'react';
import { SAVED_BOX_KEY } from '@/lib/saved-box-key';
import type { BoxBuilderProps } from './BoxBuilder';
import { keepScreen } from './effects/scroll';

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

/** Over the swap the section keeps its height, as the builder's first layout can be shorter for a moment (a page scrolled near its
    end would be pulled up), and the browser's scroll anchoring is off: Safari's moves a page by what the fonts had shifted before.
    So a visitor below it is kept in place here. */
let below: ResizeObserver | null = null;
function hold() {
  const section = document.getElementById('box');
  if (section) {
    section.style.minHeight = `${section.offsetHeight}px`;
    let height = section.offsetHeight;
    below = new ResizeObserver(() => {
      const grown = section.offsetHeight - height;
      height = section.offsetHeight;
      if (grown && !document.documentElement.hasAttribute('data-landing') && section.getBoundingClientRect().bottom - grown <= 0) keepScreen(() => grown);
    });
    below.observe(section);
  }
  document.documentElement.dataset.boxSwap = '';
}
function letGo() {
  document.getElementById('box')?.style.removeProperty('min-height');
  delete document.documentElement.dataset.boxSwap;
  below?.disconnect();
  below = null;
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
          hold();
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
  }, [Builder]);

  // once painted, not as it mounts: on a slow phone the first paint can be a while after
  useEffect(() => {
    if (!Builder) return;
    const timer = window.setTimeout(letGo, 300);
    return () => {
      clearTimeout(timer);
      letGo();
    };
  }, [Builder]);

  if (Builder) return <Builder {...props} />;
  return (
    <Fallback hadFocus={hadFocus} failed={failed}>
      {children}
    </Fallback>
  );
}
