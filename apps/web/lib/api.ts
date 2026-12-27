'use client';

import createClient from 'openapi-fetch';
import { useCallback, useEffect, useState } from 'react';
import type { components, paths } from './api-types';

// Paths, parameters and response shapes all come from the API's OpenAPI document.
export const api = createClient<paths>({ baseUrl: '/api' });

export type Job = paths['/v1/jobs']['get']['responses'][200]['content']['application/json']['items'][number];
export type Match = paths['/v1/match']['post']['responses'][200]['content']['application/json']['items'][number]['match'];
export type Meta = paths['/v1/meta']['get']['responses'][200]['content']['application/json'];
export type Role = Meta['roles'][number];
export type Status = 'saved' | 'applied' | 'interview' | 'offer' | 'rejected';
export type { components };

type Result<T> = { data?: T; error?: { error?: string } | unknown; response: Response };

export function errorText(error: unknown, status?: number) {
  const message = (error as { error?: string } | undefined)?.error;
  return message ?? (status ? `Request failed (${status})` : 'Could not reach the server');
}

export async function unwrap<T>(request: Promise<Result<T>>): Promise<T> {
  // fetch rejects with a browser's own wording, which means nothing to a visitor.
  const { data, error, response } = await request.catch(() => { throw new Error(errorText(undefined)); });
  if (!response.ok) throw new Error(errorText(error, response.status));
  return data as T;
}

// What was last seen under each key, so going back shows the list at once and keeps the scroll.
const cache = new Map<string, unknown>();
export const forgetLoaded = () => cache.clear();

/** Loads on mount and when the key changes. `slow` flags a sleeping free-tier server. */
export function useLoad<T>(key: string, load: () => Promise<T>, initial?: T) {
  type State = { key: string; data?: T; error?: string; loading: boolean; slow: boolean };
  const [state, setState] = useState<State>(() => ({ key, data: initial ?? (cache.get(key) as T | undefined), loading: initial === undefined, slow: false }));
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, data: (cache.get(key) as T | undefined) ?? s.data, error: undefined, loading: true, slow: false }));
    const timer = setTimeout(() => current && setState((s) => ({ ...s, slow: true })), 4000);
    load().then(
      (data) => { cache.set(key, data); if (current) setState({ key, data, loading: false, slow: false }); },
      // A failed refresh keeps what is already on screen for this key.
      (e: Error) => current && setState((s) => ({ key, data: s.key === key ? s.data : undefined, error: e.message, loading: false, slow: false })),
    ).finally(() => clearTimeout(timer));
    return () => { current = false; clearTimeout(timer); };
    // `load` is recreated every render; `key` says when its inputs actually change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  return { ...state, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
