import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Sql } from '@rolesift/db';
import { limiter } from './limit.ts';

const COOKIE = 'rolesift_session';
const TTL_MS = 30 * 86_400_000;

const hashing = limiter(2, 20);

const derive = (password: string, salt: Buffer) =>
  hashing(() => new Promise<Buffer>((resolve, reject) =>
    // N=2^15, r=8, p=1: memory-hard, about 32 MB per hash.
    scrypt(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }, (e, key) => (e ? reject(e) : resolve(key)))));

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `${salt.toString('base64')}.${(await derive(password, salt)).toString('base64')}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [salt, key] = stored.split('.');
  return timingSafeEqual(await derive(password, Buffer.from(salt!, 'base64')), Buffer.from(key!, 'base64'));
}

export const token = () => randomBytes(32).toString('base64url');
// Only the hash is stored, so a leaked sessions table cannot be replayed.
const digest = (value: string) => createHash('sha256').update(value).digest('hex');

export async function startSession(sql: Sql, reply: FastifyReply, userId: string, secure: boolean) {
  const value = token();
  const expires = new Date(Date.now() + TTL_MS);
  await sql`INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (${digest(value)}, ${userId}, ${expires})`;
  await sql`DELETE FROM sessions WHERE user_id = ${userId} AND expires_at < now()`;
  reply.setCookie(COOKIE, value, { httpOnly: true, secure, sameSite: 'lax', path: '/', expires });
}

export async function endSession(sql: Sql, request: FastifyRequest, reply: FastifyReply) {
  const value = request.cookies[COOKIE];
  if (value) await sql`DELETE FROM sessions WHERE token_hash = ${digest(value)}`;
  reply.clearCookie(COOKIE, { path: '/' });
}

export async function currentUser(sql: Sql, request: FastifyRequest): Promise<{ id: string; email: string } | null> {
  const value = request.cookies[COOKIE];
  if (!value) return null;
  const [user] = await sql<{ id: string; email: string }[]>`
    SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ${digest(value)} AND s.expires_at > now()`;
  return user ?? null;
}
