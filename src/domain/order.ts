import { z } from 'zod';

import { ORDER_ID_IN_TEXT_SOURCE } from './constants.js';

export const orderSchema = z.object({
  orderId: z.string(),
  customerEmail: z.string(),
  item: z.string(),
  category: z.enum(['physical', 'digital', 'final_sale']),
  amount: z.number().nonnegative(),
  status: z.enum(['processing', 'shipped', 'delivered', 'cancelled']),
  deliveredAt: z.string().nullable(),
  refunded: z.boolean(),
  trackingNote: z.string().optional(),
  refundedByTicket: z.string().optional(),
  refundedAmount: z.number().optional(),
});
export type Order = z.infer<typeof orderSchema>;

const ORDER_ID_IN_TEXT = new RegExp(ORDER_ID_IN_TEXT_SOURCE, 'gi');

export const orderIdsIn = (text: string): string[] =>
  (text.match(ORDER_ID_IN_TEXT) ?? []).map((id) => id.toUpperCase());

export const withoutOrderIds = (text: string): string => text.replace(ORDER_ID_IN_TEXT, ' ');

export const refundedBy = (order: Order | undefined, ticketId: string | undefined): boolean =>
  order !== undefined && order.refunded && ticketId !== undefined && order.refundedByTicket === ticketId;
