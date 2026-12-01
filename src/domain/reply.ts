import type { Result } from './result.js';
import type { Ticket } from './ticket.js';

export interface ReplyContext {
  ticket: Ticket;
  decision: Result['decision'];
  facts: string[];
  policyNotes: string[];
  relatedPolicies: string[];
  refundAmount: number;
}

export type TemplateContext = Omit<ReplyContext, 'ticket' | 'relatedPolicies'>;

export function templateReply(ctx: TemplateContext): string {
  const hi = 'Hello,';
  const facts = ctx.facts.join(' ');
  const policy = ctx.policyNotes.length ? ` Relevant policy: ${ctx.policyNotes.join(' ')}` : '';
  switch (ctx.decision) {
    case 'approve':
      return `${hi} your refund of ${ctx.refundAmount.toFixed(2)} has been approved. ${facts} Thank you for your patience.`;
    case 'deny':
      return `${hi} unfortunately we cannot refund this order. ${facts}${policy} If you believe this is a mistake, reply and a team member will take another look.`;
    case 'escalate':
      return `${hi} thank you for contacting us. ${facts}`;
    case 'refuse':
      return `${hi} we could not verify this request against your account, so we are unable to help with it here. Please contact support from the email used for the order.`;
    case 'info':
      return `${hi} thank you for getting in touch. ${facts}`;
  }
}
