import { readFile } from 'node:fs/promises';
import { connect, migrate } from '@rolesift/db';
import { recordMatches, sendAlerts, telegramSender } from './alerts.ts';
import { ingestAll } from './ingest.ts';
import { syncCompanyList } from './companies.ts';

const sql = connect();
try {
  await migrate(sql);
  await syncCompanyList(sql, JSON.parse(await readFile(new URL('../companies.json', import.meta.url), 'utf8')));
  const result = await ingestAll(sql);
  const recorded = await recordMatches(sql);
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const messages = token ? await sendAlerts(sql, telegramSender(token)) : 0;
  console.log(JSON.stringify({ ...result, matches: recorded, messages }));
  // Fail the scheduled run when most boards fail, so GitHub sends a notification.
  if (result.failed > result.ok) process.exitCode = 1;
} finally {
  await sql.end();
}
