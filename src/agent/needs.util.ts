import type { AgentState } from './typedef.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';

export type WithFields<K extends keyof AgentState> = AgentState & { [P in K]-?: NonNullable<AgentState[P]> };

export function needs<K extends keyof AgentState>(state: AgentState, ...fields: K[]): WithFields<K> {
  const missing = fields.filter((field) => state[field] === undefined || state[field] === null);
  if (missing.length > 0) {
    throw new BusinessLogicError(
      `Agent step ran before its inputs existed (missing: ${missing.join(', ')}). The graph order is broken.`,
      ErrorCodes.AGENT_STATE_INVARIANT,
    );
  }
  return state as WithFields<K>;
}
