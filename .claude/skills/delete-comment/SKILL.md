---
name: delete-comment
description: Triage the code comments in this repo. Classify each as tautology, stale, excuse or decision record; delete tautologies and stale ones, delete excuses and file an issue for each, move decision records into docs/adr; then shrink the comment ratchet. Use when asked to delete, clean up or triage comments, or when eslint-suppressions.json still lists local/no-comments.
argument-hint: '[paths...]'
---

# Delete comments

The repo bans comments (`local/no-comments`, ADR 1). The comments that already exist are counted in `eslint-suppressions.json`, and that count only shrinks. Use Node 22+ (`.nvmrc`).

## 1. List

```sh
node .claude/skills/delete-comment/list-comments.mjs $ARGUMENTS > "$SCRATCH/plan.json"
```

This lists every comment, including suppressed ones, with its location and text. `$SCRATCH` is your scratchpad.

## 2. Classify

Read the code around each comment, not just the comment. Set `category` to one of:

- **tautology**: it says what the names, types, code or test titles already say. This includes test narration ("approved outright", "nothing was paid") and section dividers.
- **stale**: it states something that is no longer true. Check every identifier, path, number and claim with grep, and use `git log -S` for the design change. `AGENTS.md` describes the current design, so a comment that contradicts it is stale (for example, multi-process locking or "any instance" in a single-instance service).
- **excuse**: it explains away a shortcut instead of fixing it. Look for `as unknown as` casts, empty or broad `catch`es, failures logged and dropped, magic numbers tuned by hand, duplicates "kept in sync" by a test, and known gaps ("English only", "its attempts are in the logs"). The test: would a reviewer accept the code without the comment?
- **decision**: a non-obvious _why_ that a reader would otherwise undo. That covers trade-offs, security invariants, library gotchas and measured behaviour.

If a comment is partly stale and partly a decision, classify it by its main point and record only the part that is still true.

## 3. Act

- **decision**: find the ADR in `docs/adr/` that owns the topic and add to it. If none does, add a numbered ADR and a row in `docs/adr/README.md`. Keep ADRs short (Context / Decision / Consequences). If the decision is a convention, update `AGENTS.md` too. Set `ref` to the ADR.
- **excuse**: file an issue for each one with `gh issue create --label tech-debt`. Give the title as the defect, and in the body put `file:line`, the quoted comment, why it matters, and a proposed fix. If `gh` is missing or not logged in, write the drafts to the scratchpad and tell the user. Set `ref` to the issue.
- **keep**: set `remove: false` only if deleting the comment alone breaks the build (for example, an empty `catch` then fails `no-empty`). It stays suppressed until its issue is fixed.

Then strip the comments and reformat:

```sh
node .claude/skills/delete-comment/strip-comments.mjs "$SCRATCH/plan.json" | xargs npx prettier --write
```

The script refuses any file that changed since the listing.

## 4. Ratchet and verify

```sh
npm run lint:prune && npm run check && npm run samples
```

Never use `--suppress-all` or `--suppress-rule` to hide a new comment. Report the count per category, the ADRs you touched, the issues you filed, and the lines removed (`git diff --shortstat`).
