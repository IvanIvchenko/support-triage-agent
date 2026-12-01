import type { Order } from './order.js';
import type { Result } from './result.js';

export type Verdict = Result['decision'];

export interface Outcome {
  decision: Verdict;
  reasons: string[];
  facts: string[];
  citations: string[];
  refundAmount: number;
}

export const buildOutcome = (
  decision: Verdict,
  reasons: string[],
  facts: string[],
  citations: string[] = [],
  refundAmount = 0,
): Outcome => ({
  decision,
  reasons,
  facts,
  citations,
  refundAmount,
});

export const HUMAN_REVIEW_FACTS = ['A team member will review your request and reply shortly.'];

export const orderFact = (order: Pick<Order, 'orderId' | 'item'>): string =>
  `Regarding order ${order.orderId} (${order.item}).`;
