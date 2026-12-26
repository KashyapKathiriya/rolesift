import { createHash } from 'node:crypto';
import { classifyRole, classifySeniority, extractMinYears } from './classify.ts';
import { parsePlace } from './location.ts';
import { extractSkills } from './skills.ts';
import type { NormalizedPosting, RawPosting } from './types.ts';

const hash = (...parts: string[]) => createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);

/** Strips the location suffixes companies add when posting one role per city. */
export function baseTitle(title: string): string {
  let t = title.toLowerCase().replace(/\s+/g, ' ').trim();
  t = t.replace(/\s*[([][^)\]]*(remote|hybrid|india|usa?|emea|apac|bengaluru|bangalore|london|berlin)[^)\]]*[)\]]\s*$/i, '');
  const tail = t.match(/^(.*?)(?:\s+[-–|]\s+|,\s+)([^-–|,]+)$/);
  if (tail) {
    const place = parsePlace([tail[2]!], 'unknown');
    if (place.countries.length || place.regions.length || place.workplace !== 'unknown') t = tail[1]!;
  }
  return t;
}

export function normalizePosting(company: string, raw: RawPosting): NormalizedPosting {
  const place = parsePlace(raw.locations, raw.workplaceHint, raw.countryHints);
  const locationRaw = [...new Set(raw.locations.filter(Boolean))].join('; ');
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
    groupKey: hash(company, baseTitle(title), description.replace(/\s+/g, ' ').slice(0, 600).toLowerCase()),
    contentHash: hash(title, locationRaw, raw.url, raw.applyUrl, description, JSON.stringify([raw.salary, raw.workplaceHint, raw.employmentType, raw.department])),
  };
}
