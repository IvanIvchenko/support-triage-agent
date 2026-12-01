export const SQLITE_BUSY_TIMEOUT_MS = 5_000;

export const MIGRATIONS_TABLE = 'schema_migrations';

export const SQLITE_MEMORY = ':memory:';

export const TABLE = {
  ORDERS: 'orders',
  REFUNDS: 'refunds',
  DECISIONS: 'decisions',
  POLICY_RULES: 'policy_rules',
  POLICY_SETTINGS: 'policy_settings',
  CATEGORY_RULES: 'category_rules',
  POLICY_RULE_INDEX: 'policy_rule_index',
  POLICY_RULE_VECTORS: 'policy_rule_vectors',
  PENDING_REVIEWS: 'pending_reviews',
  GRAPH_CHECKPOINTS: 'graph_checkpoints',
  GRAPH_WRITES: 'graph_writes',
} as const;
