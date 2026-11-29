import { sql, type Kysely } from 'kysely';
import type { Dialect } from '../dialect.js';
import type { Migration } from '../migration.js';
import { migrationKey } from './sequence.js';

/**
 * Records which migrations have been applied: one row per (module, id).
 * All migrations applied by one `applyMigrations()` run get the
 * same `batch` number, so `revertMigrations()` can undo the last run.
 */
export const MIGRATIONS_TABLE = 'tradk_migrations';

/** An applied migration, as recorded. */
export interface AppliedMigration {
  module: string;
  id: string;
  batch: number;
}

/** Creates the tracking table if it doesn't exist yet. */
export async function ensureTrackingTable(executor: Kysely<any>, dialect: Dialect): Promise<void> {
  const string = (length: number) => sql.raw(dialect.nativeType({ kind: 'string', length }));
  const integer = sql.raw(dialect.nativeType({ kind: 'integer' }));
  const timestamp = sql.raw(dialect.nativeType({ kind: 'timestamp', withTimezone: true }));

  await executor.schema
    .createTable(MIGRATIONS_TABLE)
    .ifNotExists()
    .addColumn('module', string(255), (col) => col.notNull())
    .addColumn('id', string(255), (col) => col.notNull())
    .addColumn('version', string(64))
    .addColumn('batch', integer, (col) => col.notNull())
    .addColumn('applied_at', timestamp, (col) => col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`))
    .addPrimaryKeyConstraint(`${MIGRATIONS_TABLE}_pkey`, ['module', 'id'])
    .execute();
}

/** The applied migrations, by key (`module/id`). */
export async function appliedMigrations(
  executor: Kysely<any>,
): Promise<Map<string, AppliedMigration>> {
  const rows = (await executor
    .selectFrom(MIGRATIONS_TABLE)
    .select(['module', 'id', 'batch'])
    .execute()) as { module: string; id: string; batch: number }[];

  const applied = new Map<string, AppliedMigration>();

  for (const row of rows) {
    applied.set(migrationKey(row.module, row.id), {
      module: row.module,
      id: row.id,
      batch: Number(row.batch),
    });
  }

  return applied;
}

/** The batch number for the next `applyMigrations()` run. */
export function nextBatch(applied: Map<string, AppliedMigration>): number {
  return lastBatch(applied) + 1;
}

/** The last batch number, or 0 if nothing has been applied. */
export function lastBatch(applied: Map<string, AppliedMigration>): number {
  let last = 0;

  for (const migration of applied.values()) {
    last = Math.max(last, migration.batch);
  }

  return last;
}

export async function recordApplied(
  executor: Kysely<any>,
  module: string,
  migration: Migration,
  batch: number,
): Promise<void> {
  await executor
    .insertInto(MIGRATIONS_TABLE)
    .values({
      module,
      id: migration.id,
      version: migration.version,
      batch,
    })
    .execute();
}

export async function forgetApplied(
  executor: Kysely<any>,
  module: string,
  migration: Migration,
): Promise<void> {
  await executor
    .deleteFrom(MIGRATIONS_TABLE)
    .where('module', '=', module)
    .where('id', '=', migration.id)
    .execute();
}
