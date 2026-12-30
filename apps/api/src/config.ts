import type { Config } from './app.ts';

/** The app's settings as read from the environment, shared by every way of running it. */
export function configFromEnv(env: NodeJS.ProcessEnv): Config {
  const { TELEGRAM_BOT_TOKEN: bot, TELEGRAM_BOT_NAME: botName, TELEGRAM_WEBHOOK_SECRET: webhookSecret } = env;
  return {
    webOrigin: env.WEB_ORIGIN ?? 'http://localhost:3000',
    secureCookies: env.NODE_ENV === 'production',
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
  };
}

