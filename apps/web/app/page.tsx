'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { Icon, Monogram } from '@/components/Icon';
import { JobItem } from '@/components/JobItem';
import { Pager, State } from '@/components/State';
import { api, unwrap, useLoad, type Role } from '@/lib/api';
import { age, COUNTRIES, ROLE_LABELS } from '@/lib/format';

const SIZE = 20;

/** The three latest roles in India, beside the headline on wide screens. */
function Newest() {
  const latest = useLoad('newest', () => unwrap(api.GET('/v1/jobs', { params: { query: { country: 'IN', limit: 3 } } })));
  // Decorative next to the main list, so it stays out of the way if it has nothing.
  if (!latest.data?.items.length) return null;
  return (
    <aside className="newest card" aria-label="Newest in India">
      <h2>Newest in India</h2>
      <ul>
        {latest.data.items.map((job) => (
          <li key={job.id}>
            <Link href={`/jobs/${job.id}`}>
              <Monogram name={job.company} size={34} />
              <span><strong>{job.title}</strong>{job.company}, {age(job.postedAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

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

  const quick: [string, Record<string, string>][] = [
    ['In India', { country: 'IN' }], ['Remote', { remote: '1' }], ['Full stack', { role: 'fullstack' }],
    ['Frontend', { role: 'frontend' }], ['Backend', { role: 'backend' }],
  ];
  const filtered = [...params.keys()].some((k) => k !== 'page');

  return (
    <>
      <section className="hero">
        <div>
        <h1>Openings from the source, <em>ranked for you.</em></h1>
        <p>Read from company job boards every hour. Repeat listings are merged, closed ones drop off.</p>
        <div className="stats">
          {meta.data ? (
            <>
              <span><strong>{meta.data.openRoles.toLocaleString('en')}</strong> open roles</span>
              <span><strong>{meta.data.companies.length}</strong> companies</span>
              {meta.data.lastUpdated && <span>checked <strong>{age(meta.data.lastUpdated)}</strong></span>}
            </>
          ) : <span>&nbsp;</span>}
          <Link href="/matches" className="button">Match my skills</Link>
        </div>
        </div>
        <Newest />
      </section>

      <form className="search" onSubmit={(e) => { e.preventDefault(); set({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() }); }}>
        <div className="query">
          <Icon name="search" size={18} />
          <input name="q" type="search" defaultValue={get('q')} key={get('q')} placeholder="Search roles or skills" aria-label="Search" maxLength={100} />
          <button className="button">Search</button>
        </div>
        <div className="filters">
          {quick.map(([label, change]) => {
            const [key, value] = Object.entries(change)[0]!;
            const on = get(key) === value;
            return <button type="button" key={label} className="chip" aria-pressed={on} onClick={() => set({ [key]: on ? '' : value })}>{label}</button>;
          })}
          <span className="spacer" />
          <div className="selects">
            <select value={get('role')} onChange={(e) => set({ role: e.target.value })} aria-label="Role">
              <option value="">All roles</option>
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
          </div>
        </div>
      </form>

      {!jobs.data && <State {...jobs} retry={jobs.reload} />}
      {jobs.data && jobs.error && <State {...jobs} retry={jobs.reload} />}
      {jobs.data && !jobs.error && (
        <>
          <div className="count">
            <h2>{jobs.data.total.toLocaleString('en')} {jobs.data.total === 1 ? 'role' : 'roles'}</h2>
            {filtered && <button type="button" className="link" onClick={() => router.replace('/', { scroll: false })}>Clear filters</button>}
          </div>
          <ul className="jobs" aria-busy={jobs.loading}>{jobs.data.items.map((job) => <JobItem key={job.id} job={job} />)}</ul>
          {jobs.data.total === 0 && (
            <div className="empty"><h2>No roles fit these filters</h2><p>Try removing one, or search for a single skill.</p></div>
          )}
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
