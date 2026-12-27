import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

// Private pages carry a noindex tag, which a crawler can only obey if it may read them.
// The two public API reads stay open so that a rendered page can fill itself in.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/api/v1/jobs', '/api/v1/meta'], disallow: '/api/' },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
