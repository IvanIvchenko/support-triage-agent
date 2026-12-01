import {
  orderChangedOutcome,
  orderChangedSince,
  refundFailureOutcome,
  reviewedOutcome,
  type Order,
  type OrderTools,
  type Outcome,
  type ReviewAnswer,
} from '../../domain/index.js';
import { STEP, TOOL } from '../constants.js';
import { needs } from '../needs.util.js';
import { step } from '../trace.util.js';
import type { AgentNode, AgentState, AgentStateUpdate } from '../typedef.js';

export class ApplyReviewNode implements AgentNode {
  public constructor(
    private readonly orders: OrderTools,
    private readonly now: () => Date,
  ) {}

  public async execute(state: AgentState): Promise<AgentStateUpdate> {
    const { ticket, order, review } = needs(state, 'ticket', 'order', 'review');
    const answer: ReviewAnswer = {
      action: review.status === 'approved' ? 'approve' : 'deny',
      reviewer: review.reviewer ?? 'unknown',
      note: review.note,
    };
    if (answer.action === 'deny') return this.update(state, reviewedOutcome(answer, order, state.citations), []);

    const current = await this.orders.lookupOrder(order.orderId, ticket.customerEmail);
    const checked = step(state, {
      step: STEP.LOOKUP_ORDER,
      tool: TOOL.LOOKUP_ORDER,
      ok: current.found,
      detail: current.found ? `${order.orderId} re-checked before paying` : `${order.orderId} ${current.reason}`,
    });
    if (!current.found) return this.update(state, refundFailureOutcome('not_found', order), checked);

    const stopped = this.notToPay(order, current.order, ticket.ticketId, state.citations);
    if (stopped) return this.update(state, stopped, checked);

    const refund = await this.orders.recordRefund(order.orderId, ticket.ticketId, current.order.amount, this.now());
    const outcome = refund.ok
      ? reviewedOutcome(answer, current.order, state.citations)
      : refundFailureOutcome(refund.reason, current.order);
    const recorded = step(state, {
      step: STEP.EXECUTE_REFUND,
      tool: TOOL.RECORD_REFUND,
      ok: refund.ok,
      detail: refund.ok ? `refunded ${current.order.amount.toFixed(2)} after review` : refund.reason,
    });
    return this.update(state, outcome, [...checked, ...recorded]);
  }

  private notToPay(shown: Order, current: Order, ticketId: string, citations: string[]): Outcome | undefined {
    if (current.refunded && current.refundedByTicket !== ticketId) {
      return refundFailureOutcome('already_refunded', current);
    }
    const changed = orderChangedSince(shown, current);
    return changed ? orderChangedOutcome(changed, current, citations) : undefined;
  }

  private update(state: AgentState, outcome: Outcome, extra: AgentState['trace']) {
    return {
      decision: outcome.decision,
      refundAmount: outcome.refundAmount,
      reasons: outcome.reasons,
      facts: outcome.facts,
      citations: outcome.citations,
      policyNotes: [],
      trace: [
        ...extra,
        ...step(state, {
          step: STEP.APPLY_REVIEW,
          ok: true,
          detail: `${outcome.decision}: ${outcome.reasons.join(' ')}`,
        }),
      ],
    };
  }
}
