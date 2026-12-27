import type { MetadataRoute } from 'next';
import { COUNTRIES, ROLE_LABELS } from '@/lib/format';
import { fetchPublic } from '@/lib/server';
import { SITE_URL } from '@/lib/site';

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const jobs = await fetchPublic<{ ids: string[] }>('/v1/job-ids', 15_000);
  const listings = [
    '/',
    ...Object.keys(ROLE_LABELS).filter((r) => r !== 'other').map((r) => `/?role=${r}`),
    ...COUNTRIES.map(([code]) => `/?country=${code}`),
  ];
  return [...listings, ...(jobs.data?.ids ?? []).map((id) => `/jobs/${id}`)].map((path) => ({ url: `${SITE_URL}${path}` }));
}
