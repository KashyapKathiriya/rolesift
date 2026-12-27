import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { excerpt, ROLES, SKILLS } from '@rolesift/core';
import { jobColumns, type JobRow, type Sql } from '@rolesift/db';
import { listJobs, rankJobs } from '../queries.ts';
import * as s from '../schemas.ts';
import { limiter } from '../limit.ts';
import { toJob } from '../serialize.ts';

const page = z.coerce.number().int().min(1).max(500).default(1);
const limit = z.coerce.number().int().min(1).max(50).default(20);

const matching = limiter(4, 40);

export const jobRoutes = (sql: Sql): FastifyPluginAsyncZod => async (app) => {
  // Liveness only. Hosts and uptime pingers call this often, and it must not wake
  // the database: a free Neon compute that never sleeps runs out of its monthly hours.
  app.get('/ping', { schema: { hide: true }, config: { rateLimit: false } }, async () => ({ ok: true }));

  app.get('/health', { schema: { response: { 200: s.ok } } }, async () => {
    await sql`SELECT 1`;
    return { ok: true as const };
  });

  app.get('/v1/meta', {
    schema: {
      response: {
        200: z.object({
          openRoles: z.number(), companies: z.array(z.object({ name: z.string(), openRoles: z.number() })),
          lastUpdated: z.string().nullable(), skills: z.array(z.string()), roles: z.array(z.enum(ROLES)),
        }),
      },
    },
  }, async () => {
    const companies = await sql<{ name: string; openRoles: number }[]>`
      SELECT c.name, count(DISTINCT j.group_key)::int AS "openRoles"
      FROM companies c JOIN jobs j ON j.company_id = c.id
      WHERE j.closed_at IS NULL AND j.role <> 'other' GROUP BY c.name ORDER BY c.name`;
    const [run] = await sql<{ at: Date }[]>`
      SELECT finished_at AS at FROM ingest_runs WHERE finished_at IS NOT NULL AND companies_ok > 0 ORDER BY id DESC LIMIT 1`;
    return {
      openRoles: companies.reduce((n, c) => n + c.openRoles, 0), companies: [...companies],
      lastUpdated: run?.at.toISOString() ?? null, skills: [...SKILLS], roles: [...ROLES],
    };
  });

  app.get('/v1/jobs', {
    schema: {
      querystring: z.object({
        q: z.string().trim().max(100).optional(),
        role: z.enum(ROLES).optional(),
        remote: z.enum(['true', 'false']).optional(),
        country: z.string().regex(/^[A-Z]{2}$/).optional(),
        company: z.string().max(100).optional(),
        page, limit,
      }),
      response: { 200: s.jobPage },
    },
  }, async ({ query }) => {
    const { total, rows } = await listJobs(sql, { ...query, remote: query.remote === 'true' });
    return { total, items: rows.map(toJob) };
  });

  // One id per open role, for the web app's sitemap. A sitemap file holds at most 50,000 addresses.
  app.get('/v1/job-ids', {
    schema: { response: { 200: z.object({ ids: z.array(z.string()) }) } },
  }, async () => {
    const rows = await sql<{ id: string }[]>`
      SELECT max(id)::text AS id FROM jobs WHERE closed_at IS NULL AND role <> 'other'
      GROUP BY group_key ORDER BY max(id) DESC LIMIT 45000`;
    return { ids: rows.map((r) => r.id) };
  });

  app.get('/v1/jobs/:id', {
    schema: {
      params: z.object({ id: z.string().regex(/^\d{1,18}$/) }),
      response: { 200: s.job.extend({ excerpt: z.string() }), 404: s.error },
    },
  }, async (request, reply) => {
    const [row] = await sql<(JobRow & { description: string })[]>`
      SELECT ${jobColumns(sql)}, j.description FROM jobs j JOIN companies c ON c.id = j.company_id
      WHERE j.id = ${request.params.id}`;
    if (!row) return reply.code(404).send({ error: 'No such job' });
    // An excerpt only: the full posting belongs to the company that wrote it.
    return { ...toJob(row), excerpt: excerpt(row.description) };
  });

  app.post('/v1/match', {
    config: { rateLimit: { max: 30, timeWindow: '1 minute' } },
    schema: {
      body: z.object({ profile: s.profileInput, page: z.number().int().min(1).max(500).default(1), limit: z.number().int().min(1).max(50).default(20), reachableOnly: z.boolean().default(false) }),
      response: { 200: s.matchPage },
    },
  }, async ({ body }) => {
    const { total, items } = await matching(() => rankJobs(sql, body.profile, body.page, body.limit, body.reachableOnly));
    return { total, items: items.map((i) => ({ job: toJob(i.row), match: i.match })) };
  });
};
