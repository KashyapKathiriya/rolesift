import { Suspense } from 'react';
import { Browse, type Initial } from '@/components/Browse';
import { fetchPublic } from '@/lib/server';

const FILTERS = ['q', 'role', 'country', 'company', 'remote', 'page'];

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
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
  return <Suspense><Browse initial={{ meta: meta.data, jobs: jobs.data, newest: newest.data }} /></Suspense>;
}
