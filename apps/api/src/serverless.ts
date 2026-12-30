import type { IncomingMessage, ServerResponse } from 'node:http';
import { connect, migrate } from '@rolesift/db';
import { buildApp } from './app.ts';
import { configFromEnv } from './config.ts';

async function start() {
  const sql = connect();
  await migrate(sql);
  const app = await buildApp(sql, configFromEnv(process.env));
  await app.ready();
  return app;
}

let starting: ReturnType<typeof start> | undefined;

/** One function invocation per request; the app is built once and reused while the instance is warm. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  // A failed start (database briefly away) is retried by the next request instead of being kept.
  starting ??= start().catch((error) => { starting = undefined; throw error; });
  try {
    (await starting).server.emit('request', req, res);
  } catch (error) {
    console.error(error);
    res.writeHead(503, { 'content-type': 'application/json' }).end('{"error":"Starting up. Try again in a moment."}');
  }
}
