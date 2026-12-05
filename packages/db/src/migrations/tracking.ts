import { sql, type Kysely } from 'kysely';
import type { Dialect } from '../dialect.js';
import type { Migration } from '../migration.js';
import { qualifiedRef, TRADK_NAMESPACE } from '../namespaces.js';
import { migrationKey } from './sequence.js';

/**
 * Records which migrations have been applied: one row per (module, id),
 * with the namespace the module's tables were created in. All migrations
 * applied by one `applyMigrations()` run get the same `batch` number, so
 * `revertMigrations()` can undo the last run.
 *
 * The table lives in the library's own namespace (`tradk.migrations` on
 * Postgres).
 */
const MIGRATIONS_TABLE = 'migrations';

/** An applied migration, as recorded. */
export interface AppliedMigration {
  module: string;
  id: string;
  namespace: string;
  batch: number;
}

/** Where a migration is recorded: the engine and the dialect (for the table's name). */
export interface Tracking {
  executor: Kysely<any>;
  dialect: Dialect;
}

/** The tracking table's name, as Kysely reads it. */
function trackingTable(dialect: Dialect): string {
  return qualifiedRef(dialect.qualify(TRADK_NAMESPACE, MIGRATIONS_TABLE));
}

/** Creates the library's namespace and the tracking table if they don't exist yet. */
export async function ensureTrackingTable({ executor, dialect }: Tracking): Promise<void> {
  const string = (length: number) => sql.raw(dialect.nativeType({ kind: 'string', length }));
  const integer = sql.raw(dialect.nativeType({ kind: 'integer' }));
  const timestamp = sql.raw(dialect.nativeType({ kind: 'timestamp', withTimezone: true }));

  await createNamespace({ executor, dialect }, TRADK_NAMESPACE);

  await executor.schema
    .createTable(trackingTable(dialect))
    .ifNotExists()
    .addColumn('module', string(255), (col) => col.notNull())
    .addColumn('id', string(255), (col) => col.notNull())
    .addColumn('namespace', string(64), (col) => col.notNull())
    .addColumn('version', string(64))
    .addColumn('batch', integer, (col) => col.notNull())
    .addColumn('applied_at', timestamp, (col) => col.notNull().defaultTo(sql`CURRENT_TIMESTAMP`))
    .addPrimaryKeyConstraint(`${MIGRATIONS_TABLE}_pkey`, ['module', 'id'])
    .execute();
}

/** Creates a namespace if the database needs one (a schema on Postgres). */
export async function createNamespace({ executor, dialect }: Tracking, namespace: string): Promise<void> {
  const statement = dialect.createNamespace(namespace);

  if (statement) await sql.raw(statement).execute(executor);
}

/** The applied migrations, by key (`module/id`). */
export async function appliedMigrations({ executor, dialect }: Tracking): Promise<Map<string, AppliedMigration>> {
  const rows = (await executor
    .selectFrom(trackingTable(dialect))
    .select(['module', 'id', 'namespace', 'batch'])
    .execute()) as { module: string; id: string; namespace: string; batch: number }[];

  const applied = new Map<string, AppliedMigration>();

  for (const row of rows) {
    applied.set(migrationKey(row.module, row.id), {
      module: row.module,
      id: row.id,
      namespace: row.namespace,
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
  { executor, dialect }: Tracking,
  applied: { module: string; namespace: string; migration: Migration; batch: number },
): Promise<void> {
  await executor
    .insertInto(trackingTable(dialect))
    .values({
      module: applied.module,
      id: applied.migration.id,
      namespace: applied.namespace,
      version: applied.migration.version,
      batch: applied.batch,
    })
    .execute();
}

export async function forgetApplied(
  { executor, dialect }: Tracking,
  module: string,
  migration: Migration,
): Promise<void> {
  await executor
    .deleteFrom(trackingTable(dialect))
    .where('module', '=', module)
    .where('id', '=', migration.id)
    .execute();
}
