import type { Database, Migration, Transaction } from '../typedef.js';

const CATEGORIES = ['physical', 'digital', 'final_sale'];
const ORDER_STATUSES = ['processing', 'shipped', 'delivered', 'cancelled'];
const VERDICTS = ['deny', 'escalate'];

const oneOf = (column: string, values: string[]) =>
  [`?? in (${values.map(() => '?').join(', ')})`, [column, ...values]] as const;

export const initialSchema: Migration = {
  name: '001-initial-schema',

  async up(database: Database | Transaction): Promise<void> {
    const create = async (name: string, build: Parameters<Database['schema']['createTable']>[1]) => {
      if (!(await database.schema.hasTable(name))) await database.schema.createTable(name, build);
    };

    await create('orders', (t) => {
      t.string('order_id').primary();
      t.string('customer_email').notNullable();
      t.string('item').notNullable();
      t.string('category').notNullable();
      t.decimal('amount', 12, 2).notNullable();
      t.string('status').notNullable();
      t.date('delivered_at');
      t.boolean('refunded').notNullable().defaultTo(false);
      t.text('tracking_note');
      t.check(...oneOf('category', CATEGORIES), 'orders_category_check');
      t.check(...oneOf('status', ORDER_STATUSES), 'orders_status_check');
      t.check('?? >= 0', ['amount'], 'orders_amount_check');
    });

    await create('policy_rules', (t) => {
      t.string('id').primary();
      t.string('title').notNullable();
      t.text('text').notNullable();
    });

    await create('policy_settings', (t) => {
      t.string('key').primary();
      t.decimal('value', 12, 2).notNullable();
      t.string('rule_id').notNullable().references('id').inTable('policy_rules');
    });

    await create('category_rules', (t) => {
      t.string('category').primary();
      t.string('verdict').notNullable();
      t.string('rule_id').notNullable().references('id').inTable('policy_rules');
      t.text('reason').notNullable();
      t.check(...oneOf('category', CATEGORIES), 'category_rules_category_check');
      t.check(...oneOf('verdict', VERDICTS), 'category_rules_verdict_check');
    });

    await create('refunds', (t) => {
      t.increments('id');
      t.string('order_id').notNullable().unique().references('order_id').inTable('orders');
      t.string('ticket_id').notNullable();
      t.decimal('amount', 12, 2).notNullable();
      t.timestamp('created_at', { useTz: true }).notNullable();
    });

    await create('decisions', (t) => {
      t.increments('id');
      t.string('ticket_id').notNullable().index('idx_decisions_ticket');
      t.string('decision').notNullable();
      t.decimal('refund_amount', 12, 2).notNullable();
      t.text('flags').notNullable();
      t.text('summary').notNullable();
      t.text('result_json').notNullable();
      t.timestamp('created_at', { useTz: true }).notNullable();
    });
  },
};
