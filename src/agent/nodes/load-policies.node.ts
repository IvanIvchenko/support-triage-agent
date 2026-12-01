import type { PolicyTools } from '../../domain/index.js';
import { STEP, TOOL } from '../constants.js';
import { step } from '../trace.util.js';
import type { AgentNode, AgentState, AgentStateUpdate } from '../typedef.js';

export class LoadPoliciesNode implements AgentNode {
  public constructor(private readonly policies: PolicyTools) {}

  public async execute(state: AgentState): Promise<AgentStateUpdate> {
    const snapshot = await this.policies.loadSnapshot();
    return {
      policies: snapshot,
      trace: step(state, {
        step: STEP.LOAD_POLICIES,
        tool: TOOL.LOAD_POLICY_SNAPSHOT,
        ok: true,
        detail: `${snapshot.rules.length} rules`,
      }),
    };
  }
}
