export const SOURCES = ['greenhouse', 'lever', 'ashby'] as const;
export type Source = (typeof SOURCES)[number];

export const ROLES = ['fullstack', 'frontend', 'backend', 'software', 'mobile', 'data', 'ml', 'devops', 'other'] as const;
export type Role = (typeof ROLES)[number];

export const SENIORITIES = ['intern', 'junior', 'mid', 'senior', 'staff', 'manager'] as const;
export type Seniority = (typeof SENIORITIES)[number];

export type Workplace = 'remote' | 'hybrid' | 'onsite' | 'unknown';
export type Region = 'worldwide' | 'apac' | 'emea' | 'europe' | 'americas' | 'latam';

export interface Place {
  workplace: Workplace;
  /** ISO 3166-1 alpha-2 codes the posting names. */
  countries: string[];
  /** Broad regions the posting names, mostly on remote roles. */
  regions: Region[];
  cities: string[];
}

export interface Salary {
  min: number | null;
  max: number | null;
  currency: string | null;
  interval: string | null;
}

/** What a source adapter returns, before any derived fields. */
export interface RawPosting {
  externalId: string;
  title: string;
  url: string;
  applyUrl: string;
  locations: string[];
  workplaceHint: Workplace;
  countryHints: string[];
  department: string | null;
  employmentType: string | null;
  salary: Salary | null;
  descriptionText: string;
  postedAt: Date | null;
}

export interface NormalizedPosting extends RawPosting, Place {
  locationRaw: string;
  skills: string[];
  role: Role;
  seniority: Seniority;
  minYears: number | null;
  groupKey: string;
  contentHash: string;
}

export interface Profile {
  skills: string[];
  roles: Role[];
  countries: string[];
  cities: string[];
  remote: boolean;
  years: number;
  exclude: string[];
}
