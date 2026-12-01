# 3. Code decides money; the model classifies and words it

Status: accepted

## Context

A model can be talked into anything by the ticket text. Refunds must not depend on it.

## Decision

- `domain/decision.ts` is a pure function of state: no I/O, no LLM. The checks run in order: safety flags, then scope, then order verification, then the eligibility verdict.
- `domain/eligibility.ts` (`checkRefundEligibility`) is pure and deterministic. Windows, the approval limit and category rules come from the policy in the database, and cited rule ids come from the same rows. The model only supplies `refundReason`, which can at most select the defect window, and then only to send the ticket to a human. The model's reading can make an outcome stricter, never more lenient. It never overrides category, already-refunded or amount-limit rules.
- A defect claim is only words in a message, and one word would otherwise buy the longer window, so a person checks it. Order data that cannot be judged on (not the customer's doing) also goes to a human.
- Before a refund is paid, the model must quote the customer's request, and code checks that the quote is a substring of the ticket (`refund-request.ts`). The check works in any language and the ticket text cannot argue past it. It proves the model cited real text, not that the text means what the model says, so the quote is kept in the trace for a reviewer. Without a verifiable quote, nothing is paid.
- `execute_refund` is the only side-effecting node and is reached only on `approve`.
- Every outcome carries two lists. `reasons` are for the reviewer, the summary and the audit trail (third person, internal limits allowed). `facts` are written to the customer and never contain internal limits or reviewer instructions. They are never the same list, and only `facts` reach the reply model or the template.
- Refusals are fixed template text, byte for byte. A wrong sender and an unknown order must look the same so nobody can tell whether an order exists, and a model would word them differently. Invalid input never reaches the model either.
- Policy text is quoted only for decisions that explain themselves (`approve`, `deny`, `escalate`) and only on a verified order. Nothing is quoted to an unverified requester.
- The reply prompt includes an amount only on approval. Otherwise "0.00" invites "your refund amount is 0.00".
- `templateReply` is the mock model's reply and the production fallback when the model fails or the guard rejects its draft. It must always pass the guard.
- A failed classification escalates rather than guesses.
- A reviewer answers yes or no. The amount is the order's, never anything the reviewer typed, and the reviewer's name and note stay in the audit trail, out of the customer's facts.
