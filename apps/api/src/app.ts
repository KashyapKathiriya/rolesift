import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import Fastify from 'fastify';
import {
  hasZodFastifySchemaValidationErrors, jsonSchemaTransform, serializerCompiler, validatorCompiler,
  type ZodTypeProvider,
} from 'fastify-type-provider-zod';
import type { Sql } from '@rolesift/db';
import { accountRoutes } from './routes/account.ts';
import { jobRoutes } from './routes/jobs.ts';
import { trackingRoutes } from './routes/tracking.ts';

export interface Config {
  /** The only browser origin allowed to make state-changing requests. */
  webOrigin: string;
  secureCookies: boolean;
  telegram?: { botName: string; webhookSecret: string; reply: (chatId: string, text: string) => Promise<void> } | undefined;
  logger?: boolean;
}

export async function buildApp(sql: Sql, config: Config) {
  const app = Fastify({ logger: config.logger ?? false, trustProxy: true, bodyLimit: 64 * 1024 })
    .withTypeProvider<ZodTypeProvider>();
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cookie);
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });
  await app.register(swagger, {
    openapi: { info: { title: 'Rolesift API', version: '1.0.0' } },
    transform: jsonSchemaTransform,
  });

  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin;
    if (request.method !== 'GET' && request.method !== 'HEAD' && origin && origin !== config.webOrigin) {
      return reply.code(403).send({ error: 'Origin not allowed' });
    }
  });

  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      const first = error.validation[0]!;
      return reply.code(400).send({ error: `${first.instancePath.slice(1) || 'request'}: ${first.message}` });
    }
    if (error.statusCode && error.statusCode < 500) return reply.code(error.statusCode).send({ error: error.message });
    request.log.error(error);
    return reply.code(500).send({ error: 'Something went wrong' });
  });

  await app.register(jobRoutes(sql));
  await app.register(accountRoutes(sql, config));
  await app.register(trackingRoutes(sql));
  return app;
}
