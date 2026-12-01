# Architecture decision records

Why the code is the way it is. The code itself has no comments (ADR 1). To change a decision, add a new record that supersedes the old one.

| #                                                                    | Decision                                                  |
| -------------------------------------------------------------------- | --------------------------------------------------------- |
| [1](0001-decisions-live-in-adrs-not-comments.md)                     | Decisions live in ADRs, not code comments                 |
| [2](0002-layers-ports-and-enforced-conventions.md)                   | Layers, ports and enforced conventions                    |
| [3](0003-code-decides-money-the-model-words-it.md)                   | Code decides money; the model classifies and words it     |
| [4](0004-untrusted-input-guarded-output-masked-logs.md)              | Untrusted input, guarded output, masked logs              |
| [5](0005-refunds-are-idempotent-and-guarded-in-the-database.md)      | Refunds are idempotent and guarded in the database        |
| [6](0006-human-review-with-interrupt-and-a-knex-checkpointer.md)     | Human review with `interrupt()` and a Knex checkpointer   |
| [7](0007-one-instance-one-sqlite-connection-dialect-neutral-knex.md) | One instance, one SQLite connection, dialect-neutral Knex |
| [8](0008-policy-lives-in-the-database-read-once-per-ticket.md)       | Policy lives in the database, read once per ticket        |
| [9](0009-hybrid-policy-search-on-sqlite-vec.md)                      | Hybrid policy search on sqlite-vec                        |
| [10](0010-model-calls-bounded-retries-and-an-offline-mock.md)        | Model calls: bounded retries and an offline mock          |
| [11](0011-no-process-exit-after-the-embedding-model-runs.md)         | No `process.exit()` after the embedding model has run     |
| [12](0012-configuration-safe-defaults-in-production.md)              | Configuration: safe defaults in production                |
| [13](0013-nestjs-on-fastify-for-the-http-edge-only.md)               | NestJS on Fastify for the HTTP edge only                  |
