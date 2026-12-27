'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { JobItem } from '@/components/JobItem';
import { Pager, State } from '@/components/State';
import { api, unwrap, type Job, type Match, type Meta, type Role } from '@/lib/api';
import { COUNTRIES, ROLE_LABELS } from '@/lib/format';
import { EMPTY_PROFILE, readProfile, toBody, writeProfile, type ProfileForm as Form } from '@/lib/profile';

const SIZE = 20;
const split = (v: string) => v.split(',').map((s) => s.trim()).filter(Boolean);
const toggle = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
export default function Matches() {
  const [form, setForm] = useState<Form>(EMPTY_PROFILE);
  const [skill, setSkill] = useState('');
  const [meta, setMeta] = useState<Meta>();
  const [signedIn, setSignedIn] = useState(false);
  const [ready, setReady] = useState(false);
  const [page, setPage] = useState(1);
  const [results, setResults] = useState<{ total: number; items: { job: Job; match: Match }[] }>();
  const [status, setStatus] = useState({ loading: false, slow: false, error: undefined as string | undefined });
  const [notice, setNotice] = useState('');
  // Phones only: the form folds away once there are results.
  const [editing, setEditing] = useState(false);

  // Edits made while the saved profile is still loading must not be overwritten by it.
  const touched = useRef(false);
  // Only the newest request may show its answer, and paging repeats what was submitted.
  const latest = useRef(0);
  const submitted = useRef<Form>(EMPTY_PROFILE);
  const edit = (next: Form | ((f: Form) => Form)) => { touched.current = true; setForm(next); };

  const run = async (f: Form, p: number) => {
    const request = ++latest.current;
    submitted.current = f;
    setStatus({ loading: true, slow: false, error: undefined });
    const timer = setTimeout(() => setStatus((s) => ({ ...s, slow: true })), 4000);
    try {
      const found = await unwrap(api.POST('/v1/match', { body: { profile: toBody(f), page: p, limit: SIZE, reachableOnly: f.reachableOnly } }));
      if (request !== latest.current) return;
      setResults(found);
      setPage(p);
      setStatus({ loading: false, slow: false, error: undefined });
    } catch (e) {
      if (request === latest.current) setStatus({ loading: false, slow: false, error: (e as Error).message });
    } finally {
      clearTimeout(timer);
    }
  };

  // Signed in: the saved profile. Otherwise whatever this browser used last.
  useEffect(() => {
    (async () => {
      unwrap(api.GET('/v1/meta')).then(setMeta, () => {});
      let initial = readProfile();
      setForm(initial);
      setReady(true);
      const { data } = await api.GET('/v1/profile').catch(() => ({ data: undefined }));
      if (data) {
        setSignedIn(true);
        if (data.skills.length) {
          initial = { ...data, cities: data.cities.join(', '), exclude: data.exclude.join(', '), reachableOnly: initial.reachableOnly };
          if (!touched.current) writeProfile(initial);
        }
      }
      if (touched.current) return;
      setForm(initial);
      if (initial.skills.length) void run(initial, 1);
    })();
  }, []);

  const addSkills = (text: string) => {
    const known = (name: string) => meta?.skills.find((s) => s.toLowerCase() === name.toLowerCase()) ?? name;
    edit((f) => ({ ...f, skills: [...new Set([...f.skills, ...split(text).map(known)])] }));
    setSkill('');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const next = skill.trim() ? { ...form, skills: [...new Set([...form.skills, ...split(skill)])] } : form;
    setForm(next);
    setSkill('');
    setNotice('');
    writeProfile(next);
    setEditing(false);
    window.scrollTo({ top: 0 });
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

  const chip = (on: boolean, label: string, onClick: () => void) => (
    <button type="button" key={label} className="chip" aria-pressed={on} onClick={onClick}>{label}</button>
  );

  return (
    <div className={`split ${results && !editing ? 'folded' : ''}`}>
      {results && (
        <button type="button" className="profile-toggle" aria-expanded={editing} onClick={() => setEditing(!editing)}>
          <Icon name="sliders" />
          <span><strong>Your profile</strong>{form.skills.length} skills, {form.years} {form.years === 1 ? 'year' : 'years'}</span>
          <em>{editing ? 'Close' : 'Edit'}</em>
        </button>
      )}
      <form className="panel card" onSubmit={submit}>
        <h2>Your profile</h2>
        <div>
          <label htmlFor="skill">Skills</label>
          <div className="row">
            <input id="skill" list="known-skills" value={skill} onChange={(e) => setSkill(e.target.value)} placeholder="Add a skill"
              onKeyDown={(e) => { if (e.key === 'Enter' && skill.trim()) { e.preventDefault(); addSkills(skill); } }} />
            <button type="button" className="button ghost" onClick={() => addSkills(skill)}>Add</button>
          </div>
          <datalist id="known-skills">{meta?.skills.map((s) => <option key={s} value={s} />)}</datalist>
          {form.skills.length > 0 && (
            <ul className="skills removable">
              {form.skills.map((s) => (
                <li key={s}><button type="button" aria-label={`Remove ${s}`} onClick={() => edit({ ...form, skills: form.skills.filter((x) => x !== s) })}>{s}<Icon name="close" size={11} /></button></li>
              ))}
            </ul>
          )}
        </div>
        <fieldset>
          <legend>Roles</legend>
          {(meta?.roles ?? form.roles).filter((r) => r !== 'other').map((r) =>
            chip(form.roles.includes(r), ROLE_LABELS[r]!, () => edit({ ...form, roles: toggle(form.roles, r) })))}
        </fieldset>
        <fieldset>
          <legend>Where you can work from</legend>
          {COUNTRIES.map(([code, name]) =>
            chip(form.countries.includes(code), name, () => edit({ ...form, countries: toggle(form.countries, code) })))}
        </fieldset>
        <label className="switch"><input type="checkbox" checked={form.remote} onChange={(e) => edit({ ...form, remote: e.target.checked })} /> Include remote roles</label>
        <label className="switch"><input type="checkbox" checked={form.reachableOnly} onChange={(e) => edit({ ...form, reachableOnly: e.target.checked })} /> Hide roles far above my level</label>
        <div className="pair">
          <label>Years of experience<input type="number" min={0} max={50} step="any" value={form.years} onChange={(e) => edit({ ...form, years: Number(e.target.value) })} /></label>
          {signedIn && (
            <label>Alert from score<input type="number" min={0} max={100} value={form.minScore} onChange={(e) => edit({ ...form, minScore: Number(e.target.value) })} /></label>
          )}
        </div>
        <label>Office cities<input value={form.cities} onChange={(e) => edit({ ...form, cities: e.target.value })} placeholder="Any city" /></label>
        <label>Skip titles containing<input value={form.exclude} onChange={(e) => edit({ ...form, exclude: e.target.value })} placeholder="manager, staff" /></label>
        <button className="button block" disabled={!ready}>{signedIn ? 'Save and match' : 'Show my matches'}</button>
        <p className="hint" role="status">{notice || (ready && !signedIn ? 'Kept in this browser only. Sign in to save it and get alerts.' : '')}</p>
      </form>
      <section className="results">
        <div className="title">
          <h1>Your matches</h1>
          {results && <p>{results.total.toLocaleString('en')} {results.total === 1 ? 'role' : 'roles'} {submitted.current.reachableOnly ? 'at your level' : 'open to your location'}, best fit first</p>}
        </div>
        <State {...status} loading={status.loading && !results} />
        {!results && !status.loading && !status.error && (
          <div className="empty"><h2>Tell it what you know</h2><p>Add a few skills and press Show my matches. Each result explains its score.</p></div>
        )}
        {results && (
          <>
            <h2 className="sr">Results</h2>
            {results.total === 0 && <div className="empty"><h2>No roles match yet</h2><p>Add a skill or country, or show roles above your level.</p></div>}
            <ul className="jobs" aria-busy={status.loading}>{results.items.map(({ job, match }) => <JobItem key={job.id} job={job} match={match} />)}</ul>
            <Pager page={page} total={results.total} size={SIZE} go={(p) => void run(submitted.current, p)} />
          </>
        )}
      </section>
    </div>
  );
}
