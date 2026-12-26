'use client';

import Link from 'next/link';
import { use } from 'react';
import { SaveButton, Skills } from '@/components/JobItem';
import { State } from '@/components/State';
import { api, unwrap, useLoad } from '@/lib/api';
import { age, ROLE_LABELS, salary } from '@/lib/format';

export default function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const state = useLoad(id, () => unwrap(api.GET('/v1/jobs/{id}', { params: { path: { id } } })));
  const job = state.data;
  if (!job) return <State {...state} retry={state.reload} />;
  const facts: [string, string][] = [
    ['Company', job.company],
    ['Location', job.locations.join(' · ')],
    ['Workplace', job.workplace === 'unknown' ? '' : job.workplace],
    ['Role', ROLE_LABELS[job.role] ?? ''],
    ['Experience', job.minYears === null ? '' : `${job.minYears}+ years`],
    ['Salary', salary(job.salary)],
    ['Posted', age(job.postedAt)],
  ];
  return (
    <article className="detail">
      <p><Link href="/">All jobs</Link></p>
      <h1>{job.title}</h1>
      {job.closed && <p className="state error">This posting is no longer on the company&apos;s board.</p>}
      <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <Skills all={job.skills} />
      <p className="excerpt">{job.excerpt}</p>
      <div className="row">
        <a className="button" href={job.url} target="_blank" rel="noreferrer">Read the full posting</a>
        <SaveButton jobId={job.id} />
      </div>
    </article>
  );
}
