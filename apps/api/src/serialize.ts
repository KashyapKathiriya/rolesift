import type { z } from 'zod';
import type { JobRow } from '@rolesift/db';
import type { job } from './schemas.ts';

const num = (v: string | null) => (v === null ? null : Number(v));

export function toJob(row: JobRow & { locations?: string[] }): z.infer<typeof job> {
  const salary = { min: num(row.salaryMin), max: num(row.salaryMax), currency: row.salaryCurrency, interval: row.salaryInterval };
  return {
    id: row.id, company: row.company, title: row.title, url: row.url, applyUrl: row.applyUrl,
    locations: [...new Set((row.locations ?? [row.locationRaw]).flatMap((l) => l.split('; ')).filter(Boolean))],
    workplace: row.workplace, countries: row.countries, skills: row.skills, role: row.role,
    seniority: row.seniority, minYears: row.minYears,
    salary: salary.min === null && salary.max === null ? null : salary,
    postedAt: row.postedAt?.toISOString() ?? null,
    closed: row.closedAt !== null,
  };
}
