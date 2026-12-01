import { describe, expect, it, vi } from 'vitest';

import { classification, fakeOrders, order, snapshot, stateWith, ticket } from '../../../test/support/nodes.js';
import type { PolicySearch, RuleHit } from '../../domain/index.js';
import type { AgentState } from '../typedef.js';
import { GatherNode } from './gather.node.js';

describe('GatherNode', () => {
  const search = (hits: RuleHit[] = []): PolicySearch => ({ search: vi.fn(async () => hits) });
  const gatherState = (patch: Partial<AgentState> = {}) =>
    stateWith({ ticket, classification, policies: snapshot, ...patch });
  const asking = (questions: string[]) => gatherState({ classification: { ...classification, questions } });

  it('looks the order up for the sender and stores it', async () => {
    const { orders, lookupOrder } = fakeOrders({ found: true, order });
    const update = await new GatherNode(orders, search()).execute(gatherState());
    expect(lookupOrder).toHaveBeenCalledWith('ORD-1001', 'anna@example.com');
    expect(update).toMatchObject({ lookup: 'found', orderId: 'ORD-1001', order });
  });

  it('hands on an order this ticket already refunded as it is found, so the decision can recognise its own refund', async () => {
    const refunded = { ...order, refunded: true, refundedByTicket: 'T-1', refundedAmount: 59.9 };
    const update = await new GatherNode(fakeOrders({ found: true, order: refunded }).orders, search()).execute(
      gatherState(),
    );
    expect(update.order).toEqual(refunded);
  });

  it('records why an order could not be shown, without storing anything of it', async () => {
    for (const reason of ['not_found', 'email_mismatch'] as const) {
      const { orders } = fakeOrders({ found: false, reason });
      const update = await new GatherNode(orders, search()).execute(gatherState());
      expect(update.lookup).toBe(reason);
      expect(update.order).toBeUndefined();
    }
  });

  it('does not look anything up when there is no order id anywhere', async () => {
    const { orders, lookupOrder } = fakeOrders({ found: true, order });
    const update = await new GatherNode(orders, search()).execute(
      gatherState({ ticket: { ...ticket, orderId: undefined } }),
    );
    expect(update.lookup).toBe('no_order_id');
    expect(lookupOrder).not.toHaveBeenCalled();
  });

  it('takes the order id from the message when the form has none', async () => {
    const { orders, lookupOrder } = fakeOrders({ found: true, order });
    await new GatherNode(orders, search()).execute(
      gatherState({
        ticket: { ...ticket, orderId: undefined },
        classification: { ...classification, orderIdMentioned: 'ORD-1002' },
      }),
    );
    expect(lookupOrder).toHaveBeenCalledWith('ORD-1002', 'anna@example.com');
  });

  it('flags a form and a message that name different orders, and trusts the form', async () => {
    const { orders, lookupOrder } = fakeOrders({ found: true, order });
    const update = await new GatherNode(orders, search()).execute(
      gatherState({ classification: { ...classification, orderIdMentioned: 'ORD-1002' } }),
    );
    expect(update.flags).toEqual(['order_id_conflict']);
    expect(lookupOrder).toHaveBeenCalledWith('ORD-1001', 'anna@example.com');
  });

  it('suggests the rules the search found, best first, and keeps for the reply only those both signals found', async () => {
    const { orders } = fakeOrders({ found: true, order });
    const hits: RuleHit[] = [
      { ruleId: 'R3', score: 0.033, via: ['meaning', 'words'] },
      { ruleId: 'R1', score: 0.016, via: ['meaning'] },
    ];
    const update = await new GatherNode(orders, search(hits)).execute(asking(['Does this apply to software?']));
    expect(update.relatedPolicies?.map((rule) => rule.id)).toEqual(['R3', 'R1']);
    expect(update.groundingPolicies?.map((rule) => rule.id)).toEqual(['R3']);
    expect(update.trace?.at(0)).toMatchObject({
      step: 'search_policies',
      ok: true,
      detail: 'top: R3 (meaning+words), R1 (meaning)',
    });
  });

  it('searches the loaded rules once for each question the customer asked, and not at all for a bare refund', async () => {
    const { orders } = fakeOrders({ found: true, order });
    const policySearch = search();
    await new GatherNode(orders, policySearch).execute(asking(['Do licenses count?', 'What if it is late?']));
    expect(policySearch.search).toHaveBeenCalledTimes(2);
    expect(policySearch.search).toHaveBeenCalledWith('Do licenses count?', snapshot.rules);

    const none = search();
    const update = await new GatherNode(orders, none).execute(asking([]));
    expect(none.search).not.toHaveBeenCalled();
    expect(update.trace?.at(0)).toMatchObject({ step: 'search_policies', ok: true, detail: 'top: none' });
  });

  it('carries on without suggestions when the search fails: no decision reads them', async () => {
    const { orders } = fakeOrders({ found: true, order });
    const failing: PolicySearch = {
      search: async () => {
        throw new Error('model unavailable');
      },
    };
    const update = await new GatherNode(orders, failing).execute(asking(['Does this apply?']));
    expect(update.relatedPolicies).toEqual([]);
    expect(update.groundingPolicies).toEqual([]);
    expect(update.lookup).toBe('found');
    expect(update.trace?.at(0)).toMatchObject({ step: 'search_policies', ok: false });
  });
});
