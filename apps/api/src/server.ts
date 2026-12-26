import { connect, migrate } from '@rolesift/db';
import { buildApp } from './app.ts';

const env = process.env;
const production = env.NODE_ENV === 'production';
const sql = connect();
await migrate(sql);

const { TELEGRAM_BOT_TOKEN: bot, TELEGRAM_BOT_NAME: botName, TELEGRAM_WEBHOOK_SECRET: webhookSecret } = env;
const app = await buildApp(sql, {
  webOrigin: env.WEB_ORIGIN ?? 'http://localhost:3000',
  secureCookies: production,
  logger: true,
  telegram: bot && botName && webhookSecret
    ? {
        botName,
        webhookSecret,
        reply: async (chatId, text) => {
          await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text }), signal: AbortSignal.timeout(10_000),
          });
        },
      }
    : undefined,
});

await app.listen({ port: Number(env.PORT ?? 4000), host: '0.0.0.0' });
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, async () => { await app.close(); await sql.end(); process.exit(0); });
}
