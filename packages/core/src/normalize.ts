import { createHash } from 'node:crypto';
import { classifyRole, classifySeniority, extractMinYears } from './classify.ts';
import { parsePlace } from './location.ts';
import { extractSkills } from './skills.ts';
import { excerpt } from './text.ts';
import type { NormalizedPosting, RawPosting } from './types.ts';

const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);

// Bump after changing how any field is derived, so stored postings are worked out again.
export const ENGINE_VERSION = '3';

const clean = <T extends string | null>(v: T) => (v?.replaceAll('\u0000', '') ?? v) as T;

/** Strips the location suffixes companies add when posting one role per city. */
export function baseTitle(title: string): string {
  let t = title.toLowerCase().replace(/\s+/g, ' ').trim();
  t = t.replace(/\s*[([][^)\]]*(remote|hybrid|india|usa?|emea|apac|bengaluru|bangalore|london|berlin)[^)\]]*[)\]]\s*$/i, '');
  const tail = t.match(/^(.*?)(?:\s+[-–|]\s+|,\s+)([^-–|,]+)$/);
  if (tail) {
    const place = parsePlace([tail[2]!], 'unknown');
    // "Distributed" alone says where; "Distributed Databases" names a team.
    if (place.countries.length || place.regions.length || /^(remote|hybrid|distributed|on[- ]?site|in[- ]office)$/.test(tail[2]!.trim())) t = tail[1]!;
  }
  return t;
}

export function normalizePosting(company: string, input: RawPosting): NormalizedPosting {
  // One NUL byte would make Postgres reject the company's whole board.
  const raw = {
    ...input, externalId: clean(input.externalId), title: clean(input.title), locations: input.locations.map(clean),
    department: clean(input.department), employmentType: clean(input.employmentType), descriptionText: clean(input.descriptionText),
  };
  const place = parsePlace(raw.locations, raw.workplaceHint, raw.countryHints);
  const segments = raw.locations.flatMap((l) => l.split(';')).map((l) => l.trim()).filter(Boolean);
  // "In-Office" or "N/A" beside a real place is a form field, not a location.
  const places = segments.filter((l) => !/^(hybrid|in[- ]office|distributed|remote|n\/a|location)$/i.test(l));
  const locationRaw = [...new Set(places.length ? places : segments)].join('; ');
  const description = raw.descriptionText.slice(0, 20_000);
  const title = raw.title.trim();
  return {
    ...raw,
    ...place,
    title,
    descriptionText: description,
    locationRaw,
    skills: extractSkills(`${title}\n${description}`),
    role: classifyRole(title),
    seniority: classifySeniority(title),
    minYears: extractMinYears(description),
    groupKey: hash(company, baseTitle(title), // The role itself, not the company introduction that every posting shares.
      excerpt(description, 300).replace(/\s+/g, ' ').toLowerCase()),
    contentHash: hash(ENGINE_VERSION, company, title, locationRaw, raw.url, raw.applyUrl, description, JSON.stringify([raw.salary, raw.workplaceHint, raw.employmentType, raw.department])),
  };
}
