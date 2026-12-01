# 9. Hybrid policy search on sqlite-vec

Status: accepted

## Context

Reviewers need relevant rules suggested, and the reply model needs background to answer the customer's questions. Neither may influence a decision.

## Decision

- **Two signals, merged with reciprocal rank fusion** (`1 / (RRF_K + rank)` per list; a rule both found beats a rule only one found; ties broken by rule id).
  - By meaning: cosine similarity of embeddings, above a similarity floor. It finds a rule in other words, but alone it ranks "already refunded" first for any refund message.
  - By words: TF-IDF over the rule text. A word present in most rules ("refund") is ignored as generic, except with too few rules for document frequencies to mean anything.
- The search runs on the customer's **questions** (one search per question, as the classifier writes them), not on the whole message. A bare refund request is not searched.
- Results feed `relatedPolicies` (reviewer suggestions, plus background for the reply model). Only rules **both** signals found (`groundingPolicies`) reach the reply model, never the template, and never as a reason, amount or promise.
- The search decides nothing. A failed search or embedding means no suggestions, never a failed ticket. Startup warms the model and the index, and a failure there is a warning, not a stop.
- **Local embedding model** (all-MiniLM-L6-v2, 384 dimensions, about 25 MB, downloaded once into `MODEL_CACHE_DIR`): no API key and no per-call cost. After a failed load it is not retried for a minute, so tickets do not wait on a download that keeps failing. `HashEmbedder` (words hashed into 384 slots, deterministic, wording not meaning) stands in for it in tests and with `EMBEDDER=hash`.
- **The index follows the rules.** Before each search, the index is compared with the rules it is given, and only rules whose text or embedding model changed are embedded again. Editing a rule needs no re-index step. Vectors are keyed by model, because vectors from different models are not comparable.
- **sqlite-vec is the one exception to dialect-neutral data access**: the `vec0` virtual table in migration 005 (Knex has no builder for virtual tables) and the nearest-neighbour `MATCH` query in `policy-index.repository.ts`. Vectors are stored as float32 bytes. Another vector size needs another migration.
