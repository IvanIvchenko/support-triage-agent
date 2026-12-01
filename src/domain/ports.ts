import type { Order } from './order.js';
import type { RuleHit } from './policy-search.js';
import type { PolicyConfig, PolicyRule } from './policy.js';
import type { Result } from './result.js';
import type { NewReview, PriorDenial, ReviewAnswer, ReviewRecord, ReviewSummary } from './review.js';

export type LookupResult = { found: true; order: Order } | { found: false; reason: 'not_found' | 'email_mismatch' };
export type RefundResult = { ok: true } | { ok: false; reason: 'not_found' | 'already_refunded' };

export interface OrderTools {
  lookupOrder(orderId: string, customerEmail: string): Promise<LookupResult>;
  recordRefund(orderId: string, ticketId: string, amount: number, now: Date): Promise<RefundResult>;
}

export interface PolicySnapshot {
  config: PolicyConfig;
  rules: PolicyRule[];
}

export interface PolicyTools {
  loadSnapshot(): Promise<PolicySnapshot>;
}

export interface Embedder {
  readonly name: string;
  embed(texts: readonly string[]): Promise<number[][]>;
}

export interface PolicySearch {
  search(query: string, rules: readonly PolicyRule[]): Promise<RuleHit[]>;
}

export interface AuditTrail {
  record(result: Result, now: Date): Promise<void>;
}

export interface ReviewStore {
  open(review: NewReview): Promise<string | undefined>;
  list(): Promise<ReviewSummary[]>;
  find(reviewId: string): Promise<ReviewRecord | undefined>;
  deniedFor(orderId: string, exceptReviewId: string): Promise<PriorDenial[]>;
  begin(reviewId: string): Promise<ReviewRecord | undefined>;
  release(reviewId: string): Promise<void>;
  resolve(reviewId: string, answer: ReviewAnswer, result: Result): Promise<void>;
  recover(): Promise<number>;
}
