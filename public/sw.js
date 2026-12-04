/*
 * Pops and Love: offline support. Hand-written (a page, two offline pages and their files need no library), registered by
 * components/ServiceWorker.tsx in production builds as /sw.js?v=<build id>.
 *
 *   Pages (navigations)      network first, and each page that loads is saved; without a network: the saved copy of that page
 *                            (for / the saved home page in the browser's language), else the offline page in the address's
 *                            language (/bg/... or /en/...), else the browser's. A slow network falls back to a saved copy
 *                            after a few seconds, and the network's answer still updates it.
 *   /_next/static, /fonts,   cache first: their names change whenever their content does (hashed, or kept stable on purpose:
 *   /img, /icon, /apple-icon see next.config.ts), so a saved file is never out of date.
 *   Everything else          not touched: other methods than GET, other origins, Next's data requests, Vercel's analytics
 *                            (/_vercel/*, and its hashed paths such as /18518ad607e76dff/script.js: not pages, nor files above).
 *
 * Versions: every cache name carries the build id (?v=). A new deployment registers a new script URL; the new worker saves its
 * offline pages, takes over at once (skipWaiting, clients.claim) and deletes the old caches, saved pages included, since those
 * point at the old build's files. Taking over an open page is safe: pages always come from the network first, and a file the
 * old page still asks for goes to the network like any file the worker does not hold.
 */

const VERSION = new URL(self.location.href).searchParams.get('v') || 'dev';
const PREFIX = 'pops-and-love-';
const OFFLINE = `${PREFIX}offline-${VERSION}`; // the offline pages and the files they need
const PAGES = `${PREFIX}pages-${VERSION}`; // pages as last loaded
const FILES = `${PREFIX}files-${VERSION}`; // fonts, images, scripts and stylesheets met along the way
const CURRENT = [OFFLINE, PAGES, FILES];

const LOCALES = ['bg', 'en'];
const offlinePage = (locale) => `/${locale}/offline`;
/** The fonts the offline pages draw with, which only their styles name */
const LATIN_FONTS = ['fraunces-normal-latin', 'fraunces-italic-latin', 'sofia-sans-400-700-latin', 'sofia-sans-extra-condensed-400-700-latin'];
const CYRILLIC_FONTS = ['vollkorn-normal-cyrillic', 'vollkorn-italic-cyrillic', 'sofia-sans-400-700-cyrillic', 'sofia-sans-extra-condensed-400-700-cyrillic'];
const fontFiles = (names) => names.map((name) => `/fonts/${name}-core.woff2`);
const OFFLINE_FONTS = { en: fontFiles(LATIN_FONTS), bg: fontFiles([...LATIN_FONTS, ...CYRILLIC_FONTS]) };
/** How long a page may take before a saved copy is shown instead */
const PATIENCE = 4000;

const isFile = (path) => /^\/(?:_next\/static|fonts|img)\//.test(path) || /^\/(?:apple-)?icon$/.test(path);

/** The same-origin files a page's HTML points at (stylesheets, scripts, icons, images and their srcset) */
function filesIn(html) {
  const found = new Set();
  const attr = /\s(?:href|src|srcset)="([^"]+)"/g;
  let m;
  while ((m = attr.exec(html))) {
    for (const part of m[1].replace(/&amp;/g, '&').split(',')) {
      const url = part.trim().split(/\s+/)[0];
      if (url && url.startsWith('/') && !url.startsWith('//') && isFile(url.split('?')[0])) found.add(url);
    }
  }
  return [...found];
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(OFFLINE);
      for (const locale of LOCALES) {
        const response = await fetch(offlinePage(locale), { cache: 'no-cache' });
        if (!response.ok) throw new Error(`sw: ${offlinePage(locale)} answered ${response.status}`);
        const html = await response.clone().text();
        await cache.put(offlinePage(locale), response);
        await cache.addAll([...new Set([...filesIn(html), ...OFFLINE_FONTS[locale]])]);
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // Navigation preload: the page request starts while the worker wakes up
      if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && !CURRENT.includes(n)).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith('/_vercel/')) return;
  if (request.mode === 'navigate') {
    event.respondWith(navigate(event, url));
  } else if (isFile(url.pathname) && !request.headers.has('range')) {
    event.respondWith(cacheFirst(request));
  }
});

async function cacheFirst(request) {
  const saved = await caches.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok && response.type === 'basic') {
    const copy = response.clone();
    caches.open(FILES).then((cache) => cache.put(request, copy));
  }
  return response;
}

async function navigate(event, url) {
  const key = url.origin + url.pathname; // one copy per page, whatever the query string
  const network = (async () => {
    const response = (await event.preloadResponse) || (await fetch(event.request));
    // Only real pages: not redirects (/ and ?lang=), not 404s or errors
    if (response.ok && response.type === 'basic' && !response.redirected) {
      const copy = response.clone();
      await (await caches.open(PAGES)).put(key, copy);
    }
    return response;
  })();
  event.waitUntil(network.catch(() => {}));

  const saved = await caches.match(key, { cacheName: PAGES });
  if (!saved) {
    try {
      return await network;
    } catch {
      return fallback(url);
    }
  }
  let timer;
  const slow = new Promise((resolve) => {
    timer = setTimeout(resolve, PATIENCE, saved);
  });
  try {
    return await Promise.race([network, slow]);
  } catch {
    return saved;
  } finally {
    clearTimeout(timer);
  }
}

/** The browser's languages, as bg or en, best first */
function preferred() {
  const langs = (self.navigator.languages || [self.navigator.language || ''])
    .map((l) => l.toLowerCase().split('-')[0])
    .filter((l) => LOCALES.includes(l));
  return [...new Set([...langs, 'en', 'bg'])];
}

async function fallback(url) {
  const first = url.pathname.split('/')[1];
  if (url.pathname === '/') {
    // / is a redirect, never saved: the home page the visitor last saw, in their language first
    for (const locale of preferred()) {
      const home = await caches.match(`${url.origin}/${locale}`, { cacheName: PAGES });
      if (home) return home;
    }
  }
  const locales = LOCALES.includes(first) ? [first, ...preferred()] : preferred();
  for (const locale of locales) {
    const page = await caches.match(offlinePage(locale), { cacheName: OFFLINE });
    if (page) return page;
  }
  return Response.error();
}
