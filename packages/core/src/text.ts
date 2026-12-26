const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '-', mdash: '-',
  rsquo: "'", lsquo: "'", ldquo: '"', rdquo: '"', bull: '-', hellip: '...', middot: '-',
};

export function decodeEntities(input: string): string {
  return input.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : match;
    }
    return NAMED[code.toLowerCase()] ?? match;
  });
}

// Where a posting turns from the company to the job. Headings are short lines of their own.
const heading = (names: string) => new RegExp(`^[^\\S\\n]*(?:${names})\\b[^.!?\\n]{0,45}$`, 'im');

const ABOUT_THE_JOB = heading([
  'about (?:the|this) (?:role|roll|job|position|opportunity)', 'the (?:role|opportunity|position|impact|difference)',
  '(?:role|position|job) (?:overview|summary|description|purpose|expectations)', 'your (?:role|responsibilities|impact|mission)',
  'what (?:you[\'’]?ll|you will) (?:do|be doing|work on|own|build)', 'what you[\'’]?ll be (?:doing|working on)',
  '(?:key |core |primary |job )?(?:duties and )?responsibilities', 'in this role', 'a (?:typical day|day in the life)',
  'what your day will (?:be|look) like', 'as an? [a-z ]{3,30}, you will', 'you will:?[^\\S\\n]*$', 'the mission', 'what is the role',
].join('|'));

// The same turn made in running text, for postings with no headings.
const OPENING_LINE = /^[^\S\n]*(?:as an? [^.\n]{3,80}?(?:engineer|developer|scientist|intern|analyst|member)\b|in this (?:role|position)\b|we(?:['’]re| are) (?:looking for|hiring|seeking)\b|we(?:['’]re| are) seeking\b|(?:we are |we['’]re )?looking for an? )/im;

const ABOUT_THE_TEAM = heading('about (?:the|our) team');

// Better than the company introduction when nothing above is present.
const REQUIREMENTS = heading([
  'what (?:we|you)[\'’]?(?: are|\'re)? ?(?:look(?:ing)? for|need|bring|have)', 'what you[\'’]?ll (?:need|bring)',
  '(?:minimum |basic |preferred )?(?:qualifications|requirements)', 'your (?:expertise|experience|skills)', 'who you are',
  'required (?:knowledge|skills|experience)', 'you (?:might|may) (?:be a (?:good )?fit|thrive)', 'skills and experience',
].join('|'));

/** Index where the part about the job starts, or 0 when nothing marks it. */
function roleStart(description: string): number {
  // A match with almost nothing after it is a table of contents or a footer.
  const at = (re: RegExp) => {
    const index = re.exec(description)?.index;
    return index !== undefined && description.length - index > 300 ? index : null;
  };
  const found = [at(ABOUT_THE_JOB), at(OPENING_LINE)].filter((i): i is number => i !== null);
  return found.length ? Math.min(...found) : at(ABOUT_THE_TEAM) ?? at(REQUIREMENTS) ?? 0;
}

/**
 * A preview of a description that starts at the role itself where the posting
 * allows it, skipping the company introduction most of them open with.
 */
export function excerpt(description: string, max = 1100): string {
  const text = description.slice(roleStart(description)).trimStart();
  return text.length > max ? `${text.slice(0, max).replace(/\s+\S*$/, '')}...` : text;
}

/**
 * Reduces a job description to plain text. The result is only ever rendered
 * as text, never as HTML, so this does not need to be a sanitiser.
 */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<li\b[^>]*>/gi, '\n- ')
      .replace(/<\/(p|div|h[1-6]|ul|ol|li|tr)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[^\S\n]+/g, ' ')
    .replace(/ ?\n ?/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
