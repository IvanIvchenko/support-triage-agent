import type { Knex } from 'knex';

import type { Order } from '../domain/index.js';

export type Database = Knex;
export type Transaction = Knex.Transaction;

export interface OpenOptions {
  orders?: Order[];
  seedSampleOrders?: boolean;
}

export interface SqliteConnection {
  pragma(statement: string, options?: { simple?: boolean }): unknown;
  loadExtension(path: string): void;
}

export interface Migration {
  name: string;
  up(database: Database | Transaction): Promise<void>;
}
