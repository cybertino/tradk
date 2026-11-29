import { sql, type AlterTableBuilder, type CompiledQuery, type Kysely } from 'kysely';
import type { Dialect } from '../dialect.js';
import type {
  MigrationColumn,
  MigrationColumnChanges,
  MigrationConstraint,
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
  | { kind: 'renameTable'; from: string; to: string }
  | { kind: 'addColumn'; table: string; column: MigrationColumn }
  | { kind: 'dropColumn'; table: string; name: string }
  | { kind: 'alterColumn'; table: string; name: string; changes: MigrationColumnChanges }
  | { kind: 'renameColumn'; table: string; from: string; to: string }
  | { kind: 'addPrimaryKey'; table: string; primaryKey: MigrationConstraint }
  | { kind: 'dropPrimaryKey'; table: string; name: string }
  | { kind: 'addUnique'; table: string; unique: MigrationConstraint }
  | { kind: 'dropUnique'; table: string; name: string }
  | { kind: 'renameConstraint'; table: string; from: string; to: string }
  | { kind: 'createIndex'; table: string; index: MigrationIndex }
  | { kind: 'dropIndex'; table: string; name: string }
  | { kind: 'renameIndex'; table: string; from: string; to: string }
  | { kind: 'addForeignKey'; table: string; foreignKey: MigrationForeignKey }
  | { kind: 'dropForeignKey'; table: string; name: string };

// ---------------------------------------------------------------------------
// Recording
// ---------------------------------------------------------------------------

/**
 * Runs a migration's `up` or `down` against a context that only records
 * the operations, so they can be turned into SQL (or replayed) before
 * anything runs.
 */
export async function recordOperations(
  run: NonNullable<MigrationDefinition['down']>,
): Promise<MigrationOperation[]> {
  const operations: MigrationOperation[] = [];

  await run(recordingContext((operation) => operations.push(operation)));

  return operations;
}

function recordingContext(record: (operation: MigrationOperation) => void): MigrationContext {
  const add = async (operation: MigrationOperation) => {
    record(operation);
  };

  return {
    createTable: (name, table) => add({ kind: 'createTable', name, table }),
    dropTable: (name) => add({ kind: 'dropTable', name }),
    renameTable: (from, to) => add({ kind: 'renameTable', from, to }),

    addColumn: (table, column) => add({ kind: 'addColumn', table, column }),
    dropColumn: (table, name) => add({ kind: 'dropColumn', table, name }),
    alterColumn: (table, name, changes) => add({ kind: 'alterColumn', table, name, changes }),
    renameColumn: (table, from, to) => add({ kind: 'renameColumn', table, from, to }),

    addPrimaryKey: (table, primaryKey) => add({ kind: 'addPrimaryKey', table, primaryKey }),
    dropPrimaryKey: (table, name) => add({ kind: 'dropPrimaryKey', table, name }),
    addUnique: (table, unique) => add({ kind: 'addUnique', table, unique }),
    dropUnique: (table, name) => add({ kind: 'dropUnique', table, name }),
    renameConstraint: (table, from, to) => add({ kind: 'renameConstraint', table, from, to }),

    createIndex: (table, index) => add({ kind: 'createIndex', table, index }),
    dropIndex: (table, name) => add({ kind: 'dropIndex', table, name }),
    renameIndex: (table, from, to) => add({ kind: 'renameIndex', table, from, to }),
    addForeignKey: (table, foreignKey) => add({ kind: 'addForeignKey', table, foreignKey }),
    dropForeignKey: (table, name) => add({ kind: 'dropForeignKey', table, name }),
  };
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
  const alter = (table: string) => executor.schema.alterTable(table);

  switch (operation.kind) {
    case 'createTable':
      return compileCreateTable(executor, dialect, operation.name, operation.table);

    case 'dropTable':
      return executor.schema.dropTable(operation.name).compile();

    case 'renameTable':
      return alter(operation.from).renameTo(operation.to).compile();

    case 'addColumn':
      return compileAddColumn(alter(operation.table), dialect, operation.column);

    case 'dropColumn':
      return alter(operation.table).dropColumn(operation.name).compile();

    case 'alterColumn':
      return compileAlterColumn(alter(operation.table), dialect, operation.name, operation.changes);

    case 'renameColumn':
      return alter(operation.table).renameColumn(operation.from, operation.to).compile();

    case 'addPrimaryKey':
      return compileAddPrimaryKey(alter(operation.table), operation.primaryKey);

    case 'addUnique':
      return alter(operation.table)
        .addUniqueConstraint(operation.unique.name, operation.unique.columns)
        .compile();

    case 'dropPrimaryKey':
    case 'dropUnique':
    case 'dropForeignKey':
      return alter(operation.table).dropConstraint(operation.name).compile();

    case 'renameConstraint':
      return alter(operation.table).renameConstraint(operation.from, operation.to).compile();

    case 'createIndex':
      return compileCreateIndex(executor, operation.table, operation.index);

    case 'dropIndex':
      return compileDropIndex(executor, dialect, operation.table, operation.name);

    case 'renameIndex':
      return compileRenameIndex(executor, dialect, operation);

    case 'addForeignKey':
      return compileAddForeignKey(alter(operation.table), operation.foreignKey);
  }
}

function nativeType(dialect: Dialect, column: Pick<MigrationColumn, 'type'>) {
  return sql.raw(dialect.nativeType(column.type));
}

function compileCreateTable(
  executor: Kysely<any>,
  dialect: Dialect,
  name: string,
  table: MigrationTable,
): CompiledQuery {
  let builder = executor.schema.createTable(name);

  for (const column of table.columns) {
    builder = builder.addColumn(column.name, nativeType(dialect, column), (col) =>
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

function compileAddColumn(
  builder: AlterTableBuilder,
  dialect: Dialect,
  column: MigrationColumn,
): CompiledQuery {
  return builder
    .addColumn(column.name, nativeType(dialect, column), (col) => columnModifiers(col, column))
    .compile();
}

/** One statement with an `alter column` clause per change (type, default, not null). */
function compileAlterColumn(
  builder: AlterTableBuilder,
  dialect: Dialect,
  name: string,
  changes: MigrationColumnChanges,
): CompiledQuery {
  const clauses = alterColumnClauses(dialect, changes);

  if (clauses.length === 0) {
    throw new Error(`alterColumn("${name}") has nothing to change.`);
  }

  let altering = builder.alterColumn(name, clauses[0]!);

  for (const clause of clauses.slice(1)) {
    altering = altering.alterColumn(name, clause);
  }

  return altering.compile();
}

type AlterColumnClause = Parameters<AlterTableBuilder['alterColumn']>[1];

function alterColumnClauses(dialect: Dialect, changes: MigrationColumnChanges): AlterColumnClause[] {
  const clauses: AlterColumnClause[] = [];

  if (changes.type) {
    const type = nativeType(dialect, { type: changes.type });

    clauses.push((col) => col.setDataType(type));
  }

  if (changes.dropDefault) clauses.push((col) => col.dropDefault());

  if (changes.default !== undefined) clauses.push((col) => col.setDefault(changes.default));

  if (changes.notNull === true) clauses.push((col) => col.setNotNull());

  if (changes.notNull === false) clauses.push((col) => col.dropNotNull());

  return clauses;
}

function compileAddPrimaryKey(
  builder: AlterTableBuilder,
  primaryKey: MigrationConstraint,
): CompiledQuery {
  return builder.addPrimaryKeyConstraint(primaryKey.name, primaryKey.columns).compile();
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

/** No schema builder for this in Kysely: MySQL renames through the table, the others directly. */
function compileRenameIndex(
  executor: Kysely<any>,
  dialect: Dialect,
  operation: Extract<MigrationOperation, { kind: 'renameIndex' }>,
): CompiledQuery {
  const from = sql.id(operation.from);
  const to = sql.id(operation.to);

  const query =
    dialect.name === 'mysql'
      ? sql`alter table ${sql.table(operation.table)} rename index ${from} to ${to}`
      : sql`alter index ${from} rename to ${to}`;

  return query.compile(executor);
}

function compileAddForeignKey(
  builder: AlterTableBuilder,
  foreignKey: MigrationForeignKey,
): CompiledQuery {
  return builder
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
