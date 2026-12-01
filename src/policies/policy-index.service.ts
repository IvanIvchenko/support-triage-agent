import { createHash } from 'node:crypto';

import type { PolicyIndexRepository } from './policy-index.repository.js';
import {
  fuseRankings,
  keywordRanking,
  MAX_HITS,
  MIN_SIMILARITY,
  type Embedder,
  type PolicyRule,
  type PolicySearch,
  type RuleHit,
} from '../domain/index.js';
import { BusinessLogicError } from '../shared/errors/business-logic-error.js';
import { ErrorCodes } from '../shared/errors/error-codes.js';
import { Logger } from '../shared/logger/logger.js';

/** What a rule is embedded from: the title and the text a customer would be quoted. */
const documentOf = (rule: PolicyRule) => `${rule.title}. ${rule.text}`;

/**
 * Policy search by meaning and by words (see `policy-search.ts`). Each rule is embedded once and kept in a vector
 * index in the database; a query is embedded and the nearest rules are read back, then merged with the word ranking.
 * The index follows the rules: before every search it is compared with the rules it is given, and only the ones whose
 * text (or embedding model) changed are embedded again, so editing a rule needs no deploy and no re-index step.
 */
export class PolicyIndexService implements PolicySearch {
  private readonly logger = new Logger(PolicyIndexService.name);

  public constructor(
    private readonly repository: PolicyIndexRepository,
    private readonly embedder: Embedder,
  ) {}

  public async search(query: string, rules: readonly PolicyRule[]): Promise<RuleHit[]> {
    if (rules.length === 0) return [];
    await this.sync(rules);
    return fuseRankings({ meaning: await this.byMeaning(query, rules), words: keywordRanking(rules, query) });
  }

  /** The rules nearest the query, above a similarity floor. */
  private async byMeaning(query: string, rules: readonly PolicyRule[]): Promise<string[]> {
    const [embedding] = await this.embedder.embed([query]);
    if (!embedding) return [];
    const nearest = await this.repository.findNearest(embedding, Math.min(rules.length, MAX_HITS * 2));
    return nearest.filter((row) => 1 - row.distance >= MIN_SIMILARITY).map((row) => row.rule_id);
  }

  private async sync(rules: readonly PolicyRule[]): Promise<void> {
    const indexed = new Map((await this.repository.findIndexed()).map((row) => [row.rule_id, row.content_hash]));
    const wanted = rules.map((rule) => ({ rule, contentHash: this.hashOf(rule) }));
    const changed = wanted.filter((entry) => indexed.get(entry.rule.id) !== entry.contentHash);
    const ids = new Set(rules.map((rule) => rule.id));
    const removed = [...indexed.keys()].filter((id) => !ids.has(id));
    if (changed.length === 0 && removed.length === 0) return;

    const embeddings =
      changed.length > 0 ? await this.embedder.embed(changed.map((entry) => documentOf(entry.rule))) : [];
    if (embeddings.length !== changed.length) {
      throw new BusinessLogicError(
        'The embedder returned a different number of vectors than texts',
        ErrorCodes.EMBEDDING_FAILED,
      );
    }
    await this.repository.apply(
      removed,
      changed.flatMap((entry, i) => {
        const embedding = embeddings[i];
        return embedding ? [{ ruleId: entry.rule.id, contentHash: entry.contentHash, embedding }] : [];
      }),
    );
    this.logger.log('policy index updated', { embedded: changed.length, removed: removed.length });
  }

  /** Includes the model, so vectors from another model are never mixed in. */
  private hashOf(rule: PolicyRule): string {
    return createHash('sha256')
      .update(`${this.embedder.name}\n${documentOf(rule)}`)
      .digest('hex');
  }
}
