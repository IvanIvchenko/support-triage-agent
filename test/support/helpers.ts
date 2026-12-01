import type { InjectOptions } from 'fastify';

import { ConfigService } from '../../src/config/config.service.js';
import { createContainer, createPorts, type Container, type Ports } from '../../src/container.js';
import type { Database } from '../../src/db/typedef.js';
import type { Embedder, Order } from '../../src/domain/index.js';
import { HashEmbedder } from '../../src/embeddings/hash.embedder.js';
import { MockLlmService } from '../../src/llm/mock.service.js';
import type { LLM } from '../../src/llm/typedef.js';
import { buildServer } from '../../src/server.js';
import { openTestDatabase } from './database.js';
import { NOW } from './fixtures.js';

export { NOW } from './fixtures.js';

export interface TestContainerOptions {
  orders?: Order[];
  embedder?: Embedder;
  llm?: LLM;
  env?: Record<string, string>;
  wrapPorts?: (ports: Ports) => Ports;
  database?: Database;
  now?: () => Date;
}

export async function createTestContainer(options: TestContainerOptions = {}): Promise<Container> {
  const database = options.database ?? (await openTestDatabase({ orders: options.orders }));
  const embedder = options.embedder ?? new HashEmbedder();
  return createContainer({
    config: ConfigService.fromObject({
      LLM_TIMEOUT_MS: '1000',
      LLM_MAX_RETRIES: '0',
      ...options.env,
    }),
    database,
    llm: options.llm ?? new MockLlmService(),
    embedder,
    now: options.now ?? (() => NOW),
    ports: options.wrapPorts?.(createPorts(database, embedder)),
  });
}

export const run = async (raw: unknown, container?: Container) =>
  (container ?? (await createTestContainer())).agent.run(raw);

export const ticket = (over: Record<string, unknown> = {}) => ({
  ticketId: 'T-1',
  customerEmail: 'anna@example.com',
  orderId: 'ORD-1001',
  subject: 'Refund',
  body: 'I want my money back for the headphones.',
  ...over,
});

export async function createTestServer(options: TestContainerOptions = {}) {
  const container = await createTestContainer(options);
  const nest = await buildServer(container);
  const app = {
    inject: (options: InjectOptions) => nest.getHttpAdapter().getInstance().inject(options),
    close: () => nest.close(),
  };
  return { app, container };
}
