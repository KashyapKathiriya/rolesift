import { writeFile } from 'node:fs/promises';
import postgres from 'postgres';
import { buildApp } from './app.ts';

// Building the app registers every route; no query runs, so no database is needed.
const sql = postgres({ host: 'unused' });
const app = await buildApp(sql, { webOrigin: '', secureCookies: true });
await app.ready();
await writeFile(new URL('../openapi.json', import.meta.url), `${JSON.stringify(app.swagger(), null, 2)}\n`);
await app.close();
await sql.end();
