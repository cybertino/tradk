import type {
  Migration,
  MigrationColumn,
  MigrationColumnChanges,
  MigrationConstraint,
  MigrationCopy,
  MigrationForeignKey,
  MigrationIndex,
  MigrationUnique,
} from '../migration.js';
import { followForeignKey, type CoreRename } from './coreRenames.js';
import {
  recordOperations,
  type MigrationOperation,
  type MigrationTableRef,
} from './operations.js';

/** A table as migrations build it (database names). */
export interface SchemaTable {
  /** Its key in the schema: the table name, or `core/<name>` with `coreTable`. */
  name: string;
  /**
   * Set when it's a table of the core: its name. Then this is only what the
   * plugin added to it, named without the plugin's key.
   */
  coreTable?: string;
  columns: MigrationColumn[];
  primaryKey?: MigrationConstraint;
  unique: MigrationUnique[];
  indexes: MigrationIndex[];
  foreignKeys: MigrationForeignKey[];
}

/** Tables by name. */
export type Schema = Map<string, SchemaTable>;

/**
 * The schema a package's migrations build, without a database: each
 * migration's `up` is recorded and its operations applied in order.
 * `tradk migration generate` compares it with the package's tables.
 */
export async function replayMigrations(
  migrations: readonly Migration[],
): Promise<Schema> {
  const schema: Schema = new Map();

  for (const migration of migrations) {
    await replayMigration(schema, migration);
  }

  return schema;
}

export async function replayMigration(
  schema: Schema,
  migration: Migration,
): Promise<void> {
  const operations = await recordOperations(migration.up.bind(migration));

  try {
    for (const operation of operations) applyOperation(schema, operation);
  } catch (error) {
    throw new Error(`Migration ${migration.id}: ${(error as Error).message}`);
  }
}

/**
 * Applies one operation to the schema, as the database would. The operation
 * is copied first, so the schema never shares objects with the migration.
 */
export function applyOperation(
  schema: Schema,
  original: MigrationOperation,
): void {
  const operation = structuredClone(original);

  switch (operation.kind) {
    case 'createTable':
      return createTable(schema, operation);

    case 'dropTable':
      return dropTable(schema, operation.name);

    case 'renameTable':
      return renameTable(schema, operation.from, operation.to);

    case 'addColumn':
      return addColumn(
        tableOf(schema, operation.table, operation.kind),
        operation.column,
      );

    case 'dropColumn':
      return dropColumn(
        tableOf(schema, operation.table, operation.kind),
        operation.name,
      );

    case 'alterColumn':
      return alterColumn(
        tableOf(schema, operation.table, operation.kind),
        operation.name,
        operation.changes,
      );

    case 'renameColumn':
      return renameColumn(
        schema,
        operation.table,
        operation.from,
        operation.to,
      );

    case 'copyRows':
      return checkCopy(schema, operation.copy);

    default:
      return applyConstraintOperation(schema, operation);
  }
}

/** Operations on a table's primary key, unique constraints, indexes and foreign keys. */
type ConstraintOperation = Extract<
  MigrationOperation,
  {
    kind:
      | 'addPrimaryKey'
      | 'dropPrimaryKey'
      | 'addUnique'
      | 'dropUnique'
      | 'renameConstraint'
      | 'renameIndex'
      | 'createIndex'
      | 'dropIndex'
      | 'addForeignKey'
      | 'dropForeignKey';
  }
>;

function applyConstraintOperation(
  schema: Schema,
  operation: ConstraintOperation,
): void {
  const table = tableOf(schema, operation.table, operation.kind);

  switch (operation.kind) {
    case 'addPrimaryKey':
      return addPrimaryKey(table, operation.primaryKey);

    case 'dropPrimaryKey':
      return dropPrimaryKey(table, operation.name);

    case 'addUnique':
      return addNamed(
        table,
        table.unique,
        operation.unique,
        'unique constraint',
      );

    case 'dropUnique':
      return dropNamed(
        table,
        table.unique,
        operation.name,
        'unique constraint',
      );

    case 'renameConstraint':
      return renameConstraint(table, operation.from, operation.to);

    case 'createIndex':
      return addNamed(table, table.indexes, operation.index, 'index');

    case 'dropIndex':
      return dropNamed(table, table.indexes, operation.name, 'index');

    case 'renameIndex':
      return renameIndex(table, operation.from, operation.to);

    case 'addForeignKey':
      return addNamed(
        table,
        table.foreignKeys,
        operation.foreignKey,
        'foreign key',
      );

    case 'dropForeignKey':
      return dropNamed(table, table.foreignKeys, operation.name, 'foreign key');
  }
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

function createTable(
  schema: Schema,
  operation: Extract<MigrationOperation, { kind: 'createTable' }>,
): void {
  if (schema.has(operation.name)) {
    throw new Error(`createTable: table "${operation.name}" already exists.`);
  }

  schema.set(operation.name, {
    name: operation.name,
    columns: operation.table.columns,
    primaryKey: operation.table.primaryKey,
    unique: operation.table.unique ?? [],
    indexes: [],
    foreignKeys: [],
  });
}

function dropTable(schema: Schema, name: string): void {
  tableOf(schema, name, 'dropTable');

  schema.delete(name);
}

function renameTable(schema: Schema, from: string, to: string): void {
  const table = tableOf(schema, from, 'renameTable');

  if (schema.has(to))
    throw new Error(`renameTable: table "${to}" already exists.`);

  schema.delete(from);
  schema.set(to, { ...table, name: to });

  for (const other of schema.values()) {
    for (const foreignKey of other.foreignKeys) {
      if (pointsTo(foreignKey, table)) foreignKey.references.table = to;
    }
  }
}

// ---------------------------------------------------------------------------
// The core's own changes
// ---------------------------------------------------------------------------

/**
 * What one of the core's operations does to a plugin's schema: what the
 * plugin added to a table, and its foreign keys, follow the core's renames,
 * and go away with a dropped table.
 */
export function applyCoreOperation(
  schema: Schema,
  operation: MigrationOperation,
): void {
  switch (operation.kind) {
    case 'renameTable':
      moveCoreTable(schema, operation.from, operation.to);

      return renameReferences(schema, operation);

    case 'renameColumn':
      return renameReferences(schema, operation);

    case 'dropTable':
      schema.delete(coreSchemaTable(operation.name).name);
  }
}

function moveCoreTable(schema: Schema, from: string, to: string): void {
  const table = schema.get(coreSchemaTable(from).name);

  if (!table) return;

  const { name, coreTable } = coreSchemaTable(to);

  schema.delete(table.name);
  schema.set(name, { ...table, name, coreTable });
}

function renameReferences(schema: Schema, rename: CoreRename): void {
  for (const table of schema.values()) {
    table.foreignKeys = table.foreignKeys.map((foreignKey) =>
      followForeignKey(foreignKey, [rename]),
    );
  }
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

function addColumn(table: SchemaTable, column: MigrationColumn): void {
  if (findColumn(table, column.name)) {
    throw new Error(
      `addColumn: "${table.name}.${column.name}" already exists.`,
    );
  }

  table.columns.push(column);
}

/** Like the database: indexes and constraints on the column go with it. */
function dropColumn(table: SchemaTable, name: string): void {
  columnOf(table, name, 'dropColumn');

  const usesColumn = (constraint: MigrationConstraint) =>
    constraint.columns.includes(name);

  table.columns = table.columns.filter((column) => column.name !== name);
  table.unique = table.unique.filter((unique) => !usesColumn(unique));
  table.indexes = table.indexes.filter((index) => !usesColumn(index));
  table.foreignKeys = table.foreignKeys.filter(
    (foreignKey) => !usesColumn(foreignKey),
  );

  if (table.primaryKey && usesColumn(table.primaryKey))
    table.primaryKey = undefined;
}

function alterColumn(
  table: SchemaTable,
  name: string,
  changes: MigrationColumnChanges,
): void {
  const column = columnOf(table, name, 'alterColumn');

  if (changes.type) column.type = changes.type;

  if (changes.notNull !== undefined)
    column.notNull = changes.notNull || undefined;

  if (changes.dropDefault) delete column.default;

  if (changes.default !== undefined) column.default = changes.default;
}

/** Renames the column everywhere it's used, including other tables' foreign keys. */
function renameColumn(
  schema: Schema,
  ref: MigrationTableRef,
  from: string,
  to: string,
): void {
  const table = tableOf(schema, ref, 'renameColumn');
  const rename = (columns: string[]) =>
    columns.map((column) => (column === from ? to : column));

  if (findColumn(table, to)) {
    throw new Error(`renameColumn: "${table.name}.${to}" already exists.`);
  }

  columnOf(table, from, 'renameColumn').name = to;

  for (const constraint of [
    table.primaryKey,
    ...table.unique,
    ...table.indexes,
    ...table.foreignKeys,
  ]) {
    if (constraint) constraint.columns = rename(constraint.columns);
  }

  for (const other of schema.values()) {
    for (const foreignKey of other.foreignKeys) {
      if (pointsTo(foreignKey, table)) {
        foreignKey.references.columns = rename(foreignKey.references.columns);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Constraints and indexes
// ---------------------------------------------------------------------------

function addPrimaryKey(
  table: SchemaTable,
  primaryKey: MigrationConstraint,
): void {
  if (table.primaryKey) {
    throw new Error(
      `addPrimaryKey: "${table.name}" already has a primary key.`,
    );
  }

  table.primaryKey = primaryKey;
}

function dropPrimaryKey(table: SchemaTable, name: string): void {
  if (table.primaryKey?.name !== name) {
    throw new Error(
      `dropPrimaryKey: "${table.name}" has no primary key "${name}".`,
    );
  }

  table.primaryKey = undefined;
}

function addNamed<T extends MigrationConstraint>(
  table: SchemaTable,
  list: T[],
  item: T,
  what: string,
): void {
  checkOwnColumns(table, item);

  if (list.some((existing) => existing.name === item.name)) {
    throw new Error(`"${table.name}" already has the ${what} "${item.name}".`);
  }

  list.push(item);
}

/** In the core's tables, constraints are only for the columns the plugin added. */
function checkOwnColumns(
  table: SchemaTable,
  constraint: MigrationConstraint,
): void {
  if (!table.coreTable) return;

  for (const name of constraint.columns) {
    columnOf(table, name, constraint.name);
  }
}

function dropNamed<T extends { name: string }>(
  table: SchemaTable,
  list: T[],
  name: string,
  what: string,
): void {
  const index = list.findIndex((item) => item.name === name);

  if (index < 0) throw new Error(`"${table.name}" has no ${what} "${name}".`);

  list.splice(index, 1);
}

/** The primary key, unique constraint or foreign key named `from`. */
function renameConstraint(table: SchemaTable, from: string, to: string): void {
  const constraints = [table.primaryKey, ...table.unique, ...table.foreignKeys];
  const constraint = constraints.find((item) => item?.name === from);

  if (!constraint)
    throw new Error(
      `renameConstraint: "${table.name}" has no constraint "${from}".`,
    );

  constraint.name = to;
}

function renameIndex(table: SchemaTable, from: string, to: string): void {
  const index = table.indexes.find((item) => item.name === from);

  if (!index)
    throw new Error(`renameIndex: "${table.name}" has no index "${from}".`);

  index.name = to;
}

// ---------------------------------------------------------------------------
// Rows
// ---------------------------------------------------------------------------

/** Copying rows doesn't change the schema, but its tables and columns have to exist. */
function checkCopy(
  schema: Schema,
  { from, to, columns, where }: MigrationCopy,
): void {
  const check = (table: string, names: string[]) => {
    const found = tableOf(schema, table, 'copyRows');

    for (const name of names) columnOf(found, name, 'copyRows');
  };

  check(from, Object.values(columns));
  check(to, Object.keys(columns));

  if (where) {
    check(from, [where.column]);
    check(where.in.table, [where.in.column]);
  }
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

/** Whether a foreign key references `table` (and not one of the core's with the same name). */
function pointsTo(
  foreignKey: MigrationForeignKey,
  table: SchemaTable,
): boolean {
  const { core = false, table: name } = foreignKey.references;

  return (
    name === (table.coreTable ?? table.name) &&
    core === (table.coreTable !== undefined)
  );
}

function tableOf(
  schema: Schema,
  ref: MigrationTableRef,
  operation: string,
): SchemaTable {
  if (typeof ref !== 'string') {
    return coreTableOf(schema, ref.coreTable);
  }

  const table = schema.get(ref);

  if (!table) throw new Error(`${operation}: table "${ref}" doesn't exist.`);

  return table;
}

/** A table of the core: the core's migrations create it, so here it starts out empty. */
function coreTableOf(schema: Schema, name: string): SchemaTable {
  const empty = coreSchemaTable(name);
  const table = schema.get(empty.name) ?? empty;

  schema.set(table.name, table);

  return table;
}

/** What a plugin added to a table of the core, before it added anything. */
export function coreSchemaTable(name: string): SchemaTable {
  return {
    name: `core/${name}`,
    coreTable: name,
    columns: [],
    unique: [],
    indexes: [],
    foreignKeys: [],
  };
}

function findColumn(
  table: SchemaTable,
  name: string,
): MigrationColumn | undefined {
  return table.columns.find((column) => column.name === name);
}

function columnOf(
  table: SchemaTable,
  name: string,
  operation: string,
): MigrationColumn {
  const column = findColumn(table, name);

  if (!column && table.coreTable) {
    throw new Error(
      `${operation}: this plugin's migrations didn't add "${name}" to "${table.name}".`,
    );
  }

  if (!column)
    throw new Error(
      `${operation}: column "${table.name}.${name}" doesn't exist.`,
    );

  return column;
}
