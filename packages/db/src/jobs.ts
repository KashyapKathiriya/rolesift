import type { Place, Role, Seniority } from '@rolesift/core';
import type { Sql } from './index.ts';

export interface JobRow extends Place {
  id: string;
  company: string;
  title: string;
  url: string;
  applyUrl: string;
  locationRaw: string;
  department: string | null;
  employmentType: string | null;
  salaryMin: string | null;
  salaryMax: string | null;
  salaryCurrency: string | null;
  salaryInterval: string | null;
  skills: string[];
  role: Role;
  seniority: Seniority;
  minYears: number | null;
  groupKey: string;
  postedAt: Date | null;
  firstSeenAt: Date;
  closedAt: Date | null;
}

export const jobColumns = (sql: Sql) => sql`
  j.id, c.name AS company, j.title, j.url, j.apply_url AS "applyUrl", j.location_raw AS "locationRaw",
  j.workplace, j.countries, j.regions, j.cities, j.department, j.employment_type AS "employmentType",
  j.salary_min AS "salaryMin", j.salary_max AS "salaryMax", j.salary_currency AS "salaryCurrency",
  j.salary_interval AS "salaryInterval", j.skills, j.role, j.seniority, j.min_years AS "minYears",
  j.group_key AS "groupKey", coalesce(j.posted_at, j.first_seen_at) AS "postedAt",
  j.first_seen_at AS "firstSeenAt", j.closed_at AS "closedAt"`;

/**
 * Open jobs worth scoring for a profile. This is a coarse prefilter in SQL so
 * the exact rules in @rolesift/core run over hundreds of rows, not the whole table.
 */
export function candidateJobs(
  sql: Sql,
  p: { skills: string[]; roles: string[]; countries: string[] },
  since: Date | null = null,
): Promise<JobRow[]> {
  return sql<JobRow[]>`
    SELECT ${jobColumns(sql)}
    FROM jobs j JOIN companies c ON c.id = j.company_id
    WHERE j.closed_at IS NULL
      AND (j.role <> 'other' OR ${p.roles.includes('other')})
      AND (j.skills && ${p.skills}::text[] OR j.role = ANY(${p.roles}::text[]))
      AND (j.countries && ${p.countries}::text[] OR j.workplace IN ('remote','unknown')
           OR cardinality(j.countries) = 0 OR ${p.countries.length === 0})
      ${since ? sql`AND j.first_seen_at > ${since}` : sql``}
    ORDER BY j.posted_at DESC NULLS LAST
    LIMIT 5000`;
}
