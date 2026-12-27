'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { JobItem } from '@/components/JobItem';
import { Pager, State } from '@/components/State';
import { api, unwrap, useLoad, type Role } from '@/lib/api';
import { age, COUNTRIES, ROLE_LABELS } from '@/lib/format';
import type { Job, Meta } from '@/lib/api';

const SIZE = 20;
type JobPage = { total: number; items: Job[] };
export type Initial = { meta?: Meta; jobs?: JobPage; newest?: JobPage };

/** The three latest roles in India, beside the headline on wide screens. */
function Newest({ initial }: { initial?: JobPage }) {
  const latest = useLoad('newest', () => unwrap(api.GET('/v1/jobs', { params: { query: { country: 'IN', limit: 3 } } })), initial);
  // Decorative next to the main list, so it stays out of the way if it has nothing.
  if (!latest.data?.items.length) return null;
  return (
    <aside className="newest card" aria-label="Newest in India">
      <h2>Newest in India</h2>
      <ul>
        {latest.data.items.map((job) => (
          <li key={job.id}>
            <Link href={`/jobs/${job.id}`}>
              <CompanyMark name={job.company} size={34} />
              <span><strong>{job.title}</strong>{job.company}, {age(job.postedAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}

export function Browse({ initial }: { initial: Initial }) {
  const router = useRouter();
  const params = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  // The address bar can hold anything, so only known values reach the API.
  const page = Math.min(500, Math.max(1, Math.floor(Number(get('page'))) || 1));
  const role = get('role') in ROLE_LABELS ? get('role') : '';
  const country = /^[A-Z]{2}$/.test(get('country')) ? get('country') : '';

  // Filters live in the URL, so a search can be bookmarked and Back works.
  const set = (changes: Record<string, string>) => {
    const next = new URLSearchParams(params);
    next.delete('page');
    // Text typed but not yet submitted comes along when a filter changes.
    const typed = document.querySelector<HTMLInputElement>('input[name=q]')?.value.trim();
    if (!('q' in changes) && typed !== undefined) changes = { q: typed, ...changes };
    for (const [k, v] of Object.entries(changes)) v ? next.set(k, v) : next.delete(k);
    router.replace(`/?${next}`, { scroll: false });
  };

  const meta = useLoad('meta', () => unwrap(api.GET('/v1/meta')), initial.meta);
  const jobs = useLoad(`jobs?${params}`, () => unwrap(api.GET('/v1/jobs', {
    params: {
      query: {
        ...(get('q') && { q: get('q') }),
        ...(role && { role: role as Role }),
        ...(country && { country }),
        ...(get('company') && { company: get('company') }),
        ...(get('remote') && { remote: 'true' as const }),
        page, limit: SIZE,
      },
    },
  })), initial.jobs);

  const quick: [string, string, string][] = [['In India', 'country', 'IN'], ['Remote', 'remote', '1']];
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
        </div>
        <Link href="/matches" className="button cta">Match my skills</Link>
        </div>
        <Newest initial={initial.newest} />
      </section>

      <form className="search" onSubmit={(e) => { e.preventDefault(); set({ q: String(new FormData(e.currentTarget).get('q') ?? '').trim() }); }}>
        <div className="query">
          <Icon name="search" size={18} />
          <input name="q" type="search" defaultValue={get('q')} key={get('q')} placeholder="Search roles or skills" aria-label="Search" maxLength={100} />
          <button className="button">Search</button>
        </div>
        <div className="filters">
          {quick.map(([label, key, value]) => {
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
      {jobs.data && jobs.error && <p className="notice bad" role="alert">Could not refresh: {jobs.error}</p>}
      {jobs.data && (
        <>
          <div className="count">
            <h2>{jobs.data.total.toLocaleString('en')} {jobs.data.total === 1 ? 'role' : 'roles'}</h2>
            {filtered && <button type="button" className="link" onClick={() => router.replace('/', { scroll: false })}>Clear filters</button>}
          </div>
          <ul className="jobs" aria-busy={jobs.loading}>{jobs.data.items.map((job) => <JobItem key={job.id} job={job} />)}</ul>
          {jobs.data.total > 0 && jobs.data.items.length === 0 && (
            <div className="empty"><h2>That page is past the end</h2><p>Go back to the first page of these results.</p><button className="button" onClick={() => set({})}>First page</button></div>
          )}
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
