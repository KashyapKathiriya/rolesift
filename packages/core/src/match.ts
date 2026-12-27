import { normalizeCity } from './location.ts';
import type { Place, Profile, Region, Role, Seniority } from './types.ts';

export type Eligibility = 'yes' | 'unclear' | 'no';

const COVERS: Record<Region, string[]> = {
  worldwide: [],
  apac: ['IN', 'SG', 'JP', 'KR', 'CN', 'AU', 'NZ', 'PH', 'ID', 'VN', 'TW', 'HK', 'MY', 'TH', 'PK', 'BD', 'LK'],
  emea: ['GB', 'IE', 'DE', 'FR', 'NL', 'ES', 'PT', 'PL', 'RO', 'SE', 'DK', 'CH', 'RS', 'IL', 'AE', 'GR', 'NO', 'FI', 'IT', 'HU', 'CZ', 'AT', 'BE', 'LU', 'EE', 'LT', 'BG', 'UA', 'TR', 'ZA', 'EG', 'NG', 'KE', 'SA', 'QA'],
  europe: ['GB', 'IE', 'DE', 'FR', 'NL', 'ES', 'PT', 'PL', 'RO', 'SE', 'DK', 'CH', 'RS', 'GR', 'NO', 'FI', 'IT', 'HU', 'CZ', 'AT', 'BE', 'LU', 'EE', 'LT', 'BG', 'UA'],
  americas: ['US', 'CA', 'BR', 'MX', 'AR', 'CO', 'CR', 'CL', 'PE'],
  latam: ['BR', 'MX', 'AR', 'CO', 'CR', 'CL', 'PE'],
};

/** Whether someone in the profile's countries could take the job at all. */
export function eligibility(place: Place, profile: Pick<Profile, 'countries' | 'cities' | 'remote'>): Eligibility {
  const named = place.countries.some((c) => profile.countries.includes(c));
  if (profile.countries.length === 0) return 'yes';
  if (place.workplace === 'remote') {
    if (!profile.remote) return 'no';
    if (named || place.regions.includes('worldwide')) return 'yes';
    if (place.regions.some((r) => profile.countries.some((c) => COVERS[r].includes(c)))) return 'yes';
    // "Remote" with nothing else said is common and often still restricted.
    return place.countries.length || place.regions.length ? 'no' : 'unclear';
  }
  if (!named) return place.countries.length || place.regions.length ? 'no' : 'unclear';
  if (profile.cities.length && place.cities.length) {
    const wanted = profile.cities.map(normalizeCity);
    return place.cities.some((c) => wanted.includes(c)) ? 'yes' : 'no';
  }
  return 'yes';
}

export interface MatchInput extends Place {
  title: string;
  skills: string[];
  role: Role;
  seniority: Seniority;
  minYears: number | null;
  postedAt: Date | null;
}

export interface Match {
  score: number;
  eligibility: Eligibility;
  /** False when the level asked for is far above the person's. */
  reachable: boolean;
  matched: string[];
  missing: string[];
  /** Parts of the score. `adjustment` is what penalties took off, so the parts always add up to it. */
  breakdown: { role: number; skills: number; experience: number; freshness: number; location: number; adjustment: number };
  notes: string[];
}

// Niche work that shares a job family with what was asked for but not much else.
const SPECIALIST = /\b(kernel|bios|firmware|embedded(?! finance)|quantitative|salesforce|workday|servicenow|sap|netsuite|mainframe|fpga)\b/i;
const ADJACENT: Role[] = ['fullstack', 'frontend', 'backend', 'software'];

/** Deterministic 0-100 score. Returns null when the job should not be shown. */
export function scoreJob(job: MatchInput, profile: Profile, now = new Date()): Match | null {
  const where = eligibility(job, profile);
  if (where === 'no') return null;
  const title = job.title.toLowerCase();
  if (profile.exclude.some((word) => word && title.includes(word.toLowerCase()))) return null;

  const notes: string[] = [];
  const matched = job.skills.filter((s) => profile.skills.includes(s));
  const missing = job.skills.filter((s) => !profile.skills.includes(s));

  let role = 0;
  if (profile.roles.length === 0 || profile.roles.includes(job.role)) role = 30;
  else if (ADJACENT.includes(job.role) && profile.roles.some((r) => ADJACENT.includes(r))) {
    role = job.role === 'software' ? 24 : 15;
  }

  if (role === 30 && SPECIALIST.test(job.title)) role = 15;

  // Dividing by at least 4 stops a posting that names one skill scoring full marks.
  const skills = Math.round((40 * matched.length) / Math.min(Math.max(job.skills.length, 4), 10));

  let experience: number;
  if ((job.seniority === 'manager' || job.seniority === 'staff') && profile.years < 8) experience = 0;
  else if (job.minYears !== null) {
    const gap = job.minYears - profile.years;
    experience = gap <= 0 ? 20 : gap <= 1 ? 14 : gap <= 2 ? 7 : 0;
    if (gap > 0) notes.push(`Asks for ${job.minYears}+ years`);
  } else if (job.seniority === 'senior') experience = profile.years >= 4 ? 20 : 4;
  else if (job.seniority === 'mid') experience = profile.years >= 2 ? 20 : 13;
  else experience = 20;
  const senior = ['senior', 'staff', 'manager'].includes(job.seniority);
  if (senior && profile.years < 4) notes.push(`${job.seniority[0]!.toUpperCase()}${job.seniority.slice(1)}-level title`);

  const age = job.postedAt ? (now.getTime() - job.postedAt.getTime()) / 86_400_000 : Infinity;
  const freshness = age <= 3 ? 10 : age <= 14 ? 6 : age <= 30 ? 3 : 0;

  const location = where === 'unclear' ? -8 : 0;
  if (where === 'unclear') notes.push('Posting does not say which countries can apply');

  // Matching skills cannot make up for a level far above the person's.
  const outOfReach = (job.minYears !== null && job.minYears - profile.years >= 3)
    || (job.minYears === null && senior && profile.years < 3)
    || ((job.seniority === 'staff' || job.seniority === 'manager') && profile.years < 4);
  if (outOfReach) experience = 0;
  const stale = age > 365;
  if (stale) notes.push('Posted over a year ago');

  const parts = { role, skills: Math.min(skills, 40), experience, freshness, location };
  const raw = role + parts.skills + experience + freshness + location - (outOfReach ? 20 : 0) - (stale ? 10 : 0);
  // A role the person did not ask for should not rank on recency alone.
  const score = Math.max(0, Math.min(100, role === 0 ? Math.round(raw / 2) : raw));
  const adjustment = score - (role + parts.skills + experience + freshness + location);
  return { score, eligibility: where, reachable: !outOfReach, matched, missing, breakdown: { ...parts, adjustment }, notes };
}
