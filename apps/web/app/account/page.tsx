'use client';

import { useState } from 'react';
import { State } from '@/components/State';
import { api, unwrap, useLoad } from '@/lib/api';

export default function Account() {
  const state = useLoad('account', async () => {
    const { user } = await unwrap(api.GET('/v1/me'));
    return { user, profile: user ? await unwrap(api.GET('/v1/profile')) : null };
  });
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const act = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setMessage('');
    try { await work(); } catch (e) { setMessage((e as Error).message); }
    setBusy(false);
  };

  if (!state.data) return <State {...state} retry={state.reload} />;
  const { user, profile } = state.data;

  if (!user || !profile) {
    return (
      <form className="panel narrow" onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const body = { email: String(data.get('email')), password: String(data.get('password')) };
        void act(async () => {
          await unwrap(api.POST(mode === 'login' ? '/v1/auth/login' : '/v1/auth/register', { body }));
          state.reload();
        });
      }}>
        <h1>{mode === 'login' ? 'Sign in' : 'Create an account'}</h1>
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        <label>Password<input name="password" type="password" required minLength={10} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
        <button disabled={busy}>{mode === 'login' ? 'Sign in' : 'Create account'}</button>
        <p className="state error" role="alert">{message}</p>
        <button type="button" className="quiet" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setMessage(''); }}>
          {mode === 'login' ? 'Create an account instead' : 'Sign in instead'}
        </button>
      </form>
    );
  }

  const feed = `${window.location.origin}/api${profile.feedPath}`;
  return (
    <div className="panel narrow">
      <h1>Account</h1>
      <p>Signed in as {user.email}</p>
      <h2>Alerts</h2>
      <p>New roles scoring {profile.minScore} or higher are added to your private feed after each hourly check. Add it to any feed reader.</p>
      <input readOnly value={feed} aria-label="Private feed address" onFocus={(e) => e.target.select()} />
      {profile.telegramAvailable && (profile.telegramLinked
        ? <button className="quiet" disabled={busy} onClick={() => void act(async () => { await unwrap(api.DELETE('/v1/profile/telegram')); state.reload(); })}>Disconnect Telegram</button>
        : <button disabled={busy} onClick={() => void act(async () => {
            const { url } = await unwrap(api.POST('/v1/profile/telegram'));
            window.location.assign(url);
          })}>Connect Telegram</button>)}
      <h2>Session</h2>
      <button className="quiet" disabled={busy} onClick={() => void act(async () => { await unwrap(api.POST('/v1/auth/logout')); state.reload(); })}>Sign out</button>
      <button className="danger" disabled={busy} onClick={() => confirming
        ? void act(async () => { await unwrap(api.DELETE('/v1/me')); setConfirming(false); state.reload(); })
        : setConfirming(true)}>
        {confirming ? 'Press again to delete everything' : 'Delete account'}
      </button>
      <p className="state error" role="alert">{message}</p>
    </div>
  );
}
