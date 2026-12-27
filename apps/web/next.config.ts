import type { NextConfig } from 'next';

// A Vercel build without API_URL would deploy a site whose every request fails.
if (process.env.VERCEL && !process.env.API_URL) throw new Error('Set API_URL to the address of the API');
const api = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

const config: NextConfig = {
  // The browser talks to its own origin and Next forwards to the API. This keeps the
  // session cookie first-party even though the two apps are hosted on different domains.
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${api}/:path*` }];
  },
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      ],
    }, {
      // API responses, feeds included, are data and not pages for search results.
      source: '/api/:path*',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex' }],
    }];
  },
};

export default config;
