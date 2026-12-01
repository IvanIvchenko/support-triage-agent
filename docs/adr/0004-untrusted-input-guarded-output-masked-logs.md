# 4. Untrusted input, guarded output, masked logs

Status: accepted

## Decision

**Input.** A raw ticket is untrusted. Control characters other than tab, newline and carriage return are rejected. Ticket text reaches a prompt only through `fence`, which escapes every `<` and `>` so the text cannot contain a tag at all. Stripping `<untrusted>` tags instead is unsafe, because removing one can splice its neighbours into a new one (`<untrus<untrusted>ted>`). The system prompts say the fenced text is data. All prompts live in `llm/llm.prompts.ts`.

**Injection scan.** This is defence in depth only, since the real protection is that the model cannot decide money. A ticket is flagged when any strong signal matches, or when two or more weak ones do. One weak phrase alone ("I got a system message that my payment failed") is common in honest tickets. The scan only flags. `decide` turns the flag into an escalation.

**Output guard** (`guardrails/output.util.ts`). It returns problems, and an empty list means the reply is safe to send. A draft is rejected for:

- links, e-mail or web addresses;
- an order id other than the customer's own;
- any number not found in the facts or policy excerpts (or the refund amount), which stops invented amounts, deadlines and phone numbers;
- a money promise when the decision is not an approval.

The promise check is a heuristic that errs towards rejecting, since a rejected draft only costs a template. A paraphrase can slip past it, which is why the number rule also applies. It must not trip on a condition ("before any refund is approved"), on the noun "payment method", or on a reply made only of the facts it was given. The real model once tripped it with "before any money is returned".

**Logs.** E-mails and phone/card-like numbers are masked in every log line and trace entry, whatever the caller logs. A rejected draft (model output about a customer) is logged at debug level only and never traced. Responses carry `Cache-Control: no-store`, because they can contain customer data.

**Errors.** `ErrorFilter` is the only place errors become HTTP responses. It always returns `{ code, message }` and never a stack trace. Client mistakes (malformed JSON, too large, wrong content type) are described. For anything else, a response carries only `summarizeError` (a code or type, never the message, which can carry ids, internal URLs or the text that was sent), and the full error is logged.

**Request ids.** A caller's request id is accepted only if it is short and plain, so it cannot forge or flood the logs. Every log line of a request carries the id, and the caller gets it back.
