import type { IndexedRuleRow, NearestRow } from './typedef.js';
import { TABLE } from '../db/constants.js';
import type { Database } from '../db/typedef.js';

/** The vector index of the policy rules. sqlite-vec stores a vector as the bytes of a float32 array. */
const toBytes = (vector: readonly number[]): Buffer => Buffer.from(new Float32Array(vector).buffer);

export class PolicyIndexRepository {
  public constructor(private readonly database: Database) {}

  public async findIndexed(): Promise<IndexedRuleRow[]> {
    return this.database<IndexedRuleRow>(TABLE.POLICY_RULE_INDEX).select('rule_id', 'content_hash');
  }

  /** Drop the vectors of `removed` rules and write the new ones, together or not at all. */
  public async apply(
    removed: readonly string[],
    added: readonly { ruleId: string; contentHash: string; embedding: readonly number[] }[],
  ): Promise<void> {
    await this.database.transaction(async (trx) => {
      const stale = [...removed, ...added.map((entry) => entry.ruleId)];
      await trx(TABLE.POLICY_RULE_VECTORS).whereIn('rule_id', stale).del();
      await trx(TABLE.POLICY_RULE_INDEX).whereIn('rule_id', stale).del();
      for (const entry of added) {
        await trx(TABLE.POLICY_RULE_VECTORS).insert({ rule_id: entry.ruleId, embedding: toBytes(entry.embedding) });
        await trx(TABLE.POLICY_RULE_INDEX).insert({ rule_id: entry.ruleId, content_hash: entry.contentHash });
      }
    });
  }

  /**
   * The `limit` rules nearest to the query, closest first. The one raw query in the app: nearest-neighbour search is
   * sqlite-vec's `MATCH` syntax, which Knex has no builder for.
   */
  public async findNearest(embedding: readonly number[], limit: number): Promise<NearestRow[]> {
    const rows: NearestRow[] = await this.database.raw(
      `select rule_id, distance from ${TABLE.POLICY_RULE_VECTORS} where embedding match ? and k = ? order by distance`,
      [toBytes(embedding), limit],
    );
    return rows;
  }
}
