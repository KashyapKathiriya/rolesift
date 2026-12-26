'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { JobItem } from '@/components/JobItem';
import { Pager, State } from '@/components/State';
import { api, unwrap, useLoad, type Role } from '@/lib/api';
import { age, COUNTRIES, ROLE_LABELS } from '@/lib/format';

const SIZE = 20;

function Browse() {
  const router = useRouter();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const page = Number(get('page')) || 1;

  // Filters live in the URL, so a search can be bookmarked and Back works.
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
    router.replace(`/?${next}`, { scroll: false });
  };

  const meta = useLoad('meta', () => unwrap(api.GET('/v1/meta')));
  const jobs = useLoad(params.toString(), () => unwrap(api.GET('/v1/jobs', {
    params: {
      query: {
        ...(get('q') && { q: get('q') }),
        ...(get('role') && { role: get('role') as Role }),
        ...(get('country') && { country: get('country') }),
        ...(get('company') && { company: get('company') }),
        ...(get('remote') && { remote: 'true' as const }),
        page, limit: SIZE,
      },
    },
  })));

  return (
    <>
      <h1>Engineering openings</h1>
      {meta.data && (
        <p className="lede">
          {meta.data.openRoles.toLocaleString('en')} open roles at {meta.data.companies.length} companies
          {meta.data.lastUpdated && `, last checked ${age(meta.data.lastUpdated)}`}.
        </p>
      )}
      <form className="filters" onSubmit={(e) => { e.preventDefault(); set({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() }); }}>
        <input name="q" type="search" defaultValue={get('q')} key={get('q')} placeholder='Search, e.g. react "full stack" -senior' aria-label="Search" maxLength={100} />
        <select value={get('role')} onChange={(e) => set({ role: e.target.value })} aria-label="Role">
          <option value="">All engineering</option>
          {meta.data?.roles.filter((r) => r !== 'other').map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
        </select>
        <select value={get('country')} onChange={(e) => set({ country: e.target.value })} aria-label="Country">
          <option value="">Any country</option>
          {COUNTRIES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}
        </select>
        <select value={get('company')} onChange={(e) => set({ company: e.target.value })} aria-label="Company">
          <option value="">Any company</option>
          {meta.data?.companies.map((c) => <option key={c.name} value={c.name}>{c.name} ({c.openRoles})</option>)}
        </select>
        <label className="check"><input type="checkbox" checked={Boolean(get('remote'))} onChange={(e) => set({ remote: e.target.checked ? '1' : '' })} /> Remote</label>
        <button>Search</button>
      </form>
      <State {...jobs} retry={jobs.reload} />
      {jobs.data && (
        <>
          <h2 className="count">{jobs.data.total.toLocaleString('en')} {jobs.data.total === 1 ? 'result' : 'results'}</h2>
          <ul className="jobs" aria-busy={jobs.loading}>{jobs.data.items.map((job) => <JobItem key={job.id} job={job} />)}</ul>
          {jobs.data.total === 0 && <p className="state">Nothing matches these filters.</p>}
          <Pager page={page} total={jobs.data.total} size={SIZE} go={(p) => {
            const next = new URLSearchParams(params);
            next.set('page', String(p));
            router.push(`/?${next}`);
          }} />
        </>
      )}
    </>
  );
}

export default function Page() {
  return <Suspense><Browse /></Suspense>;
}
