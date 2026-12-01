import { z } from 'zod';

import { FLAG } from './constants.js';
import type { OrderLookup } from './decision.js';
import { roundMoney } from './money.js';
import type { Order } from './order.js';
import { buildOutcome, HUMAN_REVIEW_FACTS, orderFact, type Outcome } from './outcome.js';
import type { Result } from './result.js';
import type { Classification } from './ticket.js';

export const reviewAnswerSchema = z.object({
  action: z.enum(['approve', 'deny']),
  reviewer: z.string().trim().min(1).max(80),
  note: z.string().trim().max(500).optional(),
});
export type ReviewAnswer = z.infer<typeof reviewAnswerSchema>;

const BLOCKING_FLAGS: readonly string[] = [
  FLAG.PROMPT_INJECTION_SUSPECTED,
  FLAG.CLASSIFIER_FAILED,
  FLAG.ORDER_ID_CONFLICT,
];

export interface ReviewInput {
  decision?: string;
  lookup: OrderLookup;
  order?: Order;
  classification?: Classification;
  flags: readonly string[];
}

export function reviewableEscalation(input: ReviewInput): boolean {
  return (
    input.decision === 'escalate' &&
    input.lookup === 'found' &&
    input.order !== undefined &&
    !input.order.refunded &&
    input.classification?.intent === 'refund_request' &&
    !input.flags.some((flag) => BLOCKING_FLAGS.includes(flag))
  );
}

const reviewNote = (answer: ReviewAnswer) => `${answer.reviewer}${answer.note ? `: ${answer.note}` : ''}`;

export function reviewedOutcome(answer: ReviewAnswer, order: Order, citations: string[]): Outcome {
  if (answer.action === 'deny') {
    return buildOutcome(
      'deny',
      [`Declined after review by ${reviewNote(answer)}.`],
      [orderFact(order), 'After a review by our team, we are not able to refund this order.'],
      citations,
    );
  }
  return buildOutcome(
    'approve',
    [`Approved after review by ${reviewNote(answer)}.`],
    [orderFact(order), 'Our team reviewed your request before this was approved.'],
    citations,
    order.amount,
  );
}

export function orderChangedSince(before: Order, after: Order): string | undefined {
  if (roundMoney(before.amount) !== roundMoney(after.amount)) {
    return `the amount went from ${before.amount.toFixed(2)} to ${after.amount.toFixed(2)}`;
  }
  if (before.category !== after.category) return `the category went from ${before.category} to ${after.category}`;
  if (after.status !== 'delivered') return `the status is now ${after.status}`;
  return undefined;
}

export function orderChangedOutcome(what: string, order: Order, citations: string[]): Outcome {
  return buildOutcome(
    'escalate',
    [`The order changed after the review (${what}), so nothing was refunded. A person must look at it again.`],
    [
      orderFact(order),
      'Something about your order changed while we were reviewing it, so we need to take another look before any refund.',
      ...HUMAN_REVIEW_FACTS,
    ],
    citations,
  );
}

export interface ResumedReview {
  result: Result;
  consumed: boolean;
}

export interface NewReview {
  reviewId: string;
  ticketId: string;
  orderId: string;
  threadId: string;
  request: Result;
}

export interface ReviewRecord extends NewReview {
  status: 'pending' | 'deciding' | 'resolved';
  answer?: ReviewAnswer;
  finalResult?: Result;
}

export interface ReviewSummary {
  reviewId: string;
  ticketId: string;
  summary: string;
  createdAt: Date;
  priorDenials: number;
}

export interface PriorDenial {
  ticketId: string;
  reviewer: string;
  note?: string;
  decidedAt: Date;
}
