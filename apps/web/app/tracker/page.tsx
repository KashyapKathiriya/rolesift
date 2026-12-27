'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { State } from '@/components/State';
import { api, forgetLoaded, unwrap, useLoad, type Status } from '@/lib/api';
import { age } from '@/lib/format';
import { resetSaved } from '@/lib/saved';

const COLUMNS: [Status, string][] = [['saved', 'Saved'], ['applied', 'Applied'], ['interview', 'Interview'], ['offer', 'Offer'], ['rejected', 'Rejected']];

export default function Tracker() {
  const state = useLoad('applications', () => unwrap(api.GET('/v1/applications')));
  const items = state.data?.items ?? [];
  const [problem, setProblem] = useState('');

  const [confirming, setConfirming] = useState('');
  const [noteState, setNoteState] = useState<Record<string, string>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});
  const sent = useRef<Record<string, string>>({});

  // Notes save shortly after typing stops, so leaving the page does not lose them.
  const saveNote = (jobId: string, notes: string, before: string, wait: number) => {
    clearTimeout(timers.current[jobId]);
    if (notes === (sent.current[jobId] ?? before)) return;
    timers.current[jobId] = setTimeout(async () => {
      sent.current[jobId] = notes;
      setNoteState((s) => ({ ...s, [jobId]: 'Saving' }));
      try {
        await unwrap(api.PUT('/v1/applications/{jobId}', { params: { path: { jobId } }, body: { notes } }));
        setNoteState((s) => ({ ...s, [jobId]: 'Saved' }));
        forgetLoaded();
      } catch (e) {
        delete sent.current[jobId];
        setNoteState((s) => ({ ...s, [jobId]: `Not saved: ${(e as Error).message}` }));
      }
    }, wait);
  };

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
      {!state.data && <State {...state} retry={state.reload} />}
      {state.data && state.error && <p className="notice bad" role="alert">Could not refresh: {state.error}</p>}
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
                        <button className={`icon ${confirming === a.jobId ? 'armed' : ''}`} onClick={() => confirming === a.jobId || (!a.notes && a.status === 'saved') ? void remove(a.jobId) : setConfirming(a.jobId)}
                          onBlur={() => setConfirming('')} aria-label={confirming === a.jobId ? `Confirm removing ${a.job.title}` : `Remove ${a.job.title}`}>
                          {confirming === a.jobId ? 'Remove?' : <Icon name="close" size={14} />}
                        </button>
                      </div>
                      <h3><Link href={`/jobs/${a.jobId}`}>{a.job.title}</Link></h3>
                      {(a.appliedAt || a.job.closed) && (
                        <p className="hint">{[a.appliedAt && `Applied ${age(a.appliedAt)}`, a.job.closed && 'Posting closed'].filter(Boolean).join(' · ')}</p>
                      )}
                      <textarea defaultValue={a.notes} placeholder="Add a note" rows={2} maxLength={5000} aria-label={`Notes for ${a.job.title}`}
                        onChange={(e) => saveNote(a.jobId, e.target.value, a.notes, 800)}
                        onBlur={(e) => saveNote(a.jobId, e.target.value, a.notes, 0)} />
                      {noteState[a.jobId] && <p className="hint" role="status">{noteState[a.jobId]}</p>}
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
