# 7. One instance, one SQLite connection, dialect-neutral Knex

Status: accepted

## Decision

- **One connection per process** (`pool: { min: 1, max: 1 }`). An in-memory database exists only inside its connection, and SQLite allows one writer anyway. The driver is synchronous, so two connections in one process could deadlock: a lock wait blocks the very thread that would release the lock. File databases use WAL so readers do not block the writer.
- **One process owns a database file.** `:memory:` gives a fresh, isolated database for tests and `npm run samples`, where every sample gets its own. The server defaults to a file, because its state must survive restarts.
- **Schema through Knex's builder, never SQL text**, so it is not tied to one database. The exceptions are sqlite-vec's (ADR 9). `CHECK`, `UNIQUE` and `FOREIGN KEY` constraints make the database enforce invariants, not only the code. Tables are created only if missing, so an older database is adopted, not rebuilt. Take a fresh `database.schema` for every call, because the builder accumulates statements.
- **Migrations are append-only**, ordered by name, and never edited once shipped. Migrations keep their own table-name literals (the schema as shipped). Application code uses `TABLE`. Migrations and seeding run in one transaction, so a failed migration leaves nothing half done and the "is it empty?" check plus the inserts happen as one step.
- **Values are normalised where they enter the domain.** Money is stored as a two-place decimal, but SQLite returns a binary float and other drivers return a string, so everything goes through `roundMoney` and the domain compares whole cents. Booleans come back as 0/1 from SQLite and as booleans elsewhere. Timestamps come back as SQLite's zone-less UTC `CURRENT_TIMESTAMP`, as ISO strings written by the app, or as `Date` from other drivers (`timestamps.util.ts`).
