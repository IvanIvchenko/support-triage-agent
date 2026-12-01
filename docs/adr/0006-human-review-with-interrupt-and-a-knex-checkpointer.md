# 6. Human review with `interrupt()` and a Knex checkpointer

Status: accepted

## Context

Some escalations can be settled by a person in the app: a refund request on a verified order, with nothing hostile or ambiguous (`reviewableEscalation`). Flags that leave no trustworthy order, or that mark a hostile ticket, make a ticket unreviewable. Anything else is handed to a human outside the agent.

## Decision

**Two graphs.** The workflow graph never pauses and has no checkpointer. A reviewable escalation continues in a small review graph (`human_review` -> `apply_review` -> `draft_reply` -> `finalize`), the only graph with a checkpointer. Only paused runs are saved, so a ticket that never needs a reviewer writes nothing extra. A run pauses only when `run` is given a `reviewId`, which is the HTTP service with `REVIEW_TOKEN`. The CLI and tests never pause.

**Nothing before `interrupt()`.** On resume, `human_review` runs again from its first line, and `interrupt()` then returns the answer.

**`KnexCheckpointSaver`.** It stores LangGraph checkpoints on the app's own Knex handle, so a paused run lives in the same database as everything else that decides correctness and survives a restart. The ready-made SQLite and Postgres savers open their own driver connection. That would break the one-connection-per-process rule (a second connection can deadlock the synchronous driver) and the no-driver-types-outside-`db/` rule. The saver follows the `BaseCheckpointSaver` contract, with the in-memory saver as the reference, and nothing more:

- `put` ignores `newVersions`, because the versions are inside the checkpoint.
- An ordinary pending write is kept once, so a retried task does not overwrite it. Special channels (errors, interrupts, resume values) use fixed negative positions and do replace.
- Writes are read back in the order execution applied them: task path, task id, position.

**Reviews.** `pending_reviews` has one row per paused run, filed under `reviewKeyOf`: the ticket id plus a digest of the sender's e-mail. Ids like "T-1042" are guessable and get reused, so one customer's review can never replace another's. A malformed id or e-mail gives no key, and such a ticket is refused anyway.

- Every state change is one conditional statement, so the database decides who wins a race. Only the caller whose update changed the row gets it back. A second reviewer (or a double click) gets a conflict, and the refund guard (ADR 5) holds anyway.
- The same ticket sent again while waiting replaces its waiting row, and the old saved run is deleted. Sent again after an answer, it starts a new review. A row someone is deciding is never replaced: the insert fails loudly on the key.
- A denial sticks. The same ticket sent again gets the stored denial with no model call, no new reviewer and no new audit row. An approval is not replayed because the paid refund already covers it. A new case is a new ticket.
- The reviewer is shown up to a few earlier denials of the same order on other tickets, so they decide knowing. The customer is not blocked by them.
- Startup puts reviews left "deciding" back to waiting (`recover`). With one instance, such a review belongs to a process that died. It is never taken over while the service runs.

**Resume.** A resume can be called again safely after a failure, and the saved run stays until the answer is recorded. If an earlier attempt already applied an answer (money may have moved on it), that answer stands and is the one recorded. The caller is told their answer was not used (`consumed: false`), even when it agrees, unless it was their own answer being retried.

**Replies after review.** `replyFlags` replace instead of appending, so a problem with the first draft does not stay on a final reply that was fine. Quoted rules (`policyNotes`) are cleared because they explained the escalation, not the outcome. Retrieved rules are not offered again: the second reply restates the outcome, not the customer's question.

**HTTP.** Reviewer routes need the shared review token, compared in constant time. `POST /tickets` answers 400 for invalid input, 202 for a decision still waiting on a person, and 200 for every other decision, including a refusal.
