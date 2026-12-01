import { TABLE } from '../db/constants.js';
import type { Database } from '../db/typedef.js';
import type { IndexedRuleRow, NearestRow } from './typedef.js';

const toBytes = (vector: readonly number[]): Buffer => Buffer.from(new Float32Array(vector).buffer);

export class PolicyIndexRepository {
  public constructor(private readonly database: Database) {}

  public async findIndexed(): Promise<IndexedRuleRow[]> {
    return this.database<IndexedRuleRow>(TABLE.POLICY_RULE_INDEX).select('rule_id', 'content_hash');
  }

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

  public async findNearest(embedding: readonly number[], limit: number): Promise<NearestRow[]> {
    const rows: NearestRow[] = await this.database.raw(
      `select rule_id, distance from ${TABLE.POLICY_RULE_VECTORS} where embedding match ? and k = ? order by distance`,
      [toBytes(embedding), limit],
    );
    return rows;
  }
}
