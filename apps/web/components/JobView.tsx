'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { CompanyMark } from '@/components/CompanyMark';
import { Icon } from '@/components/Icon';
import { SaveButton, Skills } from '@/components/JobItem';
import { State } from '@/components/State';
import { api, unwrap, useLoad, type Job } from '@/lib/api';
import { cameFromApp } from '@/components/Nav';
import { age, ROLE_LABELS, salary } from '@/lib/format';
import { readProfile } from '@/lib/profile';

// Short lines that introduce a section in most postings.
const isHeading = (line: string) =>
  line.length <= 70 && !/[.,;!?]$/.test(line)
  && (line.endsWith(':') || /^(about|what|role|the |your |who |responsib|requirements|qualifications|candidate|expectations|nice to|key )/i.test(line));

/** The excerpt is plain text; this only tells headings, paragraphs and "- " lists apart. */
function Excerpt({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const list = line.startsWith('- ');
    const last = blocks.at(-1);
    if (list && last?.list) last.lines.push(line.slice(2));
    else blocks.push({ list, lines: [list ? line.slice(2) : line] });
  }
  return (
    <div className="excerpt">
      {blocks.map((b, i) => b.list
        ? <ul key={i}>{b.lines.map((l, j) => <li key={j}>{l}</li>)}</ul>
        : isHeading(b.lines[0]!)
          ? <h3 key={i}>{b.lines[0]!.replace(/:$/, '')}</h3>
          : <p key={i}>{b.lines[0]}</p>)}
    </div>
  );
}

export type Detail = Job & { excerpt: string };

export function JobView({ id, initial }: { id: string; initial?: Detail }) {
  const router = useRouter();
  const state = useLoad(`job:${id}`, () => unwrap(api.GET('/v1/jobs/{id}', { params: { path: { id } } })), initial);
  const [mine, setMine] = useState<string[]>([]);
  useEffect(() => setMine(readProfile().skills), []);
  const job = state.data;
  if (!job) return <State {...state} retry={state.reload} />;
  const matched = job.skills.filter((s) => mine.includes(s));
  const facts: [string, string][] = [
    ['Location', job.locations.join(' · ')],
    ['Workplace', { remote: 'Remote', hybrid: 'Hybrid', onsite: 'On site', unknown: '' }[job.workplace]],
    ['Role', ROLE_LABELS[job.role] ?? ''],
    ['Experience', job.minYears === null ? '' : `${job.minYears}+ years`],
    ['Salary', salary(job.salary)],
    ['Posted', age(job.postedAt)],
  ];
  return (
    <article className="detail">
      <Link href="/" className="back" onClick={(e) => { if (cameFromApp()) { e.preventDefault(); router.back(); } }}>
        <Icon name="back" /> Back to jobs
      </Link>
      <header className="detail-head">
        <CompanyMark name={job.company} size={56} />
        <div><p>{job.company}</p><h1>{job.title}</h1></div>
      </header>
      {job.closed && <p className="notice bad">This posting is no longer on the company&apos;s board.</p>}
      <div className="columns">
        <aside className="card">
          <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <a className="button block" href={job.applyUrl} target="_blank" rel="noreferrer">Apply on {job.company} <Icon name="arrow" size={15} /></a>
          <SaveButton jobId={job.id} wide />
        </aside>
        <div className="main">
          {job.skills.length > 0 && (
            <section>
              <h2>Skills mentioned</h2>
              {mine.length > 0 && <p className="hint">You list {matched.length} of {job.skills.length}.</p>}
              <Skills all={[...matched, ...job.skills.filter((s) => !matched.includes(s))]} matched={mine.length ? matched : undefined} max={40} />
            </section>
          )}
          <section>
            {job.excerpt && <h2>From the posting</h2>}
            <Excerpt text={job.excerpt} />
            <a href={job.url} target="_blank" rel="noreferrer">Read the full posting <Icon name="arrow" size={14} /></a>
          </section>
        </div>
      </div>
    </article>
  );
}
