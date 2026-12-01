# 10. Model calls: bounded retries, accounted cost, an offline mock

Status: accepted

## Decision

- Classification is a forced tool call whose output is validated by Zod. Invalid output is retried.
- The SDK's own retries are off. Ours are bounded, use exponential backoff with "equal jitter" (half fixed, half random, so callers that failed together do not retry together), and appear in the logs and trace. Only errors that a retry can fix are retried: rate limits, timeouts, server errors, and anything without an HTTP status (a dropped connection, failed validation). A bad key or a bad request is not retried.
- Every attempt is timed out (`LLM_TIMEOUT_MS`), so a hung call cannot hang a request. Every attempt writes an `llm_call` log line, and the usage returned sums every attempt that reached the API, because a reply that failed validation was still billed.
- Reply drafting runs with thinking disabled. A short reply needs no reasoning, and with thinking on, Haiku 5.5 sometimes spent the whole token limit thinking and returned no text.
- Without an API key the agent runs on a deterministic keyword mock (offline, free, used in CI). `REQUIRE_LLM`, on by default in production, turns a missing key into a startup failure, so a live service never quietly downgrades to the mock.
