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

// A short line that introduces the part about the job itself.
const ROLE_HEADING = /^(?:(?:about (?:the|this) (?:role|job|position|opportunity))|the (?:role|opportunity)|role (?:overview|summary|description)|job (?:description|summary)|what (?:you['’]?ll|you will) (?:do|be doing|work on)|(?:key )?responsibilities|your (?:role|responsibilities|impact)|position (?:overview|summary))\b[^.\n]{0,40}$/im;

/**
 * A preview of a description that starts at the role itself when the posting has
 * a recognisable heading, skipping the company introduction most of them open with.
 */
export function excerpt(description: string, max = 1100): string {
  const heading = ROLE_HEADING.exec(description);
  // A heading with almost nothing after it is a table of contents or a footer.
  const from = heading && description.length - heading.index > 300 ? heading.index : 0;
  const text = description.slice(from);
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
