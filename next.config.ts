import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';
import { buildPriceMode } from './lib/prices';

/* The fonts and photographs in public/ keep stable names (a changed file gets a new name), so browsers and the CDN may keep
   them for a year without asking again. */
const immutable = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

/* -- Edge pages: offline support (public/sw.js, components/ServiceWorker.tsx) and the dev-only error route -- */
/** Names this build's service-worker caches: the Vercel deployment, else the commit, else "local" */
function buildId(): string {
  const vercel = process.env.VERCEL_DEPLOYMENT_ID ?? process.env.VERCEL_GIT_COMMIT_SHA;
  if (vercel) return vercel;
  try {
    const sha = execFileSync('git', ['rev-parse', '--short=12', 'HEAD'], { stdio: ['ignore', 'pipe', 'ignore'] });
    return sha.toString().trim() || 'local';
  } catch {
    return 'local';
  }
}
/** `next dev` also builds *.dev.tsx files as routes (app/[locale]/dev-error/page.dev.tsx); production builds leave them out */
const dev = process.env.NODE_ENV === 'development';

/* -- Security headers and the link previews' cache (Track C) -- */
/* The link previews (app/[locale]/og-image.jpg) are drawn at build under a URL that stays the same across deploys, so a browser
   keeps one for a day and then asks again (the CDN holds them until the next deploy either way). */
const ogImage = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }];

/* Security headers, on every response. See "Security headers" in the README for the rules any new script, style, image, font,
   connection, worker or frame has to follow. The pages are prerendered, so the policy has no nonces: 'unsafe-inline' for scripts
   covers Next's inline bootstrap (self.__next_f.push(...)), whose content changes with every build; the JSON-LD block is data,
   which CSP does not govern. Everything else the site loads is its own: Vercel Web Analytics and Speed Insights are served from
   hashed first-party paths on the same origin (/18518ad607e76dff/script.js and the like, answered by Vercel's edge; see Analytics
   in the README). */
const onVercel = process.env.VERCEL === '1';
/* Preview deployments carry the Vercel Toolbar (comments, sharing), which loads from vercel.live and talks to Pusher; production
   never loads it. The hosts are Vercel's documented list (vercel.com/docs/vercel-toolbar/managing-toolbar). */
const toolbar = process.env.VERCEL_ENV === 'preview';

function contentSecurityPolicy(): string {
  const directives: Record<string, string[]> = {
    'default-src': ["'self'"],
    // 'unsafe-eval' only for `next dev` (React's dev tooling); the analytics' debug scripts come from va.vercel-scripts.com there
    'script-src': ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'", 'https://va.vercel-scripts.com'] : [])],
    // inline style attributes carry the layout's custom properties (--i, --r, …), and the script positions the speech bubbles
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:'],
    'font-src': ["'self'"],
    'connect-src': ["'self'", ...(dev ? ['https://va.vercel-scripts.com'] : [])],
    'media-src': ["'self'"],
    'worker-src': ["'self'"],
    'manifest-src': ["'self'"],
    'frame-src': ["'none'"],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };
  if (toolbar) {
    directives['script-src'].push('https://vercel.live');
    directives['style-src'].push('https://vercel.live');
    directives['img-src'].push('https://vercel.live', 'https://vercel.com');
    directives['font-src'].push('https://vercel.live', 'https://assets.vercel.com');
    directives['connect-src'].push('https://vercel.live', 'wss://ws-us3.pusher.com');
    directives['frame-src'] = ['https://vercel.live'];
  }
  const policy = Object.entries(directives).map(([name, sources]) => `${name} ${sources.join(' ')}`);
  // Only where the site is served over HTTPS: on http://localhost, WebKit would upgrade the page's own requests and fail them
  if (onVercel) policy.push('upgrade-insecure-requests');
  return policy.join('; ');
}

/* Powerful features the site never uses, denied to it and to anything it might ever embed. Only names Chrome recognises (it logs
   an error for any other); browsers without Permissions-Policy ignore the header. */
const deniedFeatures = [
  'accelerometer',
  'autoplay',
  'bluetooth',
  'browsing-topics',
  'camera',
  'display-capture',
  'encrypted-media',
  'geolocation',
  'gyroscope',
  'hid',
  'idle-detection',
  'magnetometer',
  'microphone',
  'midi',
  'payment',
  'publickey-credentials-get',
  'screen-wake-lock',
  'serial',
  'usb',
  'xr-spatial-tracking',
];

const security = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy() },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  { key: 'Permissions-Policy', value: deniedFeatures.map((feature) => `${feature}=()`).join(', ') },
  // HSTS: Vercel sends it on its own domains; for a custom domain see the README
];

const nextConfig: NextConfig = {
  /* NEXT_DIST_DIR lets CI build the site twice side by side: `pnpm build` into .next (the sample build, as previews see it) and
     `NEXT_DIST_DIR=.next-hidden VERCEL_ENV=production pnpm build` (the hidden build, as production sees it), each served by its
     own `next start` (playwright.config.ts). Unset everywhere else, Vercel included: the default .next. */
  distDir: process.env.NEXT_DIST_DIR || '.next',
  poweredByHeader: false,
  devIndicators: false, // PROTOTYPE (#51): keeps the screenshots clear of the dev badge
  pageExtensions: dev ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  env: { NEXT_PUBLIC_BUILD_ID: buildId() },
  /* Create your box in hidden price mode (production before the prices are confirmed): the section renders nothing, and its
     builder is swapped for a stub that renders nothing either, so production's scripts and styles (components/box/box.css comes
     with the builder) carry none of it until the flip. Turbopack only (`next build`'s default here): a webpack build would ignore
     this alias, and tests/box-flag-off.spec.ts, which checks every script and stylesheet the hidden pages load, would catch it. */
  ...(buildPriceMode() === 'hidden' && {
    turbopack: { resolveAlias: { '@/components/BoxBuilder': './components/BoxBuilderHidden.tsx' } },
  }),
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale], so unmatched URLs need their own document
    globalNotFound: true,
  },
  async headers() {
    return [
      { source: '/:path*', headers: security },
      { source: '/fonts/:path*', headers: immutable },
      { source: '/img/:path*', headers: immutable },
      { source: '/:locale(bg|en)/og-image.jpg', headers: ogImage },
      // The service worker: always revalidated, so a new deployment's worker is picked up on the next visit
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
