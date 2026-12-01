import { AgentService } from './agent/agent.service.js';
import { ApprovalsService } from './approvals/approvals.service.js';
import { AuditRepository } from './audit/audit.repository.js';
import { AuditService } from './audit/audit.service.js';
import type { ConfigService } from './config/config.service.js';
import { KnexCheckpointSaver } from './db/knex-checkpoint.saver.js';
import type { Database } from './db/typedef.js';
import {
  RULE,
  type AuditTrail,
  type Embedder,
  type OrderTools,
  type PolicySearch,
  type PolicyTools,
  type ReviewStore,
} from './domain/index.js';
import { createEmbedder } from './embeddings/embedder.factory.js';
import { HealthService } from './health/health.service.js';
import { createLlm } from './llm/llm.factory.js';
import type { LLM } from './llm/typedef.js';
import { OrdersMapper } from './orders/orders.mapper.js';
import { OrdersRepository } from './orders/orders.repository.js';
import { OrdersService } from './orders/orders.service.js';
import { PoliciesMapper } from './policies/policies.mapper.js';
import { PoliciesRepository } from './policies/policies.repository.js';
import { PoliciesService } from './policies/policies.service.js';
import { PolicyIndexRepository } from './policies/policy-index.repository.js';
import { PolicyIndexService } from './policies/policy-index.service.js';
import { ReviewsMapper } from './reviews/reviews.mapper.js';
import { ReviewsRepository } from './reviews/reviews.repository.js';
import { ReviewsService } from './reviews/reviews.service.js';
import { Logger } from './shared/logger/logger.js';
import { TicketsService } from './tickets/tickets.service.js';

export interface Ports {
  orders: OrderTools;
  policies: PolicyTools;
  policySearch: PolicySearch;
  audit: AuditTrail;
  reviews: ReviewStore;
}

export interface ContainerOptions {
  config: ConfigService;
  database: Database;
  llm?: LLM;
  embedder?: Embedder;
  now?: () => Date;
  ports?: Partial<Ports>;
}

export interface Container extends Ports {
  config: ConfigService;
  database: Database;
  llm: LLM;
  agent: AgentService;
  tickets: TicketsService;
  approvals?: ApprovalsService;
  health: HealthService;
  verify(): Promise<void>;
  close(): Promise<void>;
}

export function createPorts(database: Database, embedder: Embedder): Ports & { policies: PoliciesService } {
  return {
    orders: new OrdersService(new OrdersRepository(database), new OrdersMapper()),
    policies: new PoliciesService(new PoliciesRepository(database), new PoliciesMapper()),
    policySearch: new PolicyIndexService(new PolicyIndexRepository(database), embedder),
    audit: new AuditService(new AuditRepository(database)),
    reviews: new ReviewsService(new ReviewsRepository(database), new ReviewsMapper()),
  };
}

const logger = new Logger('Container');

async function warmUpSearch(ports: Ports): Promise<void> {
  try {
    await ports.policySearch.search('warm up', (await ports.policies.loadSnapshot()).rules);
  } catch (error) {
    logger.warn('policy search is not ready; tickets run without rule suggestions until it is', { err: String(error) });
  }
}

export function createContainer(options: ContainerOptions): Container {
  const { config, database } = options;
  const llm = options.llm ?? createLlm(config);
  const now = options.now ?? (() => new Date());
  const defaults = createPorts(database, options.embedder ?? createEmbedder(config));
  const ports: Ports = { ...defaults, ...options.ports };

  const agent = new AgentService({ llm, ...ports, checkpointer: new KnexCheckpointSaver(database), now });
  const tickets = new TicketsService(agent, { reviewsEnabled: Boolean(config.get('REVIEW_TOKEN')) });
  const health = new HealthService(async () => void (await database.raw('select 1')), llm.name);

  return {
    config,
    database,
    llm,
    ...ports,
    agent,
    tickets,
    approvals: config.get('REVIEW_TOKEN') ? new ApprovalsService(ports.reviews, agent) : undefined,
    health,
    verify: async () => {
      await defaults.policies.assertRulesExist(Object.values(RULE));
      await warmUpSearch(defaults);
    },
    close: () => database.destroy(),
  };
}
