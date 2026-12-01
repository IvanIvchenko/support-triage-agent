# 5. Refunds are idempotent and guarded in the database

Status: accepted

## Context

The service runs as one instance, with no locks or claims. A ticket sent twice is run twice, and a run can crash between paying and saving its decision.

## Decision

- `recordRefund` marks the order refunded and writes the refund row in one transaction. A second refund is blocked twice: by the `refunded = false` guard on the `UPDATE`, and by `UNIQUE (order_id)` on `refunds`. The `UPDATE` comes first, so the transaction takes its write lock at once instead of upgrading a read lock.
- Asking again with the same ticket id succeeds without paying twice, so a retry after a crash gets the answer the first run would have given. `refundedBy(order, ticketId)` detects this early: the ticket is answered with the refund it already got, the amount that was actually paid, without asking a model or a reviewer again.
- If an approved refund cannot be recorded, the outcome replaces the approval's whole explanation, so the `reasons`/`facts`/`citations` reducers replace instead of appending. An order refunded in the meantime (another ticket got there first) is a denial under "already refunded". Anything else needs a human.
- After a human approval, the order is read again before paying, because the saved copy can be days old. If the amount, category or delivery status changed, or another ticket refunded it, or the order is gone, nothing is paid and the ticket goes back to a person. The reviewer approved the order they were shown. An order refunded by this same ticket is fine, because an earlier attempt already paid.
- A failed audit write does not fail the run. The decision is returned with `AUDIT_FAILED` in its flags and the error in the logs. The money's own record is the `refunds` row.
