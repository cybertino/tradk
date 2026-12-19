import {
  sql,
  type AlterTableBuilder,
  type CompiledQuery,
  type Kysely,
} from 'kysely';
import type { Dialect } from '../dialect.js';
import { isDbGenerated } from '../generatedDefaults.js';
import {
  extensionColumnName,
  extensionConstraintName,
} from '../internal/databaseNames.js';
import { qualifiedRef, type QualifiedName } from '../namespaces.js';
import type {
  MigrationColumn,
  MigrationColumnChanges,
  MigrationConstraint,
  MigrationContext,
  MigrationCopy,
  MigrationDefinition,
  MigrationForeignKey,
  MigrationIndex,
  MigrationTable,
  MigrationUnique,
  CoreTable,
} from '../migration.js';

/**
 * A table of the core that a plugin extends. Operations on it name columns
 * and constraints without the plugin's key.
 */
export interface CoreTableRef {
  coreTable: string;
}

/** The table an operation changes: one of the package's own, by name, or the core's. */
export type MigrationTableRef = string | CoreTableRef;

/** One generic operation a migration performs. */
export type MigrationOperation =
  | { kind: 'createTable'; name: string; table: MigrationTable }
  | { kind: 'dropTable'; name: string }
  | { kind: 'renameTable'; from: string; to: string }
  | { kind: 'addColumn'; table: MigrationTableRef; column: MigrationColumn }
  | { kind: 'dropColumn'; table: MigrationTableRef; name: string }
  | {
      kind: 'alterColumn';
      table: MigrationTableRef;
      name: string;
      changes: MigrationColumnChanges;
    }
  | { kind: 'renameColumn'; table: MigrationTableRef; from: string; to: string }
  | { kind: 'addPrimaryKey'; table: string; primaryKey: MigrationConstraint }
  | { kind: 'dropPrimaryKey'; table: string; name: string }
  | { kind: 'addUnique'; table: MigrationTableRef; unique: MigrationUnique }
  | { kind: 'dropUnique'; table: MigrationTableRef; name: string }
  | {
      kind: 'renameConstraint';
      table: MigrationTableRef;
      from: string;
      to: string;
    }
  | { kind: 'createIndex'; table: string; index: MigrationIndex }
  | { kind: 'dropIndex'; table: string; name: string }
  | { kind: 'renameIndex'; table: string; from: string; to: string }
  | {
      kind: 'addForeignKey';
      table: MigrationTableRef;
      foreignKey: MigrationForeignKey;
    }
  | { kind: 'dropForeignKey'; table: MigrationTableRef; name: string }
  | { kind: 'copyRows'; copy: MigrationCopy };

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

function recordingContext(
  record: (operation: MigrationOperation) => void,
): MigrationContext {
  const add = async (operation: MigrationOperation) => {
    record(operation);
  };

  const columns = (table: MigrationTableRef) => tableRecorder(add, table);

  return {
    createTable: (name, table) => add({ kind: 'createTable', name, table }),
    dropTable: (name) => add({ kind: 'dropTable', name }),
    renameTable: (from, to) => add({ kind: 'renameTable', from, to }),

    addColumn: (table, column) => columns(table).addColumn(column),
    dropColumn: (table, name) => columns(table).dropColumn(name),
    alterColumn: (table, name, changes) =>
      columns(table).alterColumn(name, changes),
    renameColumn: (table, from, to) => columns(table).renameColumn(from, to),

    addPrimaryKey: (table, primaryKey) =>
      add({ kind: 'addPrimaryKey', table, primaryKey }),
    dropPrimaryKey: (table, name) =>
      add({ kind: 'dropPrimaryKey', table, name }),
    addUnique: (table, unique) => columns(table).addUnique(unique),
    dropUnique: (table, name) => columns(table).dropUnique(name),
    renameConstraint: (table, from, to) =>
      columns(table).renameConstraint(from, to),

    createIndex: (table, index) => add({ kind: 'createIndex', table, index }),
    dropIndex: (table, name) => add({ kind: 'dropIndex', table, name }),
    renameIndex: (table, from, to) =>
      add({ kind: 'renameIndex', table, from, to }),
    addForeignKey: (table, foreignKey) =>
      columns(table).addForeignKey(foreignKey),
    dropForeignKey: (table, name) => columns(table).dropForeignKey(name),

    copyRows: (copy) => add({ kind: 'copyRows', copy }),

    coreTable: (name) => columns({ coreTable: name }),
  };
}

/** The operations that work on the package's own tables and on the core's. */
function tableRecorder(
  add: (operation: MigrationOperation) => Promise<void>,
  table: MigrationTableRef,
): CoreTable {
  return {
    addColumn: (column) => add({ kind: 'addColumn', table, column }),
    dropColumn: (name) => add({ kind: 'dropColumn', table, name }),
    alterColumn: (name, changes) =>
      add({ kind: 'alterColumn', table, name, changes }),
    renameColumn: (from, to) => add({ kind: 'renameColumn', table, from, to }),

    addUnique: (unique) => add({ kind: 'addUnique', table, unique }),
    dropUnique: (name) => add({ kind: 'dropUnique', table, name }),
    renameConstraint: (from, to) =>
      add({ kind: 'renameConstraint', table, from, to }),

    addForeignKey: (foreignKey) =>
      add({ kind: 'addForeignKey', table, foreignKey }),
    dropForeignKey: (name) => add({ kind: 'dropForeignKey', table, name }),
  };
}

// ---------------------------------------------------------------------------
// Names in the core's tables
// ---------------------------------------------------------------------------

/** The operation with the names the database has: in the core's tables, they get the plugin's key. */
function withKey(
  operation: MigrationOperation,
  key?: string,
): MigrationOperation {
  if (
    !('table' in operation) ||
    operation.kind === 'createTable' ||
    typeof operation.table === 'string'
  ) {
    return operation;
  }

  if (key === undefined) {
    throw new Error(
      `coreTable("${operation.table.coreTable}"): only a plugin can extend the core's tables.`,
    );
  }

  const column = (name: string) => extensionColumnName(key, name);
  const constraint = (name: string) => extensionConstraintName(key, name);

  const named = <T extends MigrationConstraint>(item: T): T => ({
    ...item,
    name: constraint(item.name),
    columns: item.columns.map(column),
  });

  switch (operation.kind) {
    case 'addColumn':
      return {
        ...operation,
        column: { ...operation.column, name: column(operation.column.name) },
      };

    case 'dropColumn':
    case 'alterColumn':
      return { ...operation, name: column(operation.name) };

    case 'renameColumn':
      return {
        ...operation,
        from: column(operation.from),
        to: column(operation.to),
      };

    case 'addUnique':
      return { ...operation, unique: named(operation.unique) };

    case 'addForeignKey':
      return { ...operation, foreignKey: named(operation.foreignKey) };

    case 'dropUnique':
    case 'dropForeignKey':
      return { ...operation, name: constraint(operation.name) };

    case 'renameConstraint':
      return {
        ...operation,
        from: constraint(operation.from),
        to: constraint(operation.to),
      };

    // The other operations only work on the package's own tables.
    default:
      return operation;
  }
}

// ---------------------------------------------------------------------------
// Native SQL
// ---------------------------------------------------------------------------

/** What compiling an operation needs besides the operation itself. */
export interface CompileContext {
  executor: Kysely<any>;
  dialect: Dialect;
  /** The namespace of the package whose migration this is: its tables and indexes live there. */
  namespace: string;
  /** The core's namespace, for foreign keys to its tables and columns added to them. */
  coreNamespace?: string;
  /** The app's key for the plugin whose migration this is. */
  key?: string;
}

/**
 * The native SQL for an operation, compiled with the database's query
 * engine (Kysely), the dialect's native column types, and the package's
 * namespace (migrations use plain names; they're qualified here).
 */
export function compileOperation(
  context: CompileContext,
  recorded: MigrationOperation,
): CompiledQuery {
  const operation = withKey(recorded, context.key);
  const { executor, dialect } = context;
  const alter = (table: MigrationTableRef) =>
    executor.schema.alterTable(alteredTable(context, table));

  switch (operation.kind) {
    case 'createTable':
      return compileCreateTable(context, operation.name, operation.table);

    case 'dropTable':
      return executor.schema
        .dropTable(tableRef(context, operation.name))
        .compile();

    case 'renameTable':
      return alter(operation.from)
        .renameTo(qualify(context, operation.to).name)
        .compile();

    case 'addColumn':
      return compileAddColumn(
        alter(operation.table),
        dialect,
        operation.column,
      );

    case 'dropColumn':
      return alter(operation.table).dropColumn(operation.name).compile();

    case 'alterColumn':
      return compileAlterColumn(
        alter(operation.table),
        dialect,
        operation.name,
        operation.changes,
      );

    case 'renameColumn':
      return alter(operation.table)
        .renameColumn(operation.from, operation.to)
        .compile();

    case 'addPrimaryKey':
      return compileAddPrimaryKey(alter(operation.table), operation.primaryKey);

    case 'addUnique':
      return compileAddUnique(alter(operation.table), operation.unique);

    case 'dropPrimaryKey':
    case 'dropUnique':
    case 'dropForeignKey':
      return alter(operation.table).dropConstraint(operation.name).compile();

    case 'renameConstraint':
      return alter(operation.table)
        .renameConstraint(operation.from, operation.to)
        .compile();

    case 'createIndex':
      return compileCreateIndex(context, operation.table, operation.index);

    case 'dropIndex':
      return compileDropIndex(context, operation.table, operation.name);

    case 'renameIndex':
      return compileRenameIndex(context, operation);

    case 'addForeignKey':
      return compileAddForeignKey(
        context,
        alter(operation.table),
        operation.foreignKey,
      );

    case 'copyRows':
      return compileCopyRows(context, operation.copy);
  }
}

// ---------------------------------------------------------------------------
// Names
// ---------------------------------------------------------------------------

/** A table or index name of the package, as the dialect stores it. */
function qualify(
  context: CompileContext,
  name: string,
  namespace = context.namespace,
): QualifiedName {
  return context.dialect.qualify(namespace, name);
}

/** `schema.table` (or the prefixed name), for Kysely's table arguments. */
function tableRef(
  context: CompileContext,
  name: string,
  namespace = context.namespace,
): string {
  return qualifiedRef(qualify(context, name, namespace));
}

/** The table an operation alters: the package's own, or the core's in the core's namespace. */
function alteredTable(
  context: CompileContext,
  table: MigrationTableRef,
): string {
  if (typeof table === 'string') {
    return tableRef(context, table);
  }

  return tableRef(context, table.coreTable, coreNamespace(context));
}

function coreNamespace(context: CompileContext): string {
  if (context.coreNamespace === undefined) {
    throw new Error(
      'A migration uses a table of the core, but the core has no migrations.',
    );
  }

  return context.coreNamespace;
}

/** The schema builder, in the index's schema if it has one. */
function indexSchema(context: CompileContext, index: QualifiedName) {
  return index.schema
    ? context.executor.schema.withSchema(index.schema)
    : context.executor.schema;
}

// ---------------------------------------------------------------------------
// Tables and columns
// ---------------------------------------------------------------------------

function nativeType(dialect: Dialect, column: Pick<MigrationColumn, 'type'>) {
  return sql.raw(dialect.nativeType(column.type));
}

function compileCreateTable(
  context: CompileContext,
  name: string,
  table: MigrationTable,
): CompiledQuery {
  const { dialect } = context;
  let builder = context.executor.schema.createTable(tableRef(context, name));

  for (const column of table.columns) {
    builder = builder.addColumn(
      column.name,
      nativeType(dialect, column),
      (col) => columnModifiers(col, dialect, column),
    );
  }

  if (table.primaryKey) {
    builder = builder.addPrimaryKeyConstraint(
      table.primaryKey.name,
      table.primaryKey.columns as never,
    );
  }

  for (const unique of table.unique ?? []) {
    builder = builder.addUniqueConstraint(
      unique.name,
      unique.columns as never,
      (constraint) => uniqueModifiers(constraint, unique),
    );
  }

  return builder.compile();
}

/** `not null` and `default`, on Kysely's column definition builder. */
function columnModifiers<
  T extends { notNull(): T; defaultTo(value: unknown): T },
>(builder: T, dialect: Dialect, column: MigrationColumn): T {
  let result = builder;

  if (column.notNull) result = result.notNull();

  if (column.default !== undefined)
    result = result.defaultTo(defaultValue(dialect, column.default));

  return result;
}

/** A literal as it is; a generated default (`{ generate: 'uuid' }`) as the dialect's SQL. */
function defaultValue(
  dialect: Dialect,
  value: NonNullable<MigrationColumn['default']> | null,
) {
  return isDbGenerated(value)
    ? sql.raw(dialect.generatedDefault(value.generate))
    : value;
}

function compileAddColumn(
  builder: AlterTableBuilder,
  dialect: Dialect,
  column: MigrationColumn,
): CompiledQuery {
  return builder
    .addColumn(column.name, nativeType(dialect, column), (col) =>
      columnModifiers(col, dialect, column),
    )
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

function alterColumnClauses(
  dialect: Dialect,
  changes: MigrationColumnChanges,
): AlterColumnClause[] {
  const clauses: AlterColumnClause[] = [];

  if (changes.type) {
    const type = nativeType(dialect, { type: changes.type });

    clauses.push((col) => col.setDataType(type));
  }

  if (changes.dropDefault) clauses.push((col) => col.dropDefault());

  if (changes.default !== undefined) {
    const value = defaultValue(dialect, changes.default);

    clauses.push((col) => col.setDefault(value));
  }

  if (changes.notNull === true) clauses.push((col) => col.setNotNull());

  if (changes.notNull === false) clauses.push((col) => col.dropNotNull());

  return clauses;
}

// ---------------------------------------------------------------------------
// Constraints and indexes
// ---------------------------------------------------------------------------

function compileAddPrimaryKey(
  builder: AlterTableBuilder,
  primaryKey: MigrationConstraint,
): CompiledQuery {
  return builder
    .addPrimaryKeyConstraint(primaryKey.name, primaryKey.columns)
    .compile();
}

function compileAddUnique(
  builder: AlterTableBuilder,
  unique: MigrationUnique,
): CompiledQuery {
  return builder
    .addUniqueConstraint(unique.name, unique.columns, (constraint) =>
      uniqueModifiers(constraint, unique),
    )
    .compile();
}

/** `nulls not distinct`, on Kysely's constraint builder. */
function uniqueModifiers<T extends { nullsNotDistinct(): T }>(
  builder: T,
  { nullsNotDistinct }: MigrationUnique,
): T {
  return nullsNotDistinct ? builder.nullsNotDistinct() : builder;
}

/** The index is created in its table's schema, so only its (possibly prefixed) name is given. */
function compileCreateIndex(
  context: CompileContext,
  table: string,
  index: MigrationIndex,
): CompiledQuery {
  const builder = context.executor.schema
    .createIndex(qualify(context, index.name).name)
    .on(tableRef(context, table))
    .columns(index.columns);

  return (index.unique ? builder.unique() : builder).compile();
}

/** MySQL needs the table to drop an index; Postgres and SQLite don't accept it. */
function compileDropIndex(
  context: CompileContext,
  table: string,
  name: string,
): CompiledQuery {
  const index = qualify(context, name);
  const builder = indexSchema(context, index).dropIndex(index.name);

  return (
    context.dialect.name === 'mysql'
      ? builder.on(tableRef(context, table))
      : builder
  ).compile();
}

/** No schema builder for this in Kysely: MySQL renames through the table, the others directly. */
function compileRenameIndex(
  context: CompileContext,
  operation: Extract<MigrationOperation, { kind: 'renameIndex' }>,
): CompiledQuery {
  const from = qualify(context, operation.from);
  const to = sql.id(qualify(context, operation.to).name);

  const query =
    context.dialect.name === 'mysql'
      ? sql`alter table ${sql.table(tableRef(context, operation.table))} rename index ${sql.id(from.name)} to ${to}`
      : sql`alter index ${sql.id(...(from.schema ? [from.schema, from.name] : [from.name]))} rename to ${to}`;

  return query.compile(context.executor);
}

/** A foreign key to the core's table uses the core's namespace. */
function compileAddForeignKey(
  context: CompileContext,
  builder: AlterTableBuilder,
  foreignKey: MigrationForeignKey,
): CompiledQuery {
  const { core, table, columns } = foreignKey.references;
  const namespace = core ? coreNamespace(context) : context.namespace;

  return builder
    .addForeignKeyConstraint(
      foreignKey.name,
      foreignKey.columns,
      tableRef(context, table, namespace),
      columns,
      (fk) => {
        let result = fk;

        if (foreignKey.onDelete) result = result.onDelete(foreignKey.onDelete);

        if (foreignKey.onUpdate) result = result.onUpdate(foreignKey.onUpdate);

        return result;
      },
    )
    .compile();
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/** `insert into ... select ...`, so the rows never leave the database. */
function compileCopyRows(
  context: CompileContext,
  { from, to, columns, where }: MigrationCopy,
): CompiledQuery {
  const table = (name: string) => sql.table(tableRef(context, name));
  const refs = (names: string[]) =>
    sql.join(names.map((name) => sql.ref(name)));

  const copy = sql`insert into ${table(to)} (${refs(Object.keys(columns))}) select ${refs(Object.values(columns))} from ${table(from)}`;

  if (!where) {
    return copy.compile(context.executor);
  }

  const operator = sql.raw(where.not ? 'not in' : 'in');
  const values = sql`select ${sql.ref(where.in.column)} from ${table(where.in.table)}`;

  return sql`${copy} where ${sql.ref(where.column)} ${operator} (${values})`.compile(
    context.executor,
  );
}
