import type { Order } from './order.js';
import { RULE, type PolicyConfig } from './policy.js';
import type { Classification } from './ticket.js';

export interface Eligibility {
  verdict: 'approve' | 'deny' | 'escalate';
  reasons: string[];
  facts: string[];
  citations: string[];
}

const DAY = 86_400_000;

function daysSince(dateIso: string, now: Date): number {
  return Math.floor((now.getTime() - new Date(dateIso).getTime()) / DAY);
}

export function checkRefundEligibility(
  order: Order,
  reason: Classification['refundReason'],
  now: Date,
  policy: PolicyConfig,
): Eligibility {
  if (order.refunded) {
    return {
      verdict: 'deny',
      reasons: ['Order was already refunded.'],
      facts: ['This order has already been refunded.'],
      citations: [RULE.ALREADY_REFUNDED],
    };
  }
  const categoryRule = policy.categoryRules[order.category];
  if (categoryRule) {
    return {
      verdict: categoryRule.verdict,
      reasons: [categoryRule.reason],
      facts: [
        categoryRule.verdict === 'deny'
          ? categoryRule.reason
          : 'This type of item needs a manual review before any refund.',
      ],
      citations: [categoryRule.ruleId],
    };
  }
  if (order.status !== 'delivered' || !order.deliveredAt) {
    return {
      verdict: 'deny',
      reasons: [`Order is not delivered yet (status: ${order.status}).`],
      facts: [`The order has not been delivered yet (status: ${order.status}).`],
      citations: [policy.returnWindow.ruleId],
    };
  }

  const age = daysSince(order.deliveredAt, now);
  if (age < 0) {
    return {
      verdict: 'escalate',
      reasons: ['The recorded delivery date is in the future, so the order data needs a human check.'],
      facts: ['We need to check the delivery record for this order.'],
      citations: [],
    };
  }
  const claimsDefect = reason === 'defective' || reason === 'not_as_described';
  if (age > policy.returnWindow.days) {
    if (!claimsDefect || age > policy.defectWindow.days) {
      const window = claimsDefect ? policy.defectWindow : policy.returnWindow;
      return {
        verdict: 'deny',
        reasons: [
          `Delivered ${age} days ago; the ${claimsDefect ? 'defect' : 'return'} window is ${window.days} days.`,
        ],
        facts: [
          `The order was delivered ${age} days ago and the ${claimsDefect ? 'defect' : 'return'} window is ${window.days} days.`,
        ],
        citations: [window.ruleId],
      };
    }
    return {
      verdict: 'escalate',
      reasons: [
        `Delivered ${age} days ago, past the ${policy.returnWindow.days}-day return window. The customer reports a defect ` +
          `(window ${policy.defectWindow.days} days), which a team member must verify.`,
      ],
      facts: [
        `The order was delivered ${age} days ago, past the ${policy.returnWindow.days}-day return window. ` +
          'Because you report a fault, we will check that before deciding.',
      ],
      citations: [policy.defectWindow.ruleId, policy.returnWindow.ruleId],
    };
  }
  if (order.amount > policy.autoApproveLimit.amount) {
    return {
      verdict: 'escalate',
      reasons: [
        `Amount ${order.amount.toFixed(2)} exceeds auto-approval limit ${policy.autoApproveLimit.amount.toFixed(2)}.`,
      ],
      facts: ['Refunds of this size need a manual review first.'],
      citations: [policy.autoApproveLimit.ruleId],
    };
  }
  return {
    verdict: 'approve',
    reasons: [
      `Within ${policy.returnWindow.days}-day window (delivered ${age} days ago) and under auto-approval limit.`,
    ],
    facts: [`The order was delivered ${age} days ago, within our ${policy.returnWindow.days}-day return window.`],
    citations: [policy.returnWindow.ruleId, policy.autoApproveLimit.ruleId],
  };
}
