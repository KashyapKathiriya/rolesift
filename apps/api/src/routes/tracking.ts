import type { FastifyPluginAsyncZod } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { jobColumns, type JobRow, type Sql } from '@rolesift/db';
import * as s from '../schemas.ts';
import { toJob } from '../serialize.ts';
import { requireUser } from './account.ts';

const params = z.object({ jobId: z.string().regex(/^\d{1,18}$/) });

export const trackingRoutes = (sql: Sql): FastifyPluginAsyncZod => async (app) => {
  app.get('/v1/applications', {
    schema: { response: { 200: z.object({ items: z.array(s.application) }), 401: s.error } },
  }, async (request) => {
    const user = await requireUser(sql, request);
    const rows = await sql<(JobRow & { status: (typeof s.STATUSES)[number]; notes: string; appliedAt: Date | null; updatedAt: Date })[]>`
      SELECT ${jobColumns(sql)}, a.status, a.notes, a.applied_at AS "appliedAt", a.updated_at AS "updatedAt"
      FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
      WHERE a.user_id = ${user.id} ORDER BY a.updated_at DESC`;
    return {
      items: rows.map((r) => ({
        jobId: r.id, status: r.status, notes: r.notes,
        appliedAt: r.appliedAt?.toISOString() ?? null, updatedAt: r.updatedAt.toISOString(), job: toJob(r),
      })),
    };
  });

  app.put('/v1/applications/:jobId', {
    schema: {
      params,
      body: z.object({ status: z.enum(s.STATUSES).optional(), notes: z.string().max(5000).optional() }),
      response: { 200: s.ok, 401: s.error, 404: s.error },
    },
  }, async (request, reply) => {
    const user = await requireUser(sql, request);
    const { status = null, notes = null } = request.body;
    // applied_at is set the first time the status leaves "saved" for "applied" or later.
    const result = await sql`
      INSERT INTO applications (user_id, job_id, status, notes, applied_at)
      SELECT ${user.id}, id, coalesce(${status}, 'saved'), coalesce(${notes}, ''),
             CASE WHEN ${status}::text IN ('applied','interview','offer') THEN now() END
      FROM jobs WHERE id = ${request.params.jobId}
      ON CONFLICT (user_id, job_id) DO UPDATE SET
        status = coalesce(${status}, applications.status),
        notes = coalesce(${notes}, applications.notes),
        applied_at = coalesce(applications.applied_at, CASE WHEN ${status}::text IN ('applied','interview','offer') THEN now() END),
        updated_at = now()`;
    if (!result.count) return reply.code(404).send({ error: 'No such job' });
    return { ok: true as const };
  });

  app.delete('/v1/applications/:jobId', {
    schema: { params, response: { 200: s.ok, 401: s.error } },
  }, async (request) => {
    const user = await requireUser(sql, request);
    await sql`DELETE FROM applications WHERE user_id = ${user.id} AND job_id = ${request.params.jobId}`;
    return { ok: true as const };
  });
};
