import { connect, migrate } from '@rolesift/db';
import { buildApp } from './app.ts';
import { configFromEnv } from './config.ts';

const env = process.env;
const sql = connect();
await migrate(sql);

const app = await buildApp(sql, configFromEnv(env));

await app.listen({ port: Number(env.PORT ?? 4000), host: '0.0.0.0' });
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); await sql.end(); process.exit(0); });
}
