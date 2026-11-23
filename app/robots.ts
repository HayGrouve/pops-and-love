import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

/* Everything may be crawled. Preview deployments need no rule here: Vercel sends X-Robots-Tag: noindex on them itself. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
