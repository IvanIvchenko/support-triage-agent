import { FLAG, ORDER_ID_PREFIX } from './constants.js';
import type { Eligibility } from './eligibility.js';
import { refundedBy, type Order } from './order.js';
import { buildOutcome, HUMAN_REVIEW_FACTS, orderFact, type Outcome } from './outcome.js';
import { RULE } from './policy.js';
import { refundQuoteIsInTicket } from './refund-request.js';
import type { Classification, Ticket } from './ticket.js';

export type OrderLookup = 'found' | 'not_found' | 'email_mismatch' | 'no_order_id' | 'skipped';

export interface DecisionInput {
  flags: readonly string[];
  ticket?: Pick<Ticket, 'ticketId' | 'subject' | 'body'>;
  classification?: Classification;
  lookup: OrderLookup;
  order?: Order;
  eligibility?: Eligibility;
}

export function decideOutcome(state: DecisionInput): Outcome {
  const { flags, classification, lookup, order, eligibility, ticket } = state;

  if (flags.includes(FLAG.CLASSIFIER_FAILED))
    return buildOutcome('escalate', ['Classifier unavailable; routed to a human.'], HUMAN_REVIEW_FACTS);
  if (flags.includes(FLAG.PROMPT_INJECTION_SUSPECTED))
    return buildOutcome(
      'escalate',
      ['Ticket contains instruction-like text aimed at the agent; routed to a human.'],
      HUMAN_REVIEW_FACTS,
    );
  if (flags.includes(FLAG.ORDER_ID_CONFLICT))
    return buildOutcome(
      'escalate',
      ['Order id in the form differs from the one in the message.'],
      ['We need a team member to confirm which order you mean.'],
    );
  if (!classification || classification.intent === 'other')
    return buildOutcome(
      'escalate',
      ['Out of scope for the agent (not a refund or order status request).'],
      ['Your request will be handled by a team member.'],
      [RULE.OUT_OF_SCOPE],
    );

  if (lookup === 'no_order_id')
    return buildOutcome(
      'info',
      ['No order id provided.'],
      [`Please reply with your order number (it starts with ${ORDER_ID_PREFIX}) so we can help.`],
    );
  if (lookup === 'not_found' || lookup === 'email_mismatch') {
    return buildOutcome(
      'refuse',
      [`Order could not be verified (${lookup}).`],
      ['We could not verify this request against the account on the order.'],
      [RULE.IDENTITY],
    );
  }
  if (!order) return buildOutcome('escalate', ['Order data missing.'], HUMAN_REVIEW_FACTS);

  if (classification.intent === 'order_status') {
    const note = order.trackingNote ? ` ${order.trackingNote}.` : '';
    return buildOutcome(
      'info',
      ['Order status provided.'],
      [`Order ${order.orderId} (${order.item}) is currently ${order.status}.${note}`],
      [RULE.ORDER_STATUS],
    );
  }

  if (refundedBy(order, ticket?.ticketId)) return refundAlreadyRecordedOutcome(order);

  if (!eligibility) return buildOutcome('escalate', ['Eligibility not evaluated.'], HUMAN_REVIEW_FACTS);
  const facts = [orderFact(order), ...eligibility.facts];
  if (
    eligibility.verdict === 'approve' &&
    !(ticket && refundQuoteIsInTicket(ticket, classification.refundRequestQuote))
  ) {
    return buildOutcome(
      'escalate',
      [
        'The message was read as a refund request, but the quoted request is not in the ticket, so a person must check.',
      ],
      [
        orderFact(order),
        'We could not confirm from your message that you are asking for a refund.',
        ...HUMAN_REVIEW_FACTS,
      ],
    );
  }
  if (eligibility.verdict === 'approve')
    return buildOutcome('approve', eligibility.reasons, facts, eligibility.citations, order.amount);
  if (eligibility.verdict === 'deny') return buildOutcome('deny', eligibility.reasons, facts, eligibility.citations);
  return buildOutcome('escalate', eligibility.reasons, [...facts, ...HUMAN_REVIEW_FACTS], eligibility.citations);
}

export function refundFailureOutcome(reason: 'not_found' | 'already_refunded', order: Order): Outcome {
  if (reason === 'already_refunded') {
    return buildOutcome(
      'deny',
      ['The order was already refunded.'],
      [orderFact(order), 'This order has already been refunded.'],
      [RULE.ALREADY_REFUNDED],
    );
  }
  return buildOutcome(
    'escalate',
    ['The refund could not be recorded (order not found).'],
    [orderFact(order), ...HUMAN_REVIEW_FACTS],
  );
}

export function refundAlreadyRecordedOutcome(order: Order): Outcome {
  return buildOutcome(
    'approve',
    ['The refund for this ticket was already recorded.'],
    [orderFact(order), 'This refund was already issued for your request.'],
    [],
    order.refundedAmount ?? order.amount,
  );
}
