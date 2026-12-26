import { scoreJob, type Match, type Profile } from '@rolesift/core';
import { candidateJobs, jobColumns, type JobRow, type Sql } from '@rolesift/db';

export interface Filters {
  q?: string | undefined; role?: string | undefined; remote?: boolean | undefined;
  country?: string | undefined; company?: string | undefined; page: number; limit: number;
}

/** Open jobs, one row per role: reposts of the same role in other cities are folded together. */
export async function listJobs(sql: Sql, f: Filters) {
  const query = f.q ? sql`websearch_to_tsquery('english', ${f.q})` : null;
  const rows = await sql<(JobRow & { locations: string[]; total: string })[]>`
    WITH hits AS (
      SELECT ${jobColumns(sql)},
             ${query ? sql`ts_rank_cd(j.search, ${query})` : sql`0`} AS rank
      FROM jobs j JOIN companies c ON c.id = j.company_id
      WHERE j.closed_at IS NULL
        ${query ? sql`AND (j.search @@ ${query} OR c.name ILIKE ${f.q!})` : sql``}
        ${f.role ? sql`AND j.role = ${f.role}` : sql`AND j.role <> 'other'`}
        ${f.remote ? sql`AND j.workplace = 'remote'` : sql``}
        ${f.country ? sql`AND (${f.country} = ANY(j.countries) OR 'worldwide' = ANY(j.regions))` : sql``}
        ${f.company ? sql`AND c.name = ${f.company}` : sql``}
    ), grouped AS (
      SELECT DISTINCT ON ("groupKey") hits.*,
             array_agg("locationRaw") OVER (PARTITION BY "groupKey") AS locations
      FROM hits ORDER BY "groupKey", "postedAt" DESC, id DESC
    )
    SELECT grouped.*, count(*) OVER () AS total FROM grouped
    ORDER BY rank DESC, "postedAt" DESC, id DESC
    LIMIT ${f.limit} OFFSET ${(f.page - 1) * f.limit}`;
  return { total: Number(rows[0]?.total ?? 0), rows };
}

/** Scores every candidate, keeps the best posting per role, then pages. */
export async function rankJobs(sql: Sql, profile: Profile, page: number, limit: number) {
  const best = new Map<string, { row: JobRow & { locations: string[] }; match: Match }>();
  const now = new Date();
  for (const row of await candidateJobs(sql, profile)) {
    const match = scoreJob(row, profile, now);
    if (!match) continue;
    const held = best.get(row.groupKey);
    if (!held) best.set(row.groupKey, { row: { ...row, locations: [row.locationRaw] }, match });
    else if (match.score > held.match.score) best.set(row.groupKey, { row: { ...row, locations: [row.locationRaw, ...held.row.locations] }, match });
    else held.row.locations.push(row.locationRaw);
  }
  const ranked = [...best.values()].sort((a, b) =>
    b.match.score - a.match.score || (b.row.postedAt?.getTime() ?? 0) - (a.row.postedAt?.getTime() ?? 0));
  return { total: ranked.length, items: ranked.slice((page - 1) * limit, page * limit) };
}
