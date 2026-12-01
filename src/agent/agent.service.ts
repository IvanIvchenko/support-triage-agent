import { randomUUID } from 'node:crypto';

import { Command } from '@langchain/langgraph';

import { buildGraph, buildReviewGraph } from './agent.graph.js';
import { STEP } from './constants.js';
import { ApplyReviewNode } from './nodes/apply-review.node.js';
import { CheckEligibilityNode } from './nodes/check-eligibility.node.js';
import { CitePoliciesNode } from './nodes/cite-policies.node.js';
import { ClassifyNode } from './nodes/classify.node.js';
import { DecideNode } from './nodes/decide.node.js';
import { DraftReplyNode } from './nodes/draft-reply.node.js';
import { ExecuteRefundNode } from './nodes/execute-refund.node.js';
import { FinalizeNode } from './nodes/finalize.node.js';
import { GatherNode } from './nodes/gather.node.js';
import { HumanReviewNode } from './nodes/human-review.node.js';
import { LoadPoliciesNode } from './nodes/load-policies.node.js';
import { ScanInjectionNode } from './nodes/scan-injection.node.js';
import { ValidateNode } from './nodes/validate.node.js';
import type { AgentState, AgentDeps, RunOptions } from './typedef.js';
import {
  reviewableEscalation,
  type Result,
  type ResumedReview,
  type ReviewAnswer,
  type ReviewRecord,
} from '../domain/index.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';

type ThreadConfig = { configurable: { thread_id: string } };

export class AgentService {
  private readonly graph: ReturnType<typeof buildGraph>;
  private readonly reviewGraph: ReturnType<typeof buildReviewGraph>;

  public constructor(private readonly deps: AgentDeps) {
    const nodes = {
      validate: new ValidateNode(),
      load_policies: new LoadPoliciesNode(deps.policies),
      scan_injection: new ScanInjectionNode(),
      classify: new ClassifyNode(deps.llm),
      gather: new GatherNode(deps.orders, deps.policySearch),
      check_eligibility: new CheckEligibilityNode(deps.now),
      decide: new DecideNode(),
      execute_refund: new ExecuteRefundNode(deps.orders, deps.now),
      cite_policies: new CitePoliciesNode(),
      draft_reply: new DraftReplyNode(deps.llm),
      finalize: new FinalizeNode(deps.audit, deps.now),
      human_review: new HumanReviewNode(),
      apply_review: new ApplyReviewNode(deps.orders, deps.now),
    };
    this.graph = buildGraph(nodes);
    this.reviewGraph = buildReviewGraph(nodes, deps.checkpointer);
  }

  public async run(raw: unknown, options: RunOptions = {}): Promise<Result> {
    const denied = options.reviewId ? await this.deniedAfterReview(options.reviewId) : undefined;
    if (denied) return denied;

    const finalState = await this.graph.invoke({
      raw,
      lookup: 'skipped',
      relatedPolicies: [],
      groundingPolicies: [],
      refundAmount: 0,
      reply: '',
    });
    if (!finalState.result) throw this.invariant('The agent finished without producing a result.');

    if (options.reviewId && reviewableEscalation(finalState)) {
      return this.pauseForReview(finalState, finalState.result, options.reviewId);
    }
    return finalState.result;
  }

  public async resume(review: Pick<ReviewRecord, 'threadId'>, answer: ReviewAnswer): Promise<ResumedReview> {
    const config = this.configFor(review.threadId);
    const saved = await this.reviewGraph.getState(config);

    let state: AgentState;
    let consumed: boolean;
    if (saved.next.includes(STEP.HUMAN_REVIEW)) {
      state = await this.reviewGraph.invoke(new Command({ resume: answer }), config);
      consumed = true;
    } else {
      state = saved.next.length === 0 ? saved.values : await this.reviewGraph.invoke(null, config);
      consumed = this.isSame(saved.values.review, answer);
    }
    if (!state.result) throw this.invariant('The run did not finish after the review.');
    return { result: state.result, consumed };
  }

  public async discard(review: Pick<ReviewRecord, 'threadId'>): Promise<void> {
    await this.deps.checkpointer.deleteThread(review.threadId);
  }

  private async deniedAfterReview(reviewId: string): Promise<Result | undefined> {
    const earlier = await this.deps.reviews.find(reviewId);
    return earlier?.status === 'resolved' && earlier.answer?.action === 'deny' ? earlier.finalResult : undefined;
  }

  private async pauseForReview(state: AgentState, result: Result, reviewId: string): Promise<Result> {
    const threadId = randomUUID();
    const config = this.configFor(threadId);
    try {
      await this.reviewGraph.invoke(state, config);
      if (!(await this.isWaiting(config))) throw this.invariant('The review run did not wait for a reviewer.');

      const pending = await this.pendingResult(result, state, reviewId);
      const replaced = await this.deps.reviews.open({
        reviewId,
        ticketId: pending.ticketId,
        orderId: state.order?.orderId ?? '',
        threadId,
        request: pending,
      });
      if (replaced) await this.deps.checkpointer.deleteThread(replaced);
      return pending;
    } catch (error) {
      await this.deps.checkpointer.deleteThread(threadId);
      throw error;
    }
  }

  private async pendingResult(result: Result, state: AgentState, reviewId: string): Promise<Result> {
    const pending: Result = { ...result, review: { status: 'pending' } };
    const denials = state.order ? await this.deps.reviews.deniedFor(state.order.orderId, reviewId) : [];
    if (denials.length === 0 || !pending.handoff) return pending;
    return {
      ...pending,
      handoff: {
        ...pending.handoff,
        priorDenials: denials.map(({ ticketId, reviewer, note, decidedAt }) => ({
          ticketId,
          reviewer,
          note,
          decidedAt: decidedAt.toISOString(),
        })),
      },
    };
  }

  private isSame(earlier: AgentState['review'], answer: ReviewAnswer): boolean {
    const status = answer.action === 'approve' ? 'approved' : 'denied';
    return earlier !== undefined && earlier.reviewer === answer.reviewer && earlier.status === status;
  }

  private async isWaiting(config: ThreadConfig): Promise<boolean> {
    return (await this.reviewGraph.getState(config)).next.includes(STEP.HUMAN_REVIEW);
  }

  private configFor(threadId: string): ThreadConfig {
    return { configurable: { thread_id: threadId } };
  }

  private invariant(message: string): BusinessLogicError {
    return new BusinessLogicError(message, ErrorCodes.AGENT_STATE_INVARIANT);
  }
}
