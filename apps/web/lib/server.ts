import type { paths } from './api-types';

const api = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/+$/, '');

export type Body<P extends keyof paths> = paths[P] extends { get: { responses: { 200: { content: { 'application/json': infer T } } } } } ? T : never;

/**
 * Reads public data while rendering, so pages arrive with content in them. A sleeping
 * API must not hold the page up: the browser loads it instead when this gives up.
 */
export async function fetchPublic<T>(path: string, patience = 2500): Promise<{ status: number; data?: T }> {
  try {
    const res = await fetch(`${api}${path}`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(patience) });
    return res.ok ? { status: res.status, data: (await res.json()) as T } : { status: res.status };
  } catch {
    return { status: 0 };
  }
}
