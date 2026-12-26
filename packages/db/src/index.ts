import { readdir, readFile } from 'node:fs/promises';
import postgres from 'postgres';

export type Sql = postgres.Sql;

export function connect(url = process.env.DATABASE_URL): Sql {
  if (!url) throw new Error('DATABASE_URL is not set');
  // prepare:false keeps the client compatible with transaction-mode poolers such as Neon's.
  // idle_timeout drops quiet connections before a suspended serverless database can leave them dead.
  return postgres(url, { max: 10, prepare: false, idle_timeout: 60, onnotice: () => {} });
}

/** Applies every .sql file not yet recorded, each in its own transaction. */
export async function migrate(sql: Sql): Promise<string[]> {
  const dir = new URL('../migrations/', import.meta.url);
  const applied: string[] = [];
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  for (const file of files) {
    const body = await readFile(new URL(file, dir), 'utf8');
    await sql.begin(async (tx) => {
      // Serialises the API and the worker if both start at once.
      await tx`SELECT pg_advisory_xact_lock(727274)`;
      await tx`CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)`;
      const [done] = await tx`SELECT 1 FROM schema_migrations WHERE name = ${file}`;
      if (done) return;
      await tx.unsafe(body);
      await tx`INSERT INTO schema_migrations (name) VALUES (${file})`;
      applied.push(file);
    });
  }
  return applied;
}

export * from './jobs.ts';
