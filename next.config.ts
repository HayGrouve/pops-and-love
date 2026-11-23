import type { NextConfig } from 'next';

/* The fonts and photographs in public/ keep stable names (a changed file gets a new name), so browsers and the CDN may keep
   them for a year without asking again. */
const immutable = [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // app/global-not-found.tsx: the root layout sits under [locale], so unmatched URLs need their own document
    globalNotFound: true,
  },
  async headers() {
    return [
      { source: '/fonts/:path*', headers: immutable },
      { source: '/img/:path*', headers: immutable },
    ];
  },
};

export default nextConfig;
