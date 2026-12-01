# 11. No `process.exit()` after the embedding model has run

Status: accepted

## Context

Ending the process by force while the embedding model's runtime is loaded can abort it on some systems, with exit code 134.

## Decision

The CLI and the server never call `process.exit()` once the model may have loaded. They set `process.exitCode`, close what they opened (the server stops accepting connections, finishes in-flight requests, then closes the database), and let the process end by itself. `process.exit()` remains only where nothing has run yet: the server's startup failure and the CLI's usage error.
