import type { BaseCheckpointSaver } from '@langchain/langgraph';

import type { AuditTrail, OrderTools, PolicySearch, PolicyTools, ReviewStore } from '../domain/index.js';
import type { LLM } from '../llm/typedef.js';
import type { State } from './agent.state.js';

export type AgentState = typeof State.State;
export type AgentStateUpdate = Partial<AgentState>;

export interface AgentDeps {
  llm: LLM;
  orders: OrderTools;
  policies: PolicyTools;
  policySearch: PolicySearch;
  audit: AuditTrail;
  reviews: ReviewStore;
  checkpointer: BaseCheckpointSaver;
  now: () => Date;
}

export interface AgentNode {
  execute(state: AgentState): Promise<AgentStateUpdate>;
}

export interface RunOptions {
  reviewId?: string;
}
