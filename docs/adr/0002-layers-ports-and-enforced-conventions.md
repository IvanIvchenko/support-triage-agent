# 2. Layers, ports and enforced conventions

Status: accepted

## Context

The agent and the HTTP layer must run against plain fakes, and storage is treated as slow and remote.

## Decision

- Layers point inward: `domain` <- features <- `agent` <- entry points (`src/*.ts`, `cli/`). `test/architecture.spec.ts` holds the allowed layer and package lists and is the source of truth.
- The agent's tools are interfaces in `domain/ports.ts`, implemented by feature services. Every method returns a `Promise`, so nothing may assume a call is instant.
- `container.ts` is the only place that knows which concrete class implements a port. Tests may replace any port. `verify()` always checks the real database (`defaults`), even when a test has swapped a port for a fake.
- Graph nodes decide nothing about routing: the graph decides the order, and its routing functions (`agent.graph.ts`) are pure functions of state. A node declares its inputs with `needs(state, …)`, which throws `AGENT_STATE_INVARIANT` when the graph runs it out of order, instead of `state.x!` failing later and less clearly. Lint bans `!` in production code.
- Type-aware lint (`no-floating-promises`, `no-misused-promises`, `await-thenable`): the agent is async from end to end, so a forgotten `await` is the likeliest bug.
- Errors that can reach a caller are `BusinessLogicError` with an `ErrorCodes` entry. The one exception is `db/knex-checkpoint.saver.ts`. It cannot import `shared/`, and what it throws is the library caller's mistake (no `thread_id`), never a business outcome. Among `db/` files, only that saver may import LangGraph, because it implements the library's storage interface.
- Services read configuration through `ConfigService`, never `process.env`.
- The order id format is defined once, in `domain/constants.ts`. Validation, the classifier prompt, the mock model and the reply guard all use it. A second copy is how the guard could stop recognising ids that validation still accepts, and a spec bans one. Order-id regular expressions with the `g` flag are not exported, because `.test()`/`.exec()` on a shared one keeps state and gives wrong answers on every other call. Callers use `orderIdsIn`/`withoutOrderIds`.
