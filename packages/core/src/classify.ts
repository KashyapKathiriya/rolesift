import type { Role, Seniority } from './types.ts';

const NON_ENGINEERING = /\b(sales|account executive|recruit(er|ing)|marketing|customer success|solutions? (engineer|architect|consultant)|support|counsel|legal|finance|accountant|designer|product manager|program manager|analyst|partner|writer|hr|talent|events? manager|developer (advocate|advocacy|relations|experience advocate|marketing|community|education)|gtm|evangelist|curriculum|collections? manager|developer (relations?|experiences? manager)|customer engineer|technical support|hardware|mechanical|electrical|optical)\b/i;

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
  ['software', /\bsoftware engineering\b.*\bintern(ship)?\b|\b(QA|quality|test automation) engineer\b|\bSDET\b|\bapplied scientist\b|\b(staff|principal|founding) engineer\b/i],
  ['devops', /\b(reliability|devsecops) engineer\b|\bSRE\b/i],
  ['data', /\b(dataops|mlops) engineer\b/i],
];

// Names the job outright, so a team called Finance or Marketing later in the title does not rule it out.
const ENGINEERING_HEAD = /\b(software|full[- ]?stack|front[- ]?end|back[- ]?end|data|devops|platform|infrastructure|reliability|machine learning|mobile|ios|android|web) (software )?(engineer|developer)\b|\bsoftware engineering intern/i;

export function classifyRole(title: string): Role {
  const head = title.split(/,|\(| [-–|] /)[0]!;
  if (!ENGINEERING_HEAD.test(head) && NON_ENGINEERING.test(title)) return 'other';
  return ROLE_PATTERNS.find(([, re]) => re.test(title))?.[0] ?? 'other';
}

export function classifySeniority(title: string): Seniority {
  // "Secrets Manager" and the like are products, not job levels.
  const t = title.replace(/member of technical staff|\b(secrets|ads|lakebase) manager\b/gi, '');
  if (/\b(intern|internship|apprentice|trainee)\b/i.test(t)) return 'intern';
  if (/\b(manager|director|head of|vp|vice president)\b/i.test(t)) return 'manager';
  if (/\b(staff|principal|distinguished|lead|architect)\b/i.test(t)) return 'staff';
  if (/\bearly career\b/i.test(t)) return 'junior';
  if (/\b(senior|sr)\b|\b(engineer|developer|SDE|SWE)[ -]?[34]\b|\bIII\b|\bIV\b/i.test(t)) return 'senior';
  if (/\b(junior|jr|graduate|new grad|entry[- ]level|associate)\b|\bI\b(?![/-])|\b(engineer|developer) 1\b/i.test(t)) return 'junior';
  return 'mid';
}

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const NUMBER = `\\d{1,2}|${WORDS.join('|')}`;
const YEARS = new RegExp(`\\b(${NUMBER})\\s*(?:\\+|(?:-|–|to)\\s*(?:${NUMBER})\\s*\\+?)?\\s*(?:or more\\s+)?(?:years?|yrs?)(?![a-z])['’]?([^.\\n]{0,80})`, 'gi');

/**
 * The highest "N years ... experience" requirement in a description, or null.
 * Postings list an overall figure plus smaller per-skill ones, so the maximum
 * of the lower bounds is the figure that gates an application.
 */
export function extractMinYears(description: string): number | null {
  let best: number | null = null;
  for (const match of description.matchAll(YEARS)) {
    const [, n, tail = ''] = match;
    const years = Number(n) || WORDS.indexOf(n!.toLowerCase()) + 1;
    const before = description.slice(Math.max(0, match.index - 40), match.index);
    // The company's own history, an upper limit or an age is not a requirement.
    if (years > 20 || /\b(last|past|over the|for over|less than|under|within)\s*$/i.test(before) || /^\s*(old|ago)\b/i.test(tail)) continue;
    if (/\bexperience\b[\s:–-]*(?:\(?\s*)?$/i.test(before)
      || /\bexperience\b|^\s*(?:of\s+)?(?:\w+[\s-]+){0,3}?(?:building|developing|designing|working|writing|shipping)\b|^\s*(?:in|as an?)\s+\w+/i.test(tail)) {
      best = Math.max(best ?? 0, years);
    }
  }
  return best;
}
