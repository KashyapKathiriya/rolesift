// Vercel sets the production domain. SITE_URL overrides it, for a custom domain or another host.
const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (process.env.SITE_URL ?? (vercel ? `https://${vercel}` : 'http://localhost:3000')).replace(/\/+$/, '');

export const DESCRIPTION = 'Engineering openings from company job boards, deduplicated and scored against your skills.';
