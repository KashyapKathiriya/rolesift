'use client';

import Link from 'next/link';
import { useState } from 'react';
import type { Job, Match } from '@/lib/api';
import { age, salary } from '@/lib/format';
import { save, unsave, useSaved } from '@/lib/saved';
import { CompanyMark } from './CompanyMark';
import { Icon } from './Icon';

export function SaveButton({ jobId, wide = false }: { jobId: string; wide?: boolean }) {
  const status = useSaved().get(jobId);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  // Past "saved" there are notes and dates to lose, so removal happens in the tracker.
  if (status && status !== 'saved') return <Link className={`save on ${wide ? 'wide' : ''}`} href="/tracker"><Icon name="check" /> {status}</Link>;
  if (problem === 'Sign in first') return <Link className={`save ${wide ? 'wide' : ''}`} href="/account">Sign in to save</Link>;

  const toggle = async () => {
    setBusy(true);
    setProblem('');
    try { await (status ? unsave(jobId) : save(jobId)); } catch (e) { setProblem((e as Error).message); }
    setBusy(false);
  };
  return (
    <button type="button" className={`save ${status ? 'on' : ''} ${wide ? 'wide' : ''}`} onClick={toggle} disabled={busy} aria-pressed={Boolean(status)} title={problem || undefined}>
      <Icon name="bookmark" filled={Boolean(status)} /> {problem ? 'Retry' : status ? 'Saved' : 'Save'}
    </button>
  );
}

export function Skills({ all, matched, max = 7 }: { all: string[]; matched?: string[] | undefined; max?: number }) {
  if (!all.length) return null;
  return (
    <ul className="skills" aria-label="Skills">
      {all.slice(0, max).map((s) => (
        <li key={s} className={matched ? (matched.includes(s) ? 'hit' : 'miss') : undefined}>
          {matched?.includes(s) && <Icon name="check" size={12} />}{s}
        </li>
      ))}
      {all.length > max && <li className="more">+{all.length - max}</li>}
    </ul>
  );
}

export function ScoreRing({ score, size = 52 }: { score: number; size?: number }) {
  const band = score >= 70 ? 'high' : score >= 55 ? 'mid' : 'low';
  return (
    <span className={`ring ${band}`} style={{ width: size, height: size }} role="img" aria-label={`Match score ${score} out of 100`}>
      <svg viewBox="0 0 36 36">
        <circle cx="18" cy="18" r="15.9" />
        <circle cx="18" cy="18" r="15.9" pathLength={100} strokeDasharray={`${score} 100`} />
      </svg>
      <strong>{score}</strong>
    </span>
  );
}

const PARTS: [keyof Match['breakdown'], string, number][] = [['role', 'Role', 30], ['skills', 'Skills', 40], ['experience', 'Experience', 20], ['freshness', 'Freshness', 10]];

function Why({ match }: { match: Match }) {
  return (
    <details className="why">
      <summary>Why this score</summary>
      <dl>
        {PARTS.map(([key, label, max]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd><span className="bar"><span style={{ width: `${(match.breakdown[key] / max) * 100}%` }} /></span>{match.breakdown[key]}/{max}</dd>
          </div>
        ))}
        {match.breakdown.location < 0 && <div><dt>Location unclear</dt><dd>{match.breakdown.location}</dd></div>}
        {match.breakdown.adjustment < 0 && <div><dt>Penalty</dt><dd>{match.breakdown.adjustment}</dd></div>}
      </dl>
    </details>
  );
}

const WORKPLACE = { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On site', unknown: '' };

export function JobItem({ job, match }: { job: Job; match?: Match }) {
  const where = job.locations.slice(0, 2).join(' · ') + (job.locations.length > 2 ? ` +${job.locations.length - 2}` : '');
  const pay = salary(job.salary);
  return (
    <li className="job">
      {match ? <ScoreRing score={match.score} /> : <CompanyMark name={job.company} />}
      <div className="body">
        <p className="company">{match && <CompanyMark name={job.company} size={22} />}{job.company}<span>{age(job.postedAt)}</span></p>
        <h3><Link href={`/jobs/${job.id}`}>{job.title}</Link></h3>
        <p className="meta">
          {where && <span><Icon name="pin" size={14} />{where}</span>}
          {WORKPLACE[job.workplace] && <span className={`tag ${job.workplace}`}>{WORKPLACE[job.workplace]}</span>}
          {pay && <span className="pay">{pay}</span>}
        </p>
        <Skills all={match ? [...match.matched, ...match.missing] : job.skills} matched={match?.matched} />
        {match && match.notes.length > 0 && <p className="warn">{match.notes.join(' · ')}</p>}
        {match && <Why match={match} />}
      </div>
      <div className="actions">
        <SaveButton jobId={job.id} />
        <a className="apply" href={job.applyUrl} target="_blank" rel="noreferrer">Apply <Icon name="arrow" size={14} /></a>
      </div>
    </li>
  );
}
