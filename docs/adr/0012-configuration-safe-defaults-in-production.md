# 12. Configuration: safe defaults in production

Status: accepted

## Decision

- The configuration is one flat Zod schema whose keys are the environment variable names. It is validated once, and every problem is listed in one error.
- `VAR=` in a `.env` file means unset, not empty. Booleans accept `true/false/1/0`, so `REQUIRE_LLM=false` means false, not "a non-empty string".
- `NODE_ENV=production` turns the safe defaults on. `REQUIRE_LLM` defaults to on, so a missing key fails startup. `SEED_SAMPLE_ORDERS` defaults to off, because demo customers would be fake data. Explicit seed orders (tests) are always inserted.
- `API_DOCS` (the OpenAPI page at `/docs`) defaults to off in production, because it describes the whole API to anyone who can reach it.
- `HOST` defaults to loopback. Exposing the service means setting `HOST=0.0.0.0` deliberately.
- Human review is off unless `REVIEW_TOKEN` (at least 16 characters) is set, and the approvals service only exists when it is.
