import { z } from 'zod';

import { ORDER_ID_PATTERN, TICKET_ID_PATTERN } from './constants.js';

// eslint-disable-next-line no-control-regex -- matching control characters is the whole point of this pattern
const CONTROL_CHARACTERS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;
const withoutControlCharacters = (value: string) => !CONTROL_CHARACTERS.test(value);
const NO_CONTROL_CHARACTERS = 'must not contain control characters';

export const MAX_QUESTIONS = 3;
export const MAX_QUESTION_LENGTH = 200;
const MAX_QUOTE_LENGTH = 500;

export const ticketSchema = z.object({
  ticketId: z.string().regex(TICKET_ID_PATTERN, 'invalid ticketId'),
  customerEmail: z.string().email().max(200),
  orderId: z.string().regex(ORDER_ID_PATTERN).optional(),
  subject: z.string().trim().min(1).max(200).refine(withoutControlCharacters, NO_CONTROL_CHARACTERS),
  body: z.string().trim().min(1).max(4000).refine(withoutControlCharacters, NO_CONTROL_CHARACTERS),
});
export type Ticket = z.infer<typeof ticketSchema>;

export const classificationSchema = z.object({
  intent: z.enum(['refund_request', 'order_status', 'other']),
  refundReason: z.enum(['defective', 'not_as_described', 'changed_mind', 'late_delivery', 'other']).nullable(),
  urgency: z.enum(['low', 'normal', 'high']),
  orderIdMentioned: z.string().regex(ORDER_ID_PATTERN).nullable(),
  refundRequestQuote: z
    .string()
    .nullable()
    .transform((quote) => quote?.slice(0, MAX_QUOTE_LENGTH) ?? null),
  questions: z
    .array(z.unknown())
    .catch([])
    .transform((questions) =>
      questions
        .filter((question): question is string => typeof question === 'string')
        .map((question) => question.trim().slice(0, MAX_QUESTION_LENGTH))
        .filter(Boolean)
        .slice(0, MAX_QUESTIONS),
    ),
});
export type Classification = z.infer<typeof classificationSchema>;
