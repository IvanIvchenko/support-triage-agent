import type { OrderRow } from './typedef.js';
import { TABLE } from '../db/constants.js';
import type { Database } from '../db/typedef.js';
import { roundMoney, type RefundResult } from '../domain/index.js';

export class OrdersRepository {
  public constructor(private readonly database: Database) {}

  public async findById(orderId: string): Promise<OrderRow | undefined> {
    return this.database<OrderRow>(TABLE.ORDERS)
      .leftJoin(TABLE.REFUNDS, 'refunds.order_id', 'orders.order_id')
      .where('orders.order_id', orderId)
      .first('orders.*', 'refunds.ticket_id as refunded_by_ticket', 'refunds.amount as refunded_amount');
  }

  public async markRefunded(orderId: string, ticketId: string, amount: number, now: Date): Promise<RefundResult> {
    return this.database.transaction(async (trx): Promise<RefundResult> => {
      const updated = await trx(TABLE.ORDERS).where({ order_id: orderId, refunded: false }).update({ refunded: true });
      if (updated === 0) {
        const exists = await trx(TABLE.ORDERS).where({ order_id: orderId }).first('order_id');
        if (!exists) return { ok: false, reason: 'not_found' };
        const own = await trx(TABLE.REFUNDS).where({ order_id: orderId, ticket_id: ticketId }).first('id');
        return own ? { ok: true } : { ok: false, reason: 'already_refunded' };
      }
      await trx(TABLE.REFUNDS).insert({
        order_id: orderId,
        ticket_id: ticketId,
        amount: roundMoney(amount),
        created_at: now.toISOString(),
      });
      return { ok: true };
    });
  }
}
