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
  const { data, error, response } = await request;
  if (!response.ok) throw new Error(errorText(error, response.status));
  return data as T;
}

/** Loads on mount and when the key changes. `slow` flags a sleeping free-tier server. */
export function useLoad<T>(key: string, load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean; slow: boolean }>({ loading: true, slow: false });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    setState((s) => ({ ...s, loading: true, slow: false }));
    const timer = setTimeout(() => current && setState((s) => ({ ...s, slow: true })), 4000);
    load().then(
      (data) => current && setState({ data, loading: false, slow: false }),
      (e: Error) => current && setState({ error: e.message, loading: false, slow: false }),
    ).finally(() => clearTimeout(timer));
    return () => { current = false; clearTimeout(timer); };
    // `load` is recreated every render; `key` says when its inputs actually change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, version]);

  return { ...state, reload: useCallback(() => setVersion((v) => v + 1), []) };
}
