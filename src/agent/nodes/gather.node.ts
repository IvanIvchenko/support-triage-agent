import {
  bestHits,
  FLAG,
  foundByBoth,
  rulesOfHits,
  selectHits,
  type OrderTools,
  type PolicyRule,
  type PolicySearch,
} from '../../domain/index.js';
import { Logger } from '../../shared/logger/logger.js';
import { summarizeError } from '../../shared/utils/error-summary.util.js';
import { STEP, TOOL } from '../constants.js';
import { needs } from '../needs.util.js';
import { step } from '../trace.util.js';
import type { AgentNode, AgentState, AgentStateUpdate } from '../typedef.js';

/** Tool calls: searchPolicies (by meaning and words, over the loaded rules) + lookupOrder (ownership-checked). */
export class GatherNode implements AgentNode {
  private readonly logger = new Logger(GatherNode.name);

  public constructor(
    private readonly orders: OrderTools,
    private readonly policySearch: PolicySearch,
  ) {}

  public async execute(state: AgentState): Promise<AgentStateUpdate> {
    const { ticket, classification, policies } = needs(state, 'ticket', 'classification', 'policies');
    const mentionedOrderId = classification.orderIdMentioned ?? undefined;
    const flags: string[] = [];
    if (ticket.orderId && mentionedOrderId && ticket.orderId !== mentionedOrderId) flags.push(FLAG.ORDER_ID_CONFLICT);
    const orderId = ticket.orderId ?? mentionedOrderId;

    const { relatedPolicies, groundingPolicies, searched } = await this.searchPolicies(
      state,
      classification.questions,
      policies.rules,
    );

    const lookedUp = (ok: boolean, detail: string) =>
      step(state, { step: STEP.LOOKUP_ORDER, tool: TOOL.LOOKUP_ORDER, ok, detail });
    const base = { orderId, relatedPolicies, groundingPolicies, flags };

    if (!orderId) {
      return { ...base, lookup: 'no_order_id', trace: [...searched, ...lookedUp(false, 'no order id')] };
    }
    const result = await this.orders.lookupOrder(orderId, ticket.customerEmail);
    if (!result.found) {
      return {
        ...base,
        lookup: result.reason,
        trace: [...searched, ...lookedUp(false, `${orderId} ${result.reason}`)],
      };
    }
    return {
      ...base,
      lookup: 'found',
      order: result.order,
      trace: [...searched, ...lookedUp(true, `${orderId} found`)],
    };
  }

  /**
   * The rules the customer's questions are about, one search per question. They only suggest policy for a reviewer and
   * give the reply background: no decision reads them, so a search that fails costs that and nothing else.
   */
  private async searchPolicies(state: AgentState, questions: readonly string[], rules: readonly PolicyRule[]) {
    const trace = (ok: boolean, detail: string) =>
      step(state, { step: STEP.SEARCH_POLICIES, tool: TOOL.SEARCH_POLICIES, ok, detail });
    try {
      const found = await Promise.all(questions.map((question) => this.policySearch.search(question, rules)));
      const hits = selectHits(bestHits(found));
      const top = hits.map((hit) => `${hit.ruleId} (${hit.via.join('+')})`).join(', ') || 'none';
      return {
        relatedPolicies: rulesOfHits(rules, hits),
        groundingPolicies: rulesOfHits(rules, hits.filter(foundByBoth)),
        searched: trace(true, `top: ${top}`),
      };
    } catch (error) {
      this.logger.warn('policy search failed', { ticketId: state.ticket?.ticketId, err: String(error) });
      return {
        relatedPolicies: [],
        groundingPolicies: [],
        searched: trace(false, `policy search failed (${summarizeError(error)})`),
      };
    }
  }
}
