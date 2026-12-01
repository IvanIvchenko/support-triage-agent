import { Annotation } from '@langchain/langgraph';

import type {
  Classification,
  Eligibility,
  Order,
  OrderLookup,
  PolicyRule,
  PolicySnapshot,
  Result,
  ReviewStatus,
  Ticket,
  TraceEntry,
  Verdict,
} from '../domain/index.js';

const appended = <T>() => ({
  reducer: (existing: T[], incoming: T[]) => existing.concat(incoming),
  default: () => [] as T[],
});

const replaced = <T>() => ({
  reducer: (_existing: T[], incoming: T[]) => incoming,
  default: () => [] as T[],
});

export const State = Annotation.Root({
  raw: Annotation<unknown>,
  ticket: Annotation<Ticket | undefined>,
  policies: Annotation<PolicySnapshot | undefined>,

  classification: Annotation<Classification | undefined>,
  orderId: Annotation<string | undefined>,
  order: Annotation<Order | undefined>,
  lookup: Annotation<OrderLookup>,
  relatedPolicies: Annotation<PolicyRule[]>,
  groundingPolicies: Annotation<PolicyRule[]>,

  eligibility: Annotation<Eligibility | undefined>,

  decision: Annotation<Verdict | undefined>,
  refundAmount: Annotation<number>,
  reasons: Annotation<string[]>(replaced<string>()),
  citations: Annotation<string[]>(replaced<string>()),
  facts: Annotation<string[]>(replaced<string>()),
  policyNotes: Annotation<string[]>(replaced<string>()),

  review: Annotation<ReviewStatus | undefined>,

  reply: Annotation<string>,
  flags: Annotation<string[]>(appended<string>()),
  replyFlags: Annotation<string[]>(replaced<string>()),
  trace: Annotation<TraceEntry[]>(appended<TraceEntry>()),
  result: Annotation<Result | undefined>,
});
