import { sql, type CompiledQuery, type Kysely } from 'kysely';
import type { Dialect } from '../dialect.js';
import type {
  MigrationColumn,
  MigrationContext,
  MigrationDefinition,
  MigrationForeignKey,
  MigrationIndex,
  MigrationTable,
} from '../migration.js';

/** One generic operation a migration performs. */
export type MigrationOperation =
  | { kind: 'createTable'; name: string; table: MigrationTable }
  | { kind: 'dropTable'; name: string }
  | { kind: 'createIndex'; table: string; index: MigrationIndex }
  | { kind: 'dropIndex'; table: string; name: string }
  | { kind: 'addForeignKey'; table: string; foreignKey: MigrationForeignKey }
  | { kind: 'dropForeignKey'; table: string; name: string };

// ---------------------------------------------------------------------------
// Recording
// ---------------------------------------------------------------------------

/**
 * Runs a migration's `up` or `down` against a context that only records
 * the operations, so they can be turned into SQL before anything runs.
 */
export async function recordOperations(
  run: NonNullable<MigrationDefinition['down']>,
): Promise<MigrationOperation[]> {
  const operations: MigrationOperation[] = [];
  const record = async (operation: MigrationOperation) => {
    operations.push(operation);
  };

  const ctx: MigrationContext = {
    createTable: (name, table) => record({ kind: 'createTable', name, table }),
    dropTable: (name) => record({ kind: 'dropTable', name }),
    createIndex: (table, index) => record({ kind: 'createIndex', table, index }),
    dropIndex: (table, name) => record({ kind: 'dropIndex', table, name }),
    addForeignKey: (table, foreignKey) => record({ kind: 'addForeignKey', table, foreignKey }),
    dropForeignKey: (table, name) => record({ kind: 'dropForeignKey', table, name }),
  };

  await run(ctx);

  return operations;
}

// ---------------------------------------------------------------------------
// Native SQL
// ---------------------------------------------------------------------------

/**
 * The native SQL for an operation, compiled with the database's query
 * engine (Kysely) and the dialect's native column types.
 */
export function compileOperation(
  executor: Kysely<any>,
  dialect: Dialect,
  operation: MigrationOperation,
): CompiledQuery {
  switch (operation.kind) {
    case 'createTable':
      return compileCreateTable(executor, dialect, operation.name, operation.table);

    case 'dropTable':
      return executor.schema.dropTable(operation.name).compile();

    case 'createIndex':
      return compileCreateIndex(executor, operation.table, operation.index);

    case 'dropIndex':
      return compileDropIndex(executor, dialect, operation.table, operation.name);

    case 'addForeignKey':
      return compileAddForeignKey(executor, operation.table, operation.foreignKey);

    case 'dropForeignKey':
      return executor.schema.alterTable(operation.table).dropConstraint(operation.name).compile();
  }
}

function compileCreateTable(
  executor: Kysely<any>,
  dialect: Dialect,
  name: string,
  table: MigrationTable,
): CompiledQuery {
  let builder = executor.schema.createTable(name);

  for (const column of table.columns) {
    builder = builder.addColumn(column.name, sql.raw(dialect.nativeType(column.type)), (col) =>
      columnModifiers(col, column),
    );
  }

  if (table.primaryKey) {
    builder = builder.addPrimaryKeyConstraint(table.primaryKey.name, table.primaryKey.columns as never);
  }

  for (const unique of table.unique ?? []) {
    builder = builder.addUniqueConstraint(unique.name, unique.columns as never);
  }

  return builder.compile();
}

/** `not null` and `default`, on Kysely's column definition builder. */
function columnModifiers<T extends { notNull(): T; defaultTo(value: unknown): T }>(
  builder: T,
  column: MigrationColumn,
): T {
  let result = builder;

  if (column.notNull) result = result.notNull();

  if (column.default !== undefined) result = result.defaultTo(column.default);

  return result;
}

function compileCreateIndex(
  executor: Kysely<any>,
  table: string,
  index: MigrationIndex,
): CompiledQuery {
  const builder = executor.schema.createIndex(index.name).on(table).columns(index.columns);

  return (index.unique ? builder.unique() : builder).compile();
}

/** MySQL needs the table to drop an index; Postgres and SQLite don't accept it. */
function compileDropIndex(
  executor: Kysely<any>,
  dialect: Dialect,
  table: string,
  name: string,
): CompiledQuery {
  const builder = executor.schema.dropIndex(name);

  return (dialect.name === 'mysql' ? builder.on(table) : builder).compile();
}

function compileAddForeignKey(
  executor: Kysely<any>,
  table: string,
  foreignKey: MigrationForeignKey,
): CompiledQuery {
  return executor.schema
    .alterTable(table)
    .addForeignKeyConstraint(
      foreignKey.name,
      foreignKey.columns,
      foreignKey.references.table,
      foreignKey.references.columns,
      (fk) => {
        let result = fk;

        if (foreignKey.onDelete) result = result.onDelete(foreignKey.onDelete);

        if (foreignKey.onUpdate) result = result.onUpdate(foreignKey.onUpdate);

        return result;
      },
    )
    .compile();
}
