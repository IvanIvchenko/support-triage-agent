import { randomUUID } from 'node:crypto';
import type { IncomingMessage } from 'node:http';

import type { FastifyBaseLogger } from 'fastify';

import { NestFactory } from '@nestjs/core';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';
import type { Container } from './container.js';
import { Logger } from './shared/logger/logger.js';
import { requestContext } from './shared/logger/request-context.js';

const REQUEST_TIMEOUT_MS = 60_000;
const REQUEST_ID_HEADER = 'x-request-id';
const SAFE_REQUEST_ID = /^[A-Za-z0-9._-]{1,64}$/;

export async function buildServer(container: Container): Promise<NestFastifyApplication> {
  const adapter = new FastifyAdapter({
    loggerInstance: Logger.pino as FastifyBaseLogger,
    bodyLimit: container.config.get('BODY_LIMIT_BYTES'),
    requestTimeout: REQUEST_TIMEOUT_MS,
    genReqId: (request: IncomingMessage) => {
      const supplied = request.headers[REQUEST_ID_HEADER];
      return typeof supplied === 'string' && SAFE_REQUEST_ID.test(supplied) ? supplied : randomUUID();
    },
  });
  const fastify = adapter.getInstance();

  fastify.removeContentTypeParser('text/plain');

  fastify.addHook('onRequest', (request, reply, done) => {
    void reply.header('X-Request-Id', request.id);
    requestContext.run({ requestId: request.id }, done);
  });

  fastify.addHook('onSend', async (_request, reply) => {
    reply.header('Cache-Control', 'no-store');
    reply.header('X-Content-Type-Options', 'nosniff');
  });

  const app = await NestFactory.create<NestFastifyApplication>(AppModule.register(container), adapter, {
    logger: false,
    abortOnError: false,
    bodyParser: false,
  });
  if (container.config.get('API_DOCS')) {
    const document = new DocumentBuilder()
      .setTitle('Support Triage Agent')
      .setDescription('Triage support tickets and resolve refund and order-status requests.')
      .setVersion('1.0')
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, document));
  }
  await app.init();
  await fastify.ready();
  return app;
}
