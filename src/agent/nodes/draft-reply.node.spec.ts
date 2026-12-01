import { describe, expect, it, vi } from 'vitest';

import { answered } from '../../../test/support/llm.js';
import { fakeLlm, snapshot, stateWith, ticket } from '../../../test/support/nodes.js';
import type { ReplyContext } from '../../domain/index.js';
import type { AgentState } from '../typedef.js';
import { DraftReplyNode } from './draft-reply.node.js';

describe('DraftReplyNode', () => {
  const replyState = (patch: Partial<AgentState> = {}) =>
    stateWith({
      ticket,
      orderId: 'ORD-1001',
      decision: 'deny',
      facts: ['Order ORD-1001 (Wireless Headphones).', 'Delivered 95 days ago; the return window is 30 days.'],
      reasons: ['Outside the window.'],
      ...patch,
    });

  it('uses the model draft when it passes the guard', async () => {
    const update = await new DraftReplyNode(fakeLlm()).execute(replyState());
    expect(update.reply).toBe('Hello, we cannot refund this order.');
    expect(update.replyFlags).toEqual([]); // a good draft clears what an earlier draft was flagged for
  });

  it('falls back to the template, and says so, when the guard rejects the draft', async () => {
    const promising = fakeLlm({ draftReply: async () => answered('Good news, we will refund you in full!') });
    const update = await new DraftReplyNode(promising).execute(replyState());
    expect(update.replyFlags).toEqual(['reply_rejected_by_guard']);
    expect(update.reply).toMatch(/unfortunately we cannot refund/i);
    expect(update.trace?.[0]).toMatchObject({ ok: false, detail: expect.stringContaining('promises money') });
  });

  it('lets the guard check numbers against the facts: an invented deadline is rejected, a real one is not', async () => {
    const invented = fakeLlm({
      draftReply: async () => answered('We cannot refund this, but a colleague will write within 2 days.'),
    });
    expect((await new DraftReplyNode(invented).execute(replyState())).replyFlags).toEqual(['reply_rejected_by_guard']);

    const real = fakeLlm({
      draftReply: async () =>
        answered('We cannot refund this: it was delivered 95 days ago and the window is 30 days.'),
    });
    expect((await new DraftReplyNode(real).execute(replyState())).replyFlags).toEqual([]);
  });

  it('falls back to the template, and says so, when the model fails', async () => {
    const down = fakeLlm({
      draftReply: async () => {
        throw new Error('boom anna@example.com');
      },
    });
    const update = await new DraftReplyNode(down).execute(replyState());
    expect(update.replyFlags).toEqual(['reply_llm_failed']);
    expect(update.reply).toBeTruthy();
    expect(JSON.stringify(update.trace)).not.toMatch(/boom|anna@/);
  });

  describe('retrieved rules (the RAG part)', () => {
    const [r1, r2, r3] = snapshot.rules;
    const withRetrieved = (patch: Partial<AgentState> = {}) =>
      replyState({ lookup: 'found', citations: ['R1'], groundingPolicies: [r1!, r2!, r3!], ...patch });
    const seenBy = async (
      state: AgentState,
      draftOver: (ctx: ReplyContext) => string = () => 'We cannot refund this.',
    ) => {
      const draftReply = vi.fn(async (ctx: ReplyContext) => answered(draftOver(ctx)));
      const update = await new DraftReplyNode(fakeLlm({ draftReply })).execute(state);
      return { context: draftReply.mock.calls[0]?.[0], update };
    };

    it('gives the model the rules the search found, except the ones the decision already cited', async () => {
      const { context } = await seenBy(withRetrieved());
      expect(context?.relatedPolicies.map((note) => note.slice(0, 2))).toEqual(['R2', 'R3']);
    });

    it('gives it nothing when no order was verified, or there is nothing to explain, or a person already answered', async () => {
      for (const patch of [
        { lookup: 'email_mismatch' as const },
        { decision: 'info' as const },
        { review: { status: 'denied' as const, reviewer: 'Maria' } },
      ]) {
        expect((await seenBy(withRetrieved(patch))).context?.relatedPolicies, JSON.stringify(patch)).toEqual([]);
      }
    });

    it('lets a reply use a number from a retrieved rule, and still rejects one from nowhere', async () => {
      const r2Number = /\d+/.exec(r2!.text)?.[0] ?? '';
      const quoted = await seenBy(withRetrieved(), () => `We cannot refund this. Our rule says ${r2Number} days.`);
      expect(r2Number).not.toBe('');
      expect(quoted.update.replyFlags).toEqual([]);
      const invented = await seenBy(withRetrieved(), () => 'We cannot refund this. Ask again in 17 days.');
      expect(invented.update.replyFlags).toEqual(['reply_rejected_by_guard']);
    });

    it('does not let a retrieved rule turn a denial into a promise', async () => {
      const { update } = await seenBy(withRetrieved(), () => 'Good news, we will refund you in full!');
      expect(update.replyFlags).toEqual(['reply_rejected_by_guard']);
    });
  });

  it('never calls the model for a refusal: it is fixed text', async () => {
    const draftReply = vi.fn(async () => answered('Something creative.'));
    const update = await new DraftReplyNode(fakeLlm({ draftReply })).execute(replyState({ decision: 'refuse' }));
    expect(draftReply).not.toHaveBeenCalled();
    expect(update.reply).toMatch(/could not verify/i);
    expect(update.trace?.[0]).toMatchObject({ ok: true, detail: expect.stringContaining('fixed text') });
  });

  it('never calls the model for a request that did not validate', async () => {
    const draftReply = vi.fn(async () => answered('never used'));
    const update = await new DraftReplyNode(fakeLlm({ draftReply })).execute(
      stateWith({ decision: 'refuse', reasons: ['Invalid ticket input.'] }),
    );
    expect(draftReply).not.toHaveBeenCalled();
    expect(update.reply).toMatch(/could not verify/i);
  });

  it('never shows the model the internal reasons, even when there are no facts', async () => {
    const draftReply = vi.fn(async () => answered('Hello.'));
    await new DraftReplyNode(fakeLlm({ draftReply })).execute(replyState({ facts: [] }));
    expect(draftReply).toHaveBeenCalledWith(expect.objectContaining({ facts: [] }));
  });
});
