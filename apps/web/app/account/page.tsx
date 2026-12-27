'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import { State } from '@/components/State';
import { api, unwrap, useLoad } from '@/lib/api';
import { resetSaved } from '@/lib/saved';
import { clearProfile, readProfile, toBody } from '@/lib/profile';

export default function Account() {
  const state = useLoad('account', async () => {
    const { user } = await unwrap(api.GET('/v1/me'));
    return { user, profile: user ? await unwrap(api.GET('/v1/profile')) : null };
  });
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [copied, setCopied] = useState(false);

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setMessage('');
    try { await work(); resetSaved(); } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  };

  if (!state.data) return <State {...state} retry={state.reload} />;
  const { user, profile } = state.data;

  if (!user || !profile) {
    return (
      <div className="auth">
        <section>
          <h1>Let new matches find you.</h1>
          <ul>
            <li><Icon name="check" /> Your profile is saved and checked against new roles every hour</li>
            <li><Icon name="check" /> A private feed, or Telegram messages, for roles above your score</li>
            <li><Icon name="check" /> A board for saved and applied roles, with notes</li>
          </ul>
          <p className="hint">Searching and matching work without an account.</p>
        </section>
        <form className="panel card" onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const body = { email: String(data.get('email')), password: String(data.get('password')) };
          void act(async () => {
            await unwrap(api.POST(mode === 'login' ? '/v1/auth/login' : '/v1/auth/register', { body }));
            // A profile filled in before signing up comes with the new account.
            const local = readProfile();
            if (mode === 'register' && local.skills.length) await unwrap(api.PUT('/v1/profile', { body: { ...toBody(local), minScore: local.minScore } }));
            resetSaved();
            state.reload();
          });
        }}>
          <h2>{mode === 'login' ? 'Sign in' : 'Create an account'}</h2>
          <label>Email<input name="email" type="email" required autoComplete="email" /></label>
          <label>Password<input name="password" type="password" required minLength={10} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
            {mode === 'register' && <small>At least 10 characters</small>}
          </label>
          <button className="button block" disabled={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
          {message && <p className="notice bad" role="alert">{message}</p>}
          <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>
            {mode === 'login' ? 'Create an account instead' : 'Sign in instead'}
          </button>
        </form>
      </div>
    );
  }

  const feed = `${window.location.origin}/api${profile.feedPath}`;
  return (
    <div className="settings">
      <div className="title">
        <h1>Account</h1>
        <p>Signed in as {user.email}</p>
      </div>
      {profile.skills.length === 0 && (
        <p className="notice">Alerts start once your profile has skills. <Link href="/matches">Add them now</Link></p>
      )}
      <section className="card">
        <h2>Private feed</h2>
        <p>New roles scoring {profile.minScore} or higher are added after each hourly check. Paste this address into any feed reader.</p>
        <div className="row">
          <input readOnly value={feed} aria-label="Private feed address" onFocus={(e) => e.target.select()} />
          <button className="button ghost" onClick={() => void navigator.clipboard.writeText(feed).then(() => setCopied(true), () => setMessage('Copy failed. Select the address and copy it.'))}>
            <Icon name={copied ? 'check' : 'copy'} /> {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </section>
      {profile.telegramAvailable && (
        <section className="card">
          <h2>Telegram</h2>
          <p>{profile.telegramLinked ? 'Connected. Matches arrive as one message per check.' : 'Get the same matches as a message.'}</p>
          {profile.telegramLinked
            ? <button className="button ghost" disabled={busy} onClick={() => void act(async () => { await unwrap(api.DELETE('/v1/profile/telegram')); state.reload(); })}>Disconnect</button>
            : <button className="button" disabled={busy} onClick={() => void act(async () => {
                const { url } = await unwrap(api.POST('/v1/profile/telegram'));
                window.location.assign(url);
              })}>Connect Telegram</button>}
        </section>
      )}
      <section className="card">
        <h2>Session and data</h2>
        <p>Deleting the account removes your profile, alerts and tracked applications.</p>
        <div className="row">
          <button className="button ghost" disabled={busy} onClick={() => void act(async () => { await unwrap(api.POST('/v1/auth/logout')); clearProfile(); resetSaved(); state.reload(); })}>Sign out</button>
          <button className="button danger" disabled={busy} onClick={() => confirming
            ? void act(async () => { await unwrap(api.DELETE('/v1/me')); clearProfile(); resetSaved(); setConfirming(false); state.reload(); })
            : setConfirming(true)}>
            {confirming ? 'Press again to delete' : 'Delete account'}
          </button>
        </div>
      </section>
      {message && <p className="notice bad" role="alert">{message}</p>}
    </div>
  );
}
