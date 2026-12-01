import knex from 'knex';
import { getLoadablePath } from 'sqlite-vec';

import { SQLITE_BUSY_TIMEOUT_MS, SQLITE_MEMORY } from './constants.js';
import { migrate } from './database.migrator.js';
import { seedIfEmpty } from './database.seed.js';
import type { Database, OpenOptions, SqliteConnection } from './typedef.js';

type AfterCreateDone = (error: Error | null, connection: SqliteConnection) => void;

function configureSqlite(connection: SqliteConnection, path: string): void {
  connection.pragma(`busy_timeout = ${SQLITE_BUSY_TIMEOUT_MS}`);
  if (path !== SQLITE_MEMORY) connection.pragma('journal_mode = WAL');
  connection.pragma('foreign_keys = ON');
  connection.loadExtension(getLoadablePath());
}

function connect(path: string): Database {
  return knex({
    client: 'better-sqlite3',
    connection: { filename: path },
    useNullAsDefault: true,
    pool: {
      min: 1,
      max: 1,
      afterCreate: (connection: SqliteConnection, done: AfterCreateDone) => {
        try {
          configureSqlite(connection, path);
          done(null, connection);
        } catch (error) {
          done(error as Error, connection);
        }
      },
    },
  });
}

export async function openDatabase(path: string = SQLITE_MEMORY, options: OpenOptions = {}): Promise<Database> {
  const database = connect(path);
  try {
    await database.transaction(async (trx) => {
      await migrate(trx);
      await seedIfEmpty(trx, options);
    });
  } catch (error) {
    await database.destroy();
    throw error;
  }
  return database;
}
