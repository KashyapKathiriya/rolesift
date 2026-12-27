import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connect, migrate } from '@rolesift/db';
import { recordMatches, sendAlerts } from '../../worker/src/alerts.ts';
import { syncCompanyList } from '../../worker/src/companies.ts';
import { ingestAll } from '../../worker/src/ingest.ts';
import { greenhouseBody } from '../../worker/test/fixtures.ts';
import { buildApp } from '../src/app.ts';

// Runs against a real Postgres. The schema is dropped first, so point this only at a throwaway database.
const sql = connect(process.env.TEST_DATABASE_URL ?? 'postgres://rolesift:rolesift@localhost:5432/rolesift_test');
const sentToTelegram: string[] = [];
let app: Awaited<ReturnType<typeof buildApp>>;
let cookie = '';

const call = (method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object, headers: Record<string, string> = {}) =>
  app.inject({ method, url, ...(payload ? { payload } : {}), headers: { ...(cookie ? { cookie } : {}), ...headers } });

const profile = { skills: ['typescript', 'react', 'nodejs', 'postgres'], roles: ['fullstack'], countries: ['in'], years: 1 };

beforeAll(async () => {
  await sql`DROP SCHEMA public CASCADE`;
  await sql`CREATE SCHEMA public`;
  await migrate(sql);
  await syncCompanyList(sql, [{ name: 'Acme', source: 'greenhouse', board: 'acme' }]);
  app = await buildApp(sql, {
    webOrigin: 'http://web.test', secureCookies: false,
    telegram: { botName: 'bot', webhookSecret: 'shh', reply: async () => {} },
  });
});
afterAll(async () => { await app.close(); await sql.end(); });

describe('ingestion', () => {
  it('adds, then leaves unchanged postings alone', async () => {
    expect(await ingestAll(sql, async () => greenhouseBody)).toMatchObject({ added: 3, updated: 0, closed: 0, ok: 1 });
    expect(await ingestAll(sql, async () => greenhouseBody)).toMatchObject({ added: 0, updated: 0, closed: 0 });
  });

  it('closes what disappears and reopens what returns', async () => {
    expect(await ingestAll(sql, async () => ({ jobs: greenhouseBody.jobs.slice(0, 2) }))).toMatchObject({ closed: 1 });
    expect(await ingestAll(sql, async () => greenhouseBody)).toMatchObject({ updated: 1 });
  });

  it('closes nothing when a board fails', async () => {
    expect(await ingestAll(sql, async () => { throw new Error('HTTP 503'); })).toMatchObject({ failed: 1, closed: 0 });
    const [row] = await sql`SELECT count(*)::int AS open FROM jobs WHERE closed_at IS NULL`;
    expect(row!.open).toBe(3);
  });
});

describe('api', () => {
  it('folds the same role in two cities into one result', async () => {
    const body = (await call('GET', '/v1/jobs?role=fullstack')).json();
    expect(body.total).toBe(1);
    expect(body.items[0].locations.sort()).toEqual(['Bengaluru, India', 'Pune, India']);
  });

  it('lists one id per open role for the sitemap', async () => {
    const { ids } = (await call('GET', '/v1/job-ids')).json();
    const { total } = (await call('GET', '/v1/jobs')).json();
    expect(ids).toHaveLength(total);
  });

  it('treats odd search text as text, not as a pattern', async () => {
    for (const q of ['%5C', '%25', '_']) expect((await call('GET', `/v1/jobs?q=${q}`)).statusCode).toBe(200);
    expect((await call('GET', '/v1/jobs?q=%25')).json().total).toBe(0);
    expect((await call('GET', '/v1/jobs?q=a%00b')).statusCode).toBe(400);
  });

  it('searches a named skill by the skill, however it is spelled', async () => {
    for (const q of ['nodejs', 'node.js', 'postgres']) expect((await call('GET', `/v1/jobs?q=${q}`)).json().total).toBe(1);
  });

  it('keeps the total on a page past the end', async () => {
    expect((await call('GET', '/v1/jobs?page=9')).json()).toMatchObject({ items: [], total: 2 });
  });

  it('stops password guessing on one account from any address', async () => {
    const guess = (i: number) => call('POST', '/v1/auth/login', { email: 'victim@example.com', password: 'wrong password here' }, { 'x-forwarded-for': `10.0.0.${i}` });
    for (let i = 0; i < 10; i++) expect((await guess(i)).statusCode).toBe(401);
    expect((await guess(11)).statusCode).toBe(429);
  });

  it('answers a liveness ping without touching the database', async () => {
    expect((await call('GET', '/ping')).json()).toEqual({ ok: true });
  });

  it('searches descriptions', async () => {
    expect((await call('GET', '/v1/jobs?q=kubernetes')).json().total).toBe(1);
    expect((await call('GET', `/v1/jobs?q=${encodeURIComponent("'; drop table jobs; --")}`)).statusCode).toBe(200);
  });

  it('matches without an account and leaves out ineligible jobs', async () => {
    const body = (await call('POST', '/v1/match', { profile })).json();
    expect(body.total).toBe(1);
    expect(body.items[0].match.matched).toContain('PostgreSQL');
    expect(body.items[0].match.score).toBeGreaterThan(80);
  });

  it('rejects bad input with a readable message', async () => {
    const res = await call('POST', '/v1/auth/register', { email: 'a@b.co', password: 'short' });
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toBe('password: must be at least 10 characters');
  });

  it('requires sign-in for private routes', async () => {
    expect((await call('GET', '/v1/applications')).statusCode).toBe(401);
    expect((await call('GET', '/v1/profile')).statusCode).toBe(401);
  });

  it('refuses writes from another origin', async () => {
    const res = await call('POST', '/v1/auth/logout', undefined, { origin: 'http://evil.test' });
    expect(res.statusCode).toBe(403);
  });

  it('registers, saves a profile, alerts once and tracks an application', async () => {
    const res = await call('POST', '/v1/auth/register', { email: 'Me@Example.com', password: 'correct horse battery' });
    expect(res.statusCode).toBe(201);
    cookie = String(res.headers['set-cookie']).split(';')[0]!;
    expect((await call('GET', '/v1/me')).json()).toEqual({ user: { email: 'me@example.com' } });

    const saved = (await call('PUT', '/v1/profile', { ...profile, minScore: 60 })).json();
    expect(saved.skills).toContain('Node.js');

    // Only jobs seen after the last check count as new.
    await sql`UPDATE profiles SET matched_through = now() - interval '1 day'`;
    expect(await recordMatches(sql)).toBe(1);
    await sql`UPDATE profiles SET matched_through = now() - interval '1 day'`;
    expect(await recordMatches(sql)).toBe(0);

    const feed = await call('GET', saved.feedPath);
    expect(feed.body).toContain('<title>Full Stack Engineer');

    const link = (await call('POST', '/v1/profile/telegram')).json().url as string;
    const update = { message: { text: `/start ${link.split('=')[1]}`, chat: { id: 42 } } };
    expect((await call('POST', '/v1/telegram/webhook', update)).statusCode).toBe(403);
    await call('POST', '/v1/telegram/webhook', update, { 'x-telegram-bot-api-secret-token': 'shh' });
    expect(await sendAlerts(sql, async (chat, text) => { sentToTelegram.push(chat, text); })).toBe(1);
    expect(sentToTelegram[0]).toBe('42');
    expect(await sendAlerts(sql, async () => {})).toBe(0);

    const id = (await call('GET', '/v1/jobs?role=fullstack')).json().items[0].id;
    await call('PUT', `/v1/applications/${id}`, { status: 'applied' });
    await call('PUT', `/v1/applications/${id}`, { notes: 'Referred' });
    const [tracked] = (await call('GET', '/v1/applications')).json().items;
    expect(tracked).toMatchObject({ status: 'applied', notes: 'Referred' });
    expect(tracked.appliedAt).not.toBeNull();
    expect((await call('PUT', '/v1/applications/999999', {})).statusCode).toBe(404);
  });

  it('signs out and deletes the account', async () => {
    await call('POST', '/v1/auth/logout');
    expect((await call('GET', '/v1/me')).json()).toEqual({ user: null });
    const res = await call('POST', '/v1/auth/login', { email: 'me@example.com', password: 'correct horse battery' });
    cookie = String(res.headers['set-cookie']).split(';')[0]!;
    await call('DELETE', '/v1/me');
    const [row] = await sql`SELECT count(*)::int AS n FROM applications`;
    expect(row!.n).toBe(0);
  });
});
