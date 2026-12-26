'use client';

import Link from 'next/link';
import { useState } from 'react';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { State } from '@/components/State';
import { api, unwrap, useLoad, type Status } from '@/lib/api';
import { age } from '@/lib/format';
import { resetSaved } from '@/lib/saved';

const COLUMNS: [Status, string][] = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Rejected']];

export default function Tracker() {
  const state = useLoad('applications', () => unwrap(api.GET('/v1/applications')));
  const items = state.data?.items ?? [];
  const [problem, setProblem] = useState('');

  const change = async (request: () => Promise<unknown>) => {
    setProblem('');
    try {
      await request();
      resetSaved();
      state.reload();
    } catch (e) {
      setProblem(`Not saved: ${(e as Error).message}`);
    }
  };
  const update = (jobId: string, body: { status?: Status; notes?: string }) =>
    change(() => unwrap(api.PUT('/v1/applications/{jobId}', { params: { path: { jobId } }, body })));
  const remove = (jobId: string) =>
    change(() => unwrap(api.DELETE('/v1/applications/{jobId}', { params: { path: { jobId } } })));

  if (state.error === 'Sign in first') {
    return (
      <div className="empty">
        <h2>Keep track of where you applied</h2>
        <p>Save roles, move them through each stage and keep notes. It needs an account.</p>
        <Link href="/account" className="button">Sign in</Link>
      </div>
    );
  }

  return (
    <>
      <div className="title">
        <h1>Applications</h1>
        {items.length > 0 && <p>{items.length} tracked, {items.filter((i) => i.status !== 'saved').length} applied</p>}
      </div>
      {problem && <p className="notice bad" role="alert">{problem}</p>}
      {(!state.data || state.error) && <State {...state} retry={state.reload} />}
      {state.data && items.length === 0 && (
        <div className="empty"><h2>Nothing saved yet</h2><p>Press Save on any role and it shows up here.</p><Link href="/matches" className="button">See my matches</Link></div>
      )}
      {items.length > 0 && (
        <div className="board">
          {COLUMNS.map(([status, label]) => {
            const rows = items.filter((i) => i.status === status);
            return (
              <section key={status} className={`column ${status} ${rows.length ? '' : 'none'}`}>
                <h2><i />{label}<span>{rows.length}</span></h2>
                <ul>
                  {rows.map((a) => (
                    <li key={a.jobId} className="card">
                      <div className="head">
                        <CompanyMark name={a.job.company} size={28} />
                        <span>{a.job.company}</span>
                        <button className="icon" onClick={() => void remove(a.jobId)} aria-label={`Remove ${a.job.title}`}><Icon name="close" size={14} /></button>
                      </div>
                      <h3><Link href={`/jobs/${a.jobId}`}>{a.job.title}</Link></h3>
                      {(a.appliedAt || a.job.closed) && (
                        <p className="hint">{[a.appliedAt && `Applied ${age(a.appliedAt)}`, a.job.closed && 'Posting closed'].filter(Boolean).join(' · ')}</p>
                      )}
                      <textarea defaultValue={a.notes} placeholder="Add a note" rows={2} maxLength={5000} aria-label={`Notes for ${a.job.title}`}
                        onBlur={(e) => { if (e.target.value !== a.notes) void update(a.jobId, { notes: e.target.value }); }} />
                      <select value={a.status} onChange={(e) => void update(a.jobId, { status: e.target.value as Status })} aria-label="Status">
                        {COLUMNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
