'use client';

import { useEffect, useState } from 'react';
import { JobItem } from '@/components/JobItem';
import { Pager, State } from '@/components/State';
import { api, unwrap, type Job, type Match, type Meta, type Role } from '@/lib/api';
import { COUNTRIES, ROLE_LABELS } from '@/lib/format';

interface Form {
  skills: string[]; roles: Role[]; countries: string[]; cities: string; remote: boolean;
  years: number; exclude: string; minScore: number;
}
const EMPTY: Form = { skills: [], roles: ['fullstack'], countries: ['IN'], cities: '', remote: true, years: 1, exclude: '', minScore: 60 };
const STORE = 'rolesift.profile';
const SIZE = 20;
const split = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
const toBody = (f: Form) => ({
  skills: f.skills, roles: f.roles, countries: f.countries, cities: split(f.cities),
  remote: f.remote, years: f.years, exclude: split(f.exclude),
});

export default function Matches() {
  const [form, setForm] = useState<Form>(EMPTY);
  const [skill, setSkill] = useState('');
  const [meta, setMeta] = useState<Meta>();
  const [signedIn, setSignedIn] = useState(false);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<{ total: number; items: { job: Job; match: Match }[] }>();
  const [status, setStatus] = useState({ loading: false, slow: false, error: undefined as string | undefined });
  const [notice, setNotice] = useState('');

  const run = async (f: Form, p: number) => {
    setStatus({ loading: true, slow: false, error: undefined });
    const timer = setTimeout(() => setStatus((s) => ({ ...s, slow: true })), 4000);
    try {
      setResults(await unwrap(api.POST('/v1/match', { body: { profile: toBody(f), page: p, limit: SIZE } })));
      setPage(p);
      setStatus({ loading: false, slow: false, error: undefined });
    } catch (e) {
      setStatus({ loading: false, slow: false, error: (e as Error).message });
    } finally {
      clearTimeout(timer);
    }
  };

  // Signed in: the saved profile. Otherwise whatever this browser used last.
  useEffect(() => {
    (async () => {
      unwrap(api.GET('/v1/meta')).then(setMeta, () => {});
      let initial = EMPTY;
      try {
        initial = { ...EMPTY, ...JSON.parse(localStorage.getItem(STORE) ?? '{}') };
      } catch { /* storage blocked or corrupt: start empty */ }
      const { data } = await api.GET('/v1/profile').catch(() => ({ data: undefined }));
      if (data) {
        setSignedIn(true);
        if (data.skills.length) {
          initial = { ...data, cities: data.cities.join(', '), exclude: data.exclude.join(', ') };
        }
      }
      setForm(initial);
      setReady(true);
      if (initial.skills.length) void run(initial, 1);
    })();
  }, []);

  const addSkills = (text: string) => {
    const known = (name: string) => meta?.skills.find((s) => s.toLowerCase() === name.toLowerCase()) ?? name;
    setForm((f) => ({ ...f, skills: [...new Set([...f.skills, ...split(text).map(known)])] }));
    setSkill('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = skill.trim() ? { ...form, skills: [...new Set([...form.skills, ...split(skill)])] } : form;
    setForm(next);
    setSkill('');
    setNotice('');
    try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* not essential */ }
    if (signedIn) {
      try {
        const saved = await unwrap(api.PUT('/v1/profile', { body: { ...toBody(next), minScore: next.minScore } }));
        setForm({ ...next, skills: saved.skills });
        setNotice('Profile saved');
      } catch (err) {
        setNotice((err as Error).message);
      }
    }
    void run(next, 1);
  };

  return (
    <div className="split">
      <form className="panel" onSubmit={submit}>
        <h1>Your profile</h1>
        <label htmlFor="skill">Skills</label>
        <div className="row">
          <input id="skill" list="known-skills" value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="TypeScript, React"
            onKeyDown={(e) => { if (e.key === 'Enter' && skill.trim()) { e.preventDefault(); addSkills(skill); } }} />
          <button type="button" className="quiet" onClick={() => addSkills(skill)}>Add</button>
        </div>
        <datalist id="known-skills">{meta?.skills.map((s) => <option key={s} value={s} />)}</datalist>
        <ul className="skills removable">
          {form.skills.map((s) => (
            <li key={s}><button type="button" aria-label={`Remove ${s}`} onClick={() => setForm({ ...form, skills: form.skills.filter((x) => x !== s) })}>{s} ×</button></li>
          ))}
        </ul>
        <fieldset>
          <legend>Roles</legend>
          {(meta?.roles ?? form.roles).filter((r) => r !== 'other').map((r) => (
            <label key={r} className="check"><input type="checkbox" checked={form.roles.includes(r)} onChange={() => setForm({ ...form, roles: toggle(form.roles, r) })} /> {ROLE_LABELS[r]}</label>
          ))}
        </fieldset>
        <fieldset>
          <legend>Countries you can work from</legend>
          {COUNTRIES.map(([code, name]) => (
            <label key={code} className="check"><input type="checkbox" checked={form.countries.includes(code)} onChange={() => setForm({ ...form, countries: toggle(form.countries, code) })} /> {name}</label>
          ))}
        </fieldset>
        <label className="check"><input type="checkbox" checked={form.remote} onChange={(e) => setForm({ ...form, remote: e.target.checked })} /> Include remote roles</label>
        <label>Cities for office or hybrid roles<input value={form.cities} onChange={(e) => setForm({ ...form, cities: e.target.value })} placeholder="Any" /></label>
        <label>Years of experience<input type="number" min={0} max={50} step={0.5} value={form.years} onChange={(e) => setForm({ ...form, years: Number(e.target.value) })} /></label>
        <label>Skip titles containing<input value={form.exclude} onChange={(e) => setForm({ ...form, exclude: e.target.value })} placeholder="manager, staff" /></label>
        {signedIn && (
          <label>Alert me at this score or higher<input type="number" min={0} max={100} value={form.minScore} onChange={(e) => setForm({ ...form, minScore: Number(e.target.value) })} /></label>
        )}
        <button disabled={!ready}>{signedIn ? 'Save and match' : 'Match'}</button>
        <p className="note" role="status">{notice || (ready && !signedIn ? 'Kept in this browser only. Sign in to save it and get alerts.' : '')}</p>
      </form>
      <section>
        <State {...status} />
        {!results && !status.loading && !status.error && <p className="state">Add your skills and press Match to rank current openings.</p>}
        {results && (
          <>
            <h2 className="count">{results.total.toLocaleString('en')} {results.total === 1 ? 'role' : 'roles'} you can apply for, best first</h2>
            <ul className="jobs" aria-busy={status.loading}>{results.items.map(({ job, match }) => <JobItem key={job.id} job={job} match={match} />)}</ul>
            <Pager page={page} total={results.total} size={SIZE} go={(p) => void run(form, p)} />
          </>
        )}
      </section>
    </div>
  );
}
