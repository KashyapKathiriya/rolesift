'use client';

import Link from 'next/link';
import { useState } from 'react';
import { api, unwrap, type Job, type Match } from '@/lib/api';
import { age, salary } from '@/lib/format';

export function SaveButton({ jobId }: { jobId: string }) {
  const [label, setLabel] = useState('Save');
  const save = async () => {
    setLabel('Saving');
    try {
      await unwrap(api.PUT('/v1/applications/{jobId}', { params: { path: { jobId } }, body: {} }));
      setLabel('Saved');
    } catch (e) {
      setLabel((e as Error).message === 'Sign in first' ? 'Sign in to save' : 'Retry save');
    }
  };
  return <button className="quiet" onClick={save} disabled={label === 'Saving' || label === 'Saved'}>{label}</button>;
}

export function Skills({ all, matched }: { all: string[]; matched?: string[] | undefined }) {
  if (!all.length) return null;
  return (
    <ul className="skills" aria-label="Skills">
      {all.slice(0, 12).map((s) => <li key={s} className={matched?.includes(s) ? 'hit' : undefined}>{s}</li>)}
    </ul>
  );
}

export function JobItem({ job, match }: { job: Job; match?: Match }) {
  const where = job.locations.slice(0, 3).join(' · ') + (job.locations.length > 3 ? ` and ${job.locations.length - 3} more` : '');
  const facts = [job.company, where, job.workplace !== 'unknown' && job.workplace, salary(job.salary), age(job.postedAt)].filter(Boolean);
  return (
    <li className="job">
      {match && (
        <div className="score" title={Object.entries(match.breakdown).map(([k, v]) => `${k} ${v}`).join(', ')}>
          <strong>{match.score}</strong>
          <meter min={0} max={100} value={match.score} aria-label="Match score" />
        </div>
      )}
      <div className="body">
        <h3><Link href={`/jobs/${job.id}`}>{job.title}</Link></h3>
        <p className="facts">{facts.join('  |  ')}</p>
        <Skills all={match ? [...match.matched, ...match.missing] : job.skills} matched={match?.matched} />
        {match && match.notes.length > 0 && <p className="note">{match.notes.join('. ')}</p>}
      </div>
      <div className="actions">
        <SaveButton jobId={job.id} />
        <a href={job.applyUrl} target="_blank" rel="noreferrer">Apply</a>
      </div>
    </li>
  );
}
