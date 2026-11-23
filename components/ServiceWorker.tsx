'use client';

import { useEffect } from 'react';

/*
 * Registers the service worker (public/sw.js) in production builds on secure origins (https, or localhost), once the page has
 * loaded so it never competes with the first paint. The build's id rides along as ?v=, which names the worker's caches: each
 * deployment registers a new script URL, installs fresh caches and drops the old ones (see sw.js).
 * In development it unregisters any worker left by a local production build, so `next dev` is never served from its caches.
 */
const VERSION = process.env.NEXT_PUBLIC_BUILD_ID ?? 'dev';

export function ServiceWorker() {
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => r.unregister()));
      return;
    }
    if (!window.isSecureContext) return;
    const register = () => {
      navigator.serviceWorker
        .register(`/sw.js?v=${encodeURIComponent(VERSION)}`, { scope: '/', updateViaCache: 'none' })
        .catch(() => {});
    };
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);
  return null;
}
