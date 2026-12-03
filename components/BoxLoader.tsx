'use client';

import { startTransition, useEffect, useState, type ComponentType, type ReactNode } from 'react';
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

export function BoxLoader({ children, ...props }: BoxBuilderProps & { children: ReactNode }) {
  const [Builder, setBuilder] = useState<ComponentType<BoxBuilderProps> | null>(null);

  useEffect(() => {
    const stop = new AbortController();
    const { signal } = stop;
    let asked = false;
    let timer = 0;
    function load() {
      if (asked) return;
      asked = true;
      import('@/components/BoxBuilder').then(
        ({ BoxBuilder }) => {
          if (signal.aborted) return;
          stop.abort();
          // the builder is as tall as what it replaces, so nothing needs holding; Safari, left to it, moves a page further down by
          // what the fonts had shifted before
          document.documentElement.style.overflowAnchor = 'none';
          startTransition(() => setBuilder(() => BoxBuilder));
        },
        // no network: the next sign tries again
        () => {
          asked = false;
        },
      );
    }
    if (mustNotWait()) load();
    for (const sign of SIGNS) addEventListener(sign, load, { passive: true, capture: true, signal });
    const idle = () => {
      timer = window.setTimeout(() => ('requestIdleCallback' in window ? requestIdleCallback(load, { timeout: 2000 }) : load()), IDLE_AFTER_LOAD);
    };
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { signal });
    return () => {
      clearTimeout(timer);
      stop.abort();
    };
  }, []);

  useEffect(() => {
    if (!Builder) return;
    const restore = () => document.documentElement.style.removeProperty('overflow-anchor');
    const timer = window.setTimeout(restore, 300);
    return () => {
      clearTimeout(timer);
      restore();
    };
  }, [Builder]);

  return Builder ? <Builder {...props} /> : children;
}
