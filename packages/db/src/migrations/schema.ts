import type {
  Migration,
  MigrationColumn,
  MigrationColumnChanges,
  MigrationConstraint,
  MigrationForeignKey,
  MigrationIndex,
} from '../migration.js';
import { recordOperations, type MigrationOperation } from './operations.js';

/** A table as migrations build it (database names). */
export interface SchemaTable {
  name: string;
  columns: MigrationColumn[];
  primaryKey?: MigrationConstraint;
  unique: MigrationConstraint[];
  indexes: MigrationIndex[];
  foreignKeys: MigrationForeignKey[];
}

/** Tables by name. */
export type Schema = Map<string, SchemaTable>;

/**
 * The schema a module's migrations build, without a database: each
 * migration's `up` is recorded and its operations applied in order.
 * `tradk module migration generate` compares it with the module's tables.
 */
export async function replayMigrations(migrations: readonly Migration[]): Promise<Schema> {
  const schema: Schema = new Map();

  for (const migration of migrations) {
    const operations = await recordOperations(migration.up.bind(migration));

    try {
      for (const operation of operations) applyOperation(schema, operation);
    } catch (error) {
      throw new Error(`Migration ${migration.id}: ${(error as Error).message}`);
    }
  }

  return schema;
}

/**
 * Applies one operation to the schema, as the database would. The operation
 * is copied first, so the schema never shares objects with the migration.
 */
export function applyOperation(schema: Schema, original: MigrationOperation): void {
  const operation = structuredClone(original);

  switch (operation.kind) {
    case 'createTable':
      return createTable(schema, operation);

    case 'dropTable':
      return dropTable(schema, operation.name);

    case 'renameTable':
      return renameTable(schema, operation.from, operation.to);

    case 'addColumn':
      return addColumn(tableOf(schema, operation.table, operation.kind), operation.column);

    case 'dropColumn':
      return dropColumn(tableOf(schema, operation.table, operation.kind), operation.name);

    case 'alterColumn':
      return alterColumn(tableOf(schema, operation.table, operation.kind), operation.name, operation.changes);

    case 'renameColumn':
      return renameColumn(schema, operation.table, operation.from, operation.to);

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

function applyConstraintOperation(schema: Schema, operation: ConstraintOperation): void {
  const table = tableOf(schema, operation.table, operation.kind);

  switch (operation.kind) {
    case 'addPrimaryKey':
      return addPrimaryKey(table, operation.primaryKey);

    case 'dropPrimaryKey':
      return dropPrimaryKey(table, operation.name);

    case 'addUnique':
      return addNamed(table, table.unique, operation.unique, 'unique constraint');

    case 'dropUnique':
      return dropNamed(table, table.unique, operation.name, 'unique constraint');

    case 'renameConstraint':
      return renameConstraint(table, operation.from, operation.to);

    case 'createIndex':
      return addNamed(table, table.indexes, operation.index, 'index');

    case 'dropIndex':
      return dropNamed(table, table.indexes, operation.name, 'index');

    case 'renameIndex':
      return renameIndex(table, operation.from, operation.to);

    case 'addForeignKey':
      return addNamed(table, table.foreignKeys, operation.foreignKey, 'foreign key');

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

  if (schema.has(to)) throw new Error(`renameTable: table "${to}" already exists.`);

  schema.delete(from);
  schema.set(to, { ...table, name: to });

  for (const other of schema.values()) {
    for (const foreignKey of other.foreignKeys) {
      if (ownTable(foreignKey, from)) foreignKey.references.table = to;
    }
  }
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

function addColumn(table: SchemaTable, column: MigrationColumn): void {
  if (findColumn(table, column.name)) {
    throw new Error(`addColumn: "${table.name}.${column.name}" already exists.`);
  }

  table.columns.push(column);
}

/** Like the database: indexes and constraints on the column go with it. */
function dropColumn(table: SchemaTable, name: string): void {
  columnOf(table, name, 'dropColumn');

  const usesColumn = (constraint: MigrationConstraint) => constraint.columns.includes(name);

  table.columns = table.columns.filter((column) => column.name !== name);
  table.unique = table.unique.filter((unique) => !usesColumn(unique));
  table.indexes = table.indexes.filter((index) => !usesColumn(index));
  table.foreignKeys = table.foreignKeys.filter((foreignKey) => !usesColumn(foreignKey));

  if (table.primaryKey && usesColumn(table.primaryKey)) table.primaryKey = undefined;
}

function alterColumn(table: SchemaTable, name: string, changes: MigrationColumnChanges): void {
  const column = columnOf(table, name, 'alterColumn');

  if (changes.type) column.type = changes.type;

  if (changes.notNull !== undefined) column.notNull = changes.notNull || undefined;

  if (changes.dropDefault) delete column.default;

  if (changes.default !== undefined) column.default = changes.default;
}

/** Renames the column everywhere it's used, including other tables' foreign keys. */
function renameColumn(schema: Schema, tableName: string, from: string, to: string): void {
  const table = tableOf(schema, tableName, 'renameColumn');
  const rename = (columns: string[]) => columns.map((column) => (column === from ? to : column));

  if (findColumn(table, to)) {
    throw new Error(`renameColumn: "${tableName}.${to}" already exists.`);
  }

  columnOf(table, from, 'renameColumn').name = to;

  for (const constraint of [table.primaryKey, ...table.unique, ...table.indexes, ...table.foreignKeys]) {
    if (constraint) constraint.columns = rename(constraint.columns);
  }

  for (const other of schema.values()) {
    for (const foreignKey of other.foreignKeys) {
      if (ownTable(foreignKey, tableName)) {
        foreignKey.references.columns = rename(foreignKey.references.columns);
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Constraints and indexes
// ---------------------------------------------------------------------------

function addPrimaryKey(table: SchemaTable, primaryKey: MigrationConstraint): void {
  if (table.primaryKey) {
    throw new Error(`addPrimaryKey: "${table.name}" already has a primary key.`);
  }

  table.primaryKey = primaryKey;
}

function dropPrimaryKey(table: SchemaTable, name: string): void {
  if (table.primaryKey?.name !== name) {
    throw new Error(`dropPrimaryKey: "${table.name}" has no primary key "${name}".`);
  }

  table.primaryKey = undefined;
}

function addNamed<T extends { name: string }>(
  table: SchemaTable,
  list: T[],
  item: T,
  what: string,
): void {
  if (list.some((existing) => existing.name === item.name)) {
    throw new Error(`"${table.name}" already has the ${what} "${item.name}".`);
  }

  list.push(item);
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

  if (!constraint) throw new Error(`renameConstraint: "${table.name}" has no constraint "${from}".`);

  constraint.name = to;
}

function renameIndex(table: SchemaTable, from: string, to: string): void {
  const index = table.indexes.find((item) => item.name === from);

  if (!index) throw new Error(`renameIndex: "${table.name}" has no index "${from}".`);

  index.name = to;
}

// ---------------------------------------------------------------------------
// Lookups
// ---------------------------------------------------------------------------

/** A foreign key to the module's own table `name` (not to another module's table of that name). */
function ownTable(foreignKey: MigrationForeignKey, name: string): boolean {
  return foreignKey.references.table === name && foreignKey.references.module === undefined;
}

function tableOf(schema: Schema, name: string, operation: string): SchemaTable {
  const table = schema.get(name);

  if (!table) throw new Error(`${operation}: table "${name}" doesn't exist.`);

  return table;
}

function findColumn(table: SchemaTable, name: string): MigrationColumn | undefined {
  return table.columns.find((column) => column.name === name);
}

function columnOf(table: SchemaTable, name: string, operation: string): MigrationColumn {
  const column = findColumn(table, name);

  if (!column) throw new Error(`${operation}: column "${table.name}.${name}" doesn't exist.`);

  return column;
}
