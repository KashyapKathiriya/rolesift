/**
 * Canonical skill name to the patterns that count as a mention of it.
 * A dictionary is used rather than a model so that every match can be explained.
 */
const DICTIONARY: Record<string, RegExp> = {
  TypeScript: /\btypescript\b/i,
  JavaScript: /\bjavascript\b|\bES(6|2015)\b/i,
  Python: /\bpython\b/i,
  Java: /\bjava\b(?!\s?script)/i,
  // "Go" is an English word, so it has to look like the language.
  Go: /\bgolang\b|\bGo\b(?=\s*(?:,|\/|\)|or\b|and\b))|(?:,|\/|\bin\b|\bwith\b)\s*Go\b(?![- ](?:to|the|live)\b)/,
  Rust: /\bRust\b/,
  Ruby: /\bruby\b/i,
  'Ruby on Rails': /\bRuby on Rails\b|(?<!(payment|safety|guard)[ -])\bRails\b/,
  PHP: /\bPHP\b/i,
  'C++': /\bC\+\+/,
  'C#': /\bC#|\.NET\b/,
  Swift: /\bSwift(UI)?\b/,
  Kotlin: /\bkotlin\b/i,
  Scala: /\bscala\b/i,
  Elixir: /\belixir\b/i,
  HTML: /\bHTML5?\b/i,
  CSS: /\bCSS3?\b/i,
  SQL: /\bSQL\b/i,
  React: /\bReact(\.?js)?\b(?!\s+Native)(?![a-z])/,
  'React Native': /\bReact Native\b/i,
  'Next.js': /\bNext\.?js\b/i,
  Angular: /\bangular(js)?\b/i,
  Vue: /\bVue(\.?js)?\b/,
  Svelte: /\bsvelte(kit)?\b/i,
  'Tailwind CSS': /\btailwind\b/i,
  Redux: /\bredux\b/i,
  'Node.js': /\bnode(\.js|js)\b|\bNode\b(?=\s*(?:,|\/|\)))/i,
  'Express.js': /\bexpress(\.js|js)\b/i,
  NestJS: /\bnest\.?js\b/i,
  Django: /\bdjango\b/i,
  Flask: /\bflask\b/i,
  FastAPI: /\bfastapi\b/i,
  'Spring Boot': /\bspring\s?boot\b|\bSpring framework\b/i,
  GraphQL: /\bgraphql\b/i,
  'REST APIs': /\bREST(ful)?\b(?=[\s-]*(API|service|and|,|\/|endpoint))|\bRESTful\b/,
  gRPC: /\bgRPC\b/i,
  WebSockets: /\bweb\s?sockets?\b/i,
  PostgreSQL: /\bpostgres(ql)?\b/i,
  MySQL: /\bmysql\b/i,
  MongoDB: /\bmongo(db)?\b/i,
  Redis: /\bredis\b/i,
  Elasticsearch: /\belastic\s?search\b|\bOpenSearch\b/i,
  Kafka: /\bkafka\b/i,
  RabbitMQ: /\brabbitmq\b/i,
  BullMQ: /\bbullmq\b/i,
  Prisma: /\bPrisma\b(?!\s+(Access|Cloud|SASE))/,
  AWS: /\bAWS\b|\bAmazon Web Services\b/,
  GCP: /\bGCP\b|\bGoogle Cloud\b/,
  Azure: /\bAzure\b/,
  Docker: /\bdocker\b/i,
  Kubernetes: /\bkubernetes\b|\bk8s\b/i,
  Terraform: /\bterraform\b/i,
  'CI/CD': /\bCI\s?\/\s?CD\b|\bcontinuous (integration|delivery)\b/i,
  Git: /\bgit\b|\bgithub (actions|workflows?)\b/i,
  Linux: /\blinux\b/i,
  LLMs: /\bLLMs?\b|\blarge language models?\b/i,
  RAG: /\bRAG\b|\bretrieval[- ]augmented\b/i,
  'AI Agents': /\b(AI|LLM) agents?\b|\bagentic\b/i,
  MCP: /\bMCP\b|\bModel Context Protocol\b/,
  pgvector: /\bpgvector\b/i,
  OAuth: /\bOAuth\b/i,
  Playwright: /\bplaywright\b/i,
  Vitest: /\bvitest\b/i,
  Jest: /\bJest\b/,
  Cypress: /\bCypress\b/,
};

export const SKILLS: readonly string[] = Object.keys(DICTIONARY);

export function extractSkills(text: string): string[] {
  return SKILLS.filter((skill) => DICTIONARY[skill]!.test(text));
}

/** Maps free-form user input ("nodejs", "postgres") onto canonical names. */
export function canonicalSkill(input: string): string | null {
  const wanted = input.trim();
  if (!wanted) return null;
  const exact = SKILLS.find((s) => s.toLowerCase() === wanted.toLowerCase());
  if (exact) return exact;
  if (/^git(hub|lab)$/i.test(wanted)) return 'Git';
  const bare = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#]/g, '').replace(/js$/, '');
  return SKILLS.find((s) => bare(s) === bare(wanted)) ?? extractSkills(wanted)[0] ?? null;
}

export function canonicalSkills(inputs: string[]): string[] {
  return [...new Set(inputs.map(canonicalSkill).filter((s): s is string => s !== null))];
}
