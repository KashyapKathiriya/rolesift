'use client';

import Link from 'next/link';
import { State } from '@/components/State';
import { api, unwrap, useLoad, type Status } from '@/lib/api';
import { age } from '@/lib/format';

const COLUMNS: [Status, string][] = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Rejected']];

export default function Tracker() {
  const state = useLoad('applications', () => unwrap(api.GET('/v1/applications')));
  const items = state.data?.items ?? [];

  const update = async (jobId: string, body: { status?: Status; notes?: string }) => {
    await unwrap(api.PUT('/v1/applications/{jobId}', { params: { path: { jobId } }, body }));
    state.reload();
  };
  const remove = async (jobId: string) => {
    await unwrap(api.DELETE('/v1/applications/{jobId}', { params: { path: { jobId } } }));
    state.reload();
  };

  return (
    <>
      <h1>Applications</h1>
      {state.error === 'Sign in first'
        ? <p className="state"><Link href="/account">Sign in</Link> to track applications.</p>
        : <State {...state} loading={state.loading && !state.data} retry={state.reload} />}
      {state.data && items.length === 0 && <p className="state">Nothing saved yet. Use Save on any job.</p>}
      {items.length > 0 && COLUMNS.map(([status, label]) => {
        const rows = items.filter((i) => i.status === status);
        if (!rows.length) return null;
        return (
          <section key={status}>
            <h2 className="count">{label} ({rows.length})</h2>
            <ul className="jobs">
              {rows.map((a) => (
                <li key={a.jobId} className="job">
                  <div className="body">
                    <h3><Link href={`/jobs/${a.jobId}`}>{a.job.title}</Link></h3>
                    <p className="facts">
                      {[a.job.company, a.appliedAt && `applied ${age(a.appliedAt)}`, a.job.closed && 'posting closed'].filter(Boolean).join('  |  ')}
                    </p>
                    <textarea defaultValue={a.notes} placeholder="Notes" rows={2} maxLength={5000} aria-label={`Notes for ${a.job.title}`}
                      onBlur={(e) => { if (e.target.value !== a.notes) void update(a.jobId, { notes: e.target.value }); }} />
                  </div>
                  <div className="actions">
                    <select value={a.status} onChange={(e) => void update(a.jobId, { status: e.target.value as Status })} aria-label="Status">
                      {COLUMNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                    <button className="quiet" onClick={() => void remove(a.jobId)}>Remove</button>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
