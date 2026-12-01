# 1. Decisions live in ADRs, not code comments

Status: accepted, 2026-12-01

## Context

The code carried 524 comments. Most repeated the code, some had gone stale (multi-process locking after the move to a single instance), and some excused a shortcut, which made the shortcut look settled and invited copies. The comments worth keeping recorded decisions, scattered across files where nobody reviews them together.

## Decision

- No comments in `src/`, `test/` or config. Tool directives (`eslint-disable … -- reason`, `@ts-expect-error`, `prettier-ignore`) are allowed.
- A non-obvious decision goes into an ADR here. Make the code obvious with names, types and tests instead.
- A shortcut gets an issue, not a comment.
- `local/no-comments` (`eslint-rules/no-comments.js`) enforces this. Comments that already exist are listed in `eslint-suppressions.json`. Each file's count there can only go down: a new comment fails lint, and so does removing one without running `npm run lint:prune`.
- `/delete-comment` (`.claude/skills/delete-comment`) repeats the triage: tautology and stale are deleted, an excuse is deleted and filed as an issue, a decision is moved to an ADR.

## Consequences

The rationale is in one reviewable place, and the code no longer says one thing while doing another. An ADR can still go stale. When a decision changes, write a new ADR that supersedes the old one, and update `AGENTS.md` if a convention changed.
