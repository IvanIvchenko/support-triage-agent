import type { TraceEntry } from '../domain/index.js';
import { redactPii } from '../guardrails/pii.util.js';
import { Logger } from '../shared/logger/logger.js';
import type { AgentState } from './typedef.js';

const logger = new Logger('Agent');

export function step(state: AgentState, entry: TraceEntry): TraceEntry[] {
  const safeEntry = { ...entry, detail: redactPii(entry.detail) };
  logger.log('agent step', { ticketId: state.ticket?.ticketId, ...safeEntry });
  return [safeEntry];
}
