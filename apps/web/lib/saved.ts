'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { api, forgetLoaded, unwrap, type Status } from './api';

// One shared copy of what the signed-in person tracks, so every card agrees.
let state: ReadonlyMap<string, Status> = new Map();
let loaded = false;
const listeners = new Set<() => void>();
const set = (next: Map<string, Status>) => { state = next; listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

export function resetSaved() {
  forgetLoaded();
  loaded = false;
  set(new Map());
}

export function useSaved() {
  const saved = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => {
    if (loaded) return;
    loaded = true;
    void api.GET('/v1/applications').then(({ data }) => {
      if (data) set(new Map(data.items.map((i) => [i.jobId, i.status])));
      else loaded = false;
    }, () => { loaded = false; });
  }, []);
  return saved;
}

export async function save(jobId: string) {
  await unwrap(api.PUT('/v1/applications/{jobId}', { params: { path: { jobId } }, body: {} }));
  set(new Map(state).set(jobId, 'saved'));
}

export async function unsave(jobId: string) {
  await unwrap(api.DELETE('/v1/applications/{jobId}', { params: { path: { jobId } } }));
  const next = new Map(state);
  next.delete(jobId);
  set(next);
}
