import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/* Everything may be crawled. Preview deployments need no rule here: Vercel sends X-Robots-Tag: noindex on them itself. No Host line:
   it is not part of the robots.txt standard (RFC 9309); the pages' canonical links name the preferred host. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
