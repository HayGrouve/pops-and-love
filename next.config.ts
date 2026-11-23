import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';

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

const nextConfig: NextConfig = {
  poweredByHeader: false,
  pageExtensions: dev ? ['dev.tsx', 'tsx', 'ts'] : ['tsx', 'ts'],
  env: { NEXT_PUBLIC_BUILD_ID: buildId() },
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale], so unmatched URLs need their own document
    globalNotFound: true,
  },
  async headers() {
    return [
      { source: '/fonts/:path*', headers: immutable },
      { source: '/img/:path*', headers: immutable },
      // The service worker: always revalidated, so a new deployment's worker is picked up on the next visit
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};

export default nextConfig;
