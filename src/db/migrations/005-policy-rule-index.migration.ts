import type { Database, Migration, Transaction } from '../typedef.js';

type Handle = Database | Transaction;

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
