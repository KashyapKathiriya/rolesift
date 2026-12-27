import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Browse, type Initial } from '@/components/Browse';
import { JsonLd } from '@/components/JsonLd';
import { listingMetadata } from '@/lib/search-meta';
import { fetchPublic } from '@/lib/server';
import { DESCRIPTION, SITE_URL } from '@/lib/site';

const FILTERS = ['q', 'role', 'country', 'company', 'remote', 'page'];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  return listingMetadata(await searchParams);
}

const website = { '@context': 'https://schema.org', '@type': 'WebSite', name: 'Rolesift', url: `${SITE_URL}/`, description: DESCRIPTION };

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of FILTERS) {
    const value = params[key];
    if (typeof value === 'string' && value) query.set(key, key === 'remote' ? 'true' : value);
  }
  const [meta, jobs, newest] = await Promise.all([
    fetchPublic<NonNullable<Initial['meta']>>('/v1/meta'),
    fetchPublic<NonNullable<Initial['jobs']>>(`/v1/jobs?${query}`),
    fetchPublic<NonNullable<Initial['newest']>>('/v1/jobs?country=IN&limit=3'),
  ]);
  return (
    <>
      <JsonLd data={website} />
      <Suspense><Browse initial={{ meta: meta.data, jobs: jobs.data, newest: newest.data }} /></Suspense>
    </>
  );
}
