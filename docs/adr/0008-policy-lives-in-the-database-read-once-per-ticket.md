# 8. Policy lives in the database, read once per ticket, written as company policy

Status: accepted

## Decision

- Windows, the approval limit, category rules and rule text live in the database, so an edit needs no deploy. Numbers live in `policy_settings` only. Rule text uses `{{placeholders}}` filled from the current settings, and settings whose name ends in the money suffix print with two decimals.
- `load_policies` reads one snapshot per ticket, in one round of reads that run together. Search, eligibility, citations and the reviewer handoff all work from that snapshot, so a slow database costs one wait per ticket. Invalid tickets never reach the database. The policy search is given the snapshot's rules, so it never answers from text that has since changed.
- Startup fails if the code refers to a rule id (`RULE`) or a required setting the database lacks.
- Rule text is quoted to customers, so it is written as company policy, never as an instruction to the agent ("escalate", "refuse", "must be checked by a person"). Real replies once repeated such instructions. `policy-text.spec.ts` checks this.
- A changed rule needs a migration that rewrites the stored text only if it still reads as shipped, so text someone has edited is left alone (migrations 002 and 004).
