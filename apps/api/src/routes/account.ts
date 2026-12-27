import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import type { Profile } from '@rolesift/core';
import type { Sql } from '@rolesift/db';
import type { Config } from '../app.ts';
import { currentUser, endSession, hashPassword, startSession, token, verifyPassword } from '../auth.ts';
import * as s from '../schemas.ts';

const credentials = z.object({
  email: z.email().max(200).transform((e) => e.toLowerCase()),
  password: z.string().min(10, 'must be at least 10 characters').max(200),
});
const me = z.object({ email: z.string() });
const limited = { rateLimit: { max: 10, timeWindow: '1 minute' } };

type Row = Profile & { minScore: number; feedToken: string; chatId: string | null };

export async function requireUser(sql: Sql, request: FastifyRequest) {
  const user = await currentUser(sql, request);
  if (!user) throw Object.assign(new Error('Sign in first'), { statusCode: 401 });
  return user;
}

export const accountRoutes = (sql: Sql, config: Config): FastifyPluginAsyncZod => async (app) => {
  app.post('/v1/auth/register', {
    config: limited, schema: { body: credentials, response: { 201: me, 409: s.error } },
  }, async ({ body }, reply) => {
    const hash = await hashPassword(body.password);
    const userId = await sql.begin(async (tx) => {
      const [user] = await tx<{ id: string }[]>`
        INSERT INTO users (email, password_hash) VALUES (${body.email}, ${hash}) ON CONFLICT DO NOTHING RETURNING id`;
      if (user) await tx`INSERT INTO profiles (user_id, feed_token) VALUES (${user.id}, ${token()})`;
      return user?.id;
    });
    if (!userId) return reply.code(409).send({ error: 'That email already has an account' });
    await startSession(sql, reply, userId, config.secureCookies);
    return reply.code(201).send({ email: body.email });
  });

  // A real hash to compare against when the email is unknown, so timing does not reveal accounts.
  const decoy = await hashPassword(token());
  const failures = new Map<string, { count: number; until: number }>();
  app.post('/v1/auth/login', {
    config: limited, schema: { body: credentials, response: { 200: me, 401: s.error, 429: s.error } },
  }, async ({ body }, reply) => {
    const held = failures.get(body.email);
    const recent = held && held.until > Date.now() ? held : undefined;
    if (recent && recent.count >= 10) return reply.code(429).send({ error: 'Too many attempts. Try again in 15 minutes.' });
    const [user] = await sql<{ id: string; hash: string }[]>`SELECT id, password_hash AS hash FROM users WHERE email = ${body.email}`;
    const valid = await verifyPassword(body.password, user?.hash ?? decoy);
    if (!user || !valid) {
      if (failures.size > 10_000) failures.clear();
      failures.set(body.email, { count: (recent?.count ?? 0) + 1, until: recent?.until ?? Date.now() + 15 * 60_000 });
      return reply.code(401).send({ error: 'Email or password is wrong' });
    }
    failures.delete(body.email);
    await startSession(sql, reply, user.id, config.secureCookies);
    return { email: body.email };
  });

  app.post('/v1/auth/logout', { schema: { response: { 200: s.ok } } }, async (request, reply) => {
    await endSession(sql, request, reply);
    return { ok: true as const };
  });

  app.get('/v1/me', { schema: { response: { 200: z.object({ user: me.nullable() }) } } }, async (request) => {
    const user = await currentUser(sql, request);
    return { user: user ? { email: user.email } : null };
  });

  app.delete('/v1/me', { schema: { response: { 200: s.ok, 401: s.error } } }, async (request, reply) => {
    const user = await requireUser(sql, request);
    await sql`DELETE FROM users WHERE id = ${user.id}`;
    await endSession(sql, request, reply);
    return { ok: true as const };
  });

  const readProfile = async (userId: string) => {
    const [row] = await sql<Row[]>`
      SELECT skills, roles, countries, cities, remote, years::float AS years, exclude,
             min_score AS "minScore", feed_token AS "feedToken", telegram_chat_id AS "chatId"
      FROM profiles WHERE user_id = ${userId}`;
    const { feedToken, chatId, ...rest } = row!;
    return { ...rest, feedPath: `/v1/feed/${feedToken}`, telegramLinked: chatId !== null, telegramAvailable: Boolean(config.telegram) };
  };

  app.get('/v1/profile', { schema: { response: { 200: s.savedProfile, 401: s.error } } }, async (request) =>
    readProfile((await requireUser(sql, request)).id));

  app.put('/v1/profile', {
    schema: { body: s.profileInput.extend({ minScore: z.number().int().min(0).max(100).default(45) }), response: { 200: s.savedProfile, 401: s.error } },
  }, async (request) => {
    const user = await requireUser(sql, request);
    const p = request.body;
    await sql`
      UPDATE profiles SET
        matched_through = CASE WHEN cardinality(skills) = 0 AND cardinality(roles) = 0 THEN now() ELSE matched_through END,
        skills = ${p.skills}, roles = ${p.roles}, countries = ${p.countries}, cities = ${p.cities},
        remote = ${p.remote}, years = ${p.years}, exclude = ${p.exclude}, min_score = ${p.minScore}
      WHERE user_id = ${user.id}`;
    return readProfile(user.id);
  });

  app.get('/v1/feed/:token', {
    schema: { params: z.object({ token: z.string().min(20).max(100) }) },
  }, async (request, reply) => {
    const [profile] = await sql<{ userId: string }[]>`SELECT user_id AS "userId" FROM profiles WHERE feed_token = ${request.params.token}`;
    if (!profile) return reply.code(404).send({ error: 'No such feed' });
    const items = await sql<{ id: string; title: string; company: string; url: string; score: number; at: Date }[]>`
      SELECT j.id, j.title, c.name AS company, j.url, a.score, a.created_at AS at
      FROM alerts a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
      WHERE a.user_id = ${profile.userId} ORDER BY a.created_at DESC, a.score DESC LIMIT 100`;
    const x = (v: string) => v.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
    const entries = items.map((i) => `<entry><id>urn:rolesift:job:${i.id}</id><title>${x(`${i.title}, ${i.company}`)}</title>`
      + `<link href="${x(i.url)}"/><updated>${i.at.toISOString()}</updated><summary>Match score ${i.score}</summary></entry>`);
    return reply.type('application/atom+xml; charset=utf-8').send(
      `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom"><id>urn:rolesift:feed</id>`
      + `<title>Rolesift matches</title><author><name>Rolesift</name></author>`
      + `<updated>${(items[0]?.at ?? new Date()).toISOString()}</updated>${entries.join('')}</feed>`);
  });

  // Telegram: the user opens a one-time deep link, and the bot's webhook ties that chat to them.
  app.post('/v1/profile/telegram', { schema: { response: { 200: z.object({ url: z.string() }), 401: s.error, 503: s.error } } }, async (request, reply) => {
    const user = await requireUser(sql, request);
    if (!config.telegram) return reply.code(503).send({ error: 'Telegram alerts are not set up on this server' });
    const code = token().slice(0, 32);
    await sql`UPDATE profiles SET telegram_link = ${code} WHERE user_id = ${user.id}`;
    return { url: `https://t.me/${config.telegram.botName}?start=${code}` };
  });

  app.delete('/v1/profile/telegram', { schema: { response: { 200: s.ok, 401: s.error } } }, async (request) => {
    const user = await requireUser(sql, request);
    await sql`UPDATE profiles SET telegram_chat_id = NULL, telegram_link = NULL WHERE user_id = ${user.id}`;
    return { ok: true as const };
  });

  app.post('/v1/telegram/webhook', { schema: { hide: true, body: z.unknown() } }, async (request, reply) => {
    const secret = String(request.headers['x-telegram-bot-api-secret-token'] ?? '');
    const expected = config.telegram?.webhookSecret ?? '';
    const given = Buffer.from(secret), wanted = Buffer.from(expected);
    if (!expected || given.length !== wanted.length || !timingSafeEqual(given, wanted)) {
      return reply.code(403).send({ error: 'Forbidden' });
    }
    const update = z.object({ message: z.object({ text: z.string(), chat: z.object({ id: z.number() }) }) }).safeParse(request.body);
    const code = update.data?.message.text.match(/^\/start ([\w-]{32})$/)?.[1];
    if (update.data && code) {
      const chatId = String(update.data.message.chat.id);
      const linked = await sql`UPDATE profiles SET telegram_chat_id = ${chatId}, telegram_link = NULL WHERE telegram_link = ${code}`;
      if (linked.count) await config.telegram!.reply(chatId, 'Connected. New matches will arrive here.').catch((e) => request.log.error(e));
    }
    return { ok: true };
  });
};
