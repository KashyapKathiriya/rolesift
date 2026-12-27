import { z } from 'zod';
import { ROLES, SENIORITIES, canonicalSkills } from '@rolesift/core';

export const STATUSES = ['saved', 'applied', 'interview', 'offer', 'rejected'] as const;

const words = (max: number) => z.array(z.string().trim().min(1).max(60)).max(max);

export const profileInput = z.object({
  skills: words(60).default([]).transform(canonicalSkills),
  roles: z.array(z.enum(ROLES)).max(ROLES.length).default([]),
  countries: z.array(z.string().regex(/^[A-Za-z]{2}$/).transform((c) => c.toUpperCase())).max(20).default([]),
  cities: words(20).default([]),
  remote: z.boolean().default(true),
  years: z.number().min(0).max(50).default(0),
  exclude: words(20).default([]),
});

export const job = z.object({
  id: z.string(),
  company: z.string(),
  title: z.string(),
  url: z.string(),
  applyUrl: z.string(),
  locations: z.array(z.string()),
  workplace: z.enum(['remote', 'hybrid', 'onsite', 'unknown']),
  countries: z.array(z.string()),
  skills: z.array(z.string()),
  role: z.enum(ROLES),
  seniority: z.enum(SENIORITIES),
  minYears: z.number().nullable(),
  salary: z.object({ min: z.number().nullable(), max: z.number().nullable(), currency: z.string().nullable(), interval: z.string().nullable() }).nullable(),
  postedAt: z.string().nullable(),
  closed: z.boolean(),
});

export const match = z.object({
  score: z.number(),
  eligibility: z.enum(['yes', 'unclear', 'no']),
  reachable: z.boolean(),
  matched: z.array(z.string()),
  missing: z.array(z.string()),
  breakdown: z.object({ role: z.number(), skills: z.number(), experience: z.number(), freshness: z.number(), location: z.number(), adjustment: z.number() }),
  notes: z.array(z.string()),
});

export const jobPage = z.object({ total: z.number(), items: z.array(job) });
export const matchPage = z.object({ total: z.number(), items: z.array(z.object({ job, match })) });
export const savedProfile = z.object({
  skills: z.array(z.string()), roles: z.array(z.enum(ROLES)), countries: z.array(z.string()), cities: z.array(z.string()),
  remote: z.boolean(), years: z.number(), exclude: z.array(z.string()),
  minScore: z.number(), feedPath: z.string(), telegramLinked: z.boolean(), telegramAvailable: z.boolean(),
});
export const application = z.object({
  jobId: z.string(), status: z.enum(STATUSES), notes: z.string(), appliedAt: z.string().nullable(), updatedAt: z.string(), job,
});
export const error = z.object({ error: z.string() });
export const ok = z.object({ ok: z.literal(true) });
