# 13. NestJS on Fastify for the HTTP edge only

Status: accepted, 2026-12-01

## Context

The HTTP service was plain Fastify with hand-written `register(app)` controllers. It is the only part of the system that is a web framework's job: routing, guards, an exception filter. The rest (agent, domain, storage) is shared with the CLI and is wired by `container.ts` through ports.

## Decision

- NestJS 12 runs on its Fastify adapter, so the request id, body limit, timeout, content-type and header hooks stay Fastify's. Controllers are `@Controller` classes. The review token check is `ReviewTokenGuard`. `ErrorFilter` is a `@Catch()` filter registered as `APP_FILTER` and still the only place errors become HTTP responses (ADR 4). Unknown routes answer `NOT_FOUND`, as before.
- Nest stops at the edge. Services, repositories and the agent are plain classes without Nest decorators, so the CLI and the tests build them without it, and `container.ts` still wires them (ADR 2). There is one module per feature (`TicketsModule`, `HealthModule`, `ApprovalsModule`) holding its controller. A global `ContainerModule` provides the container's services as value providers, and `AppModule.register(container)` imports the modules. `ApprovalsModule` (with its guard and the token) is imported only when `REVIEW_TOKEN` is set and a review queue exists.
- `@nestjs/common` is allowed in the layers that hold controllers and the filter. `@nestjs/core` and `@nestjs/platform-fastify` are imported by entry points only, which `test/architecture.spec.ts` checks.
- A request body that has one schema is validated by `ZodBody(schema, label)`, a `ZodPipe` that throws `INVALID_REQUEST` listing the bad fields; the service then receives the parsed value. The ticket body is the exception: `TicketsService` validates it, because an invalid ticket is a 400 refusal result with a reply, not a framework error.
- The OpenAPI page at `/docs` (and `/docs-json`) comes from the same Zod schemas: `ApiZodBody` and `ApiZodResponse` turn a schema into JSON Schema (`z.toJSONSchema`, OpenAPI 3.0). There are no `@ApiProperty` classes. It is on in development and off in production (`API_DOCS`, ADR 12).
- `experimentalDecorators` is on; `emitDecoratorMetadata` is not, because the test runner and `tsx` do not emit it. So every injected parameter names its token with `@Inject(...)`.
- Nest's own body parsers are off (`bodyParser: false`), so Fastify parses bodies as before: JSON only (anything else is 415), the same limits, and Fastify's error codes. `ErrorFilter` reads the code and message from the Fastify error that Nest wraps.
- `NestFactory.create` runs with `abortOnError: false` (a bootstrap error must reach `main.ts`, not end the process, ADR 11) and with Nest's own logger off, since logging goes through `Logger`.

## Consequences

The HTTP behaviour, status codes and error bodies did not change, and the existing HTTP e2e assertions still pass (the spec gained checks of the Fastify error codes and the API docs). Checked by sending the same 28 requests, including malformed, oversized and wrongly typed bodies and odd routes, to the old and the new server: status lines, headers and bodies are identical. A new endpoint is a decorated method. A controller that needs a service gets it from `ContainerModule`; a service the container does not build has to be added there. Nest adds a framework dependency to the edge only.
