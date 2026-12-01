import type { Database, Migration, Transaction } from '../typedef.js';

type Handle = Database | Transaction;

/**
 * The vector index over the policy rules, for the policy search. `policy_rule_vectors` is a sqlite-vec table (one
 * cosine-compared embedding per rule); Knex has no builder for virtual tables, so it is created with one raw
 * statement. `policy_rule_index` records what each vector was made from, so the search can tell which rules changed
 * since. 384 is the size of the embedding model's output: another model needs another migration.
 */
export const policyRuleIndex: Migration = {
  name: '005-policy-rule-index',

  async up(database: Handle): Promise<void> {
    if (!(await database.schema.hasTable('policy_rule_index'))) {
      await database.schema.createTable('policy_rule_index', (t) => {
        t.string('rule_id').primary();
        t.string('content_hash').notNullable();
      });
    }
    if (!(await database.schema.hasTable('policy_rule_vectors'))) {
      await database.raw(
        'create virtual table policy_rule_vectors using vec0(rule_id text primary key, embedding float[384] distance_metric=cosine)',
      );
    }
  },
};
