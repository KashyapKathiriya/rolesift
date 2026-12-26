import type { Role, Seniority } from './types.ts';

const NON_ENGINEERING = /\b(sales|account executive|recruit(er|ing)|marketing|customer success|solutions? (engineer|architect|consultant)|support|counsel|legal|finance|accountant|designer|product manager|program manager|analyst|partner|writer|hr|talent|events? manager|developer (advocate|advocacy|relations|experience advocate|marketing|community|education)|customer engineer|technical support|hardware|mechanical|electrical|optical)\b/i;

const ROLE_PATTERNS: [Role, RegExp][] = [
  ['fullstack', /\bfull[- ]?stack\b/i],
  ['frontend', /\bfront[- ]?end\b|\bui engineer\b|\bweb (engineer|developer)\b|\breact (engineer|developer)\b/i],
  ['backend', /\bback[- ]?end\b|\bserver[- ]side\b|\bAPI (engineer|developer)\b/i],
  ['mobile', /\b(mobile|ios|android|react native|flutter)\b/i],
  ['ml', /\b(machine learning|ML|AI|deep learning|research) (engineer|scientist)\b/i],
  ['data', /\bdata (engineer|scientist|platform)\b|\banalytics engineer\b/i],
  ['devops', /\b(devops|SRE|site reliability|infrastructure|platform|cloud|security) engineer\b/i],
  ['software', /\b(software|product|application) (engineer|developer|development)\b|\bSDE\b|\bSWE\b|\bmember of technical staff\b|\bforward deployed (software )?engineer\b|\b(java|python|golang|go|rust|ruby|typescript|node(\.js)?|react|kernel|distributed systems|systems|applications?) (software )?engineer\b|\bdeveloper\b(?!\s+(platform|programs?|tools marketing))/i],
  ['software', /c\+\+ (software )?engineer\b/i],
];

export function classifyRole(title: string): Role {
  if (NON_ENGINEERING.test(title)) return 'other';
  return ROLE_PATTERNS.find(([, re]) => re.test(title))?.[0] ?? 'other';
}

export function classifySeniority(title: string): Seniority {
  const t = title.replace(/member of technical staff/i, '');
  if (/\b(intern|internship|apprentice|trainee)\b/i.test(t)) return 'intern';
  if (/\b(manager|director|head of|vp|vice president)\b/i.test(t)) return 'manager';
  if (/\b(staff|principal|distinguished|lead|architect)\b/i.test(t)) return 'staff';
  if (/\b(senior|sr)\b|\bIII\b|\bIV\b/i.test(t)) return 'senior';
  if (/\b(junior|jr|graduate|new grad|entry[- ]level|associate)\b|\bI\b(?![/-])|\b(engineer|developer) 1\b/i.test(t)) return 'junior';
  return 'mid';
}

/**
 * The highest "N years ... experience" requirement in a description, or null.
 * Postings list an overall figure plus smaller per-skill ones, so the maximum
 * of the lower bounds is the figure that gates an application.
 */
export function extractMinYears(description: string): number | null {
  const re = /\b(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2}\s*\+?)?\s*(?:years?|yrs?)\b([^.\n]{0,80})/gi;
  let best: number | null = null;
  for (const [, n, tail] of description.matchAll(re)) {
    const years = Number(n);
    if (years <= 20 && /\bexperience\b|\bbuilding\b|\bdeveloping\b|\bas an? \w+/i.test(tail ?? '')) {
      best = Math.max(best ?? 0, years);
    }
  }
  return best;
}
