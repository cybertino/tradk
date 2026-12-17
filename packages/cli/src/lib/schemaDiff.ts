import type {
  MigrationColumn,
  MigrationColumnChanges,
  MigrationConstraint,
  MigrationOperation,
  MigrationTableRef,
  Schema,
  SchemaTable,
} from '@tradk/db';
import { NO_RENAMES, type Renames } from './renames.js';
import { tsLiteral } from './tsLiteral.js';

type DbLibrary = typeof import('@tradk/db');

/** One step of a migration: code for `up`, and the code that undoes it in `down`. */
export interface SchemaChange {
  /** For people, e.g. `customers: add column phone`. */
  description: string;
  up: string;
  down: string;
  /** Removes or changes something other packages may rely on. */
  breaking?: boolean;
}

/** A table in both schemas. */
interface TablePair {
  from: SchemaTable;
  to: SchemaTable;
}

/** Named things of a table that are compared by name: unique constraints, indexes, foreign keys. */
type NamedList = 'unique' | 'indexes' | 'foreignKeys';

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * The changes that turn `current` (what the migrations build) into `desired`
 * (what the table classes describe), in an order the database accepts:
 *
 * 1. rename tables and columns (`renames`, as answered in `generate`), then
 *    constraints and indexes that only differ by name;
 * 2. drop foreign keys, indexes and constraints that go away or change;
 * 3. drop tables that go away;
 * 4. create tables, add and alter columns;
 * 5. drop columns;
 * 6. add primary keys, constraints, indexes and foreign keys.
 *
 * Without `renames`, a renamed table or column is a drop and an add.
 */
export function diffSchemas(
  db: DbLibrary,
  current: Schema,
  desired: Schema,
  renames: Renames = NO_RENAMES,
): { changes: SchemaChange[]; notes: string[] } {
  const renamed = structuredClone(current);
  const renameChanges = renameStep(db, renamed, desired, renames);
  const diff = diffRenamed(renamed, desired);

  return { changes: [...renameChanges, ...diff.changes], notes: diff.notes };
}

/** Steps 2–6, on a schema whose renames are already applied. */
function diffRenamed(
  current: Schema,
  desired: Schema,
): { changes: SchemaChange[]; notes: string[] } {
  const removed = [...current.values()].filter(
    (table) => !desired.has(table.name),
  );
  const added = [...desired.values()].filter(
    (table) => !current.has(table.name),
  );
  const kept = keptTables(current, desired);
  const notes: string[] = [];

  const changes = [
    ...removed.flatMap((table) =>
      dropNamedChanges(droppedTable(table), OWN_DROP_ORDER),
    ),
    ...kept.flatMap((pair) => dropNamedChanges(pair, DROP_ORDER)),
    ...kept.flatMap(dropPrimaryKeyChanges),
    ...removed.map(dropTableChange),
    ...added.map(createTableChange),
    ...kept.flatMap((pair) => columnChanges(pair, notes)),
    ...kept.flatMap(dropColumnChanges),
    ...kept.flatMap(addPrimaryKeyChanges),
    ...added.flatMap((table) =>
      addNamedChanges(createdTable(table), OWN_ADD_ORDER),
    ),
    ...kept.flatMap((pair) => addNamedChanges(pair, ADD_ORDER)),
  ];

  return { changes, notes };
}

// ---------------------------------------------------------------------------
// Renames
// ---------------------------------------------------------------------------

/** A rename, with the operation that applies it to the schema. */
type RenameChange = SchemaChange & { operation: MigrationOperation };

/** Renames tables, columns, then constraints and indexes in `schema`, and returns the changes. */
function renameStep(
  db: DbLibrary,
  schema: Schema,
  desired: Schema,
  renames: Renames,
): SchemaChange[] {
  const apply = (change: RenameChange): SchemaChange => {
    db.applyOperation(schema, change.operation);

    const { operation: _, ...rest } = change;

    return rest;
  };

  const tables = renames.tables.map((rename) =>
    apply(renameTableChange(rename)),
  );
  const columns = renames.columns.map((rename) =>
    apply(renameColumnChange(schema.get(rename.table)!, rename)),
  );
  const constraints = keptTables(schema, desired)
    .flatMap(constraintRenames)
    .map(apply);

  return [...tables, ...columns, ...constraints];
}

function renameTableChange({
  from,
  to,
}: Renames['tables'][number]): RenameChange {
  return {
    description: `${to}: rename table from ${from}`,
    up: call('renameTable', from, to),
    down: call('renameTable', to, from),
    breaking: true,
    operation: { kind: 'renameTable', from, to },
  };
}

function renameColumnChange(
  table: SchemaTable,
  { from, to }: Renames['columns'][number],
): RenameChange {
  const ref = tableRef(table);

  return {
    description: `${table.name}: rename column ${from} to ${to}`,
    up: call('renameColumn', ref, from, to),
    down: call('renameColumn', ref, to, from),
    breaking: true,
    operation: { kind: 'renameColumn', table: ref, from, to },
  };
}

/**
 * Constraints and indexes that only differ by name (e.g. `customers_pkey`
 * after `customers` is renamed to `clients`): renamed, not dropped and added.
 */
function constraintRenames({ from, to }: TablePair): RenameChange[] {
  const keys = (table: SchemaTable) =>
    table.primaryKey ? [table.primaryKey] : [];

  return [
    ...namedRenames(to, keys(from), keys(to), 'renameConstraint'),
    ...namedRenames(to, from.unique, to.unique, 'renameConstraint'),
    ...namedRenames(to, from.foreignKeys, to.foreignKeys, 'renameConstraint'),
    ...namedRenames(to, from.indexes, to.indexes, 'renameIndex'),
  ];
}

function namedRenames(
  table: SchemaTable,
  before: MigrationConstraint[],
  after: MigrationConstraint[],
  kind: 'renameConstraint' | 'renameIndex',
): RenameChange[] {
  const renames: RenameChange[] = [];
  const ref = tableRef(table);
  const named = (list: MigrationConstraint[], name: string) =>
    list.some((item) => item.name === name);

  for (const item of before) {
    if (named(after, item.name)) continue;

    const match = after.find(
      (other) => !named(before, other.name) && sameExceptName(item, other),
    );

    if (!match) continue;

    renames.push({
      description: `${table.name}: rename ${kind === 'renameIndex' ? 'index' : 'constraint'} ${item.name} to ${match.name}`,
      up: call(kind, ref, item.name, match.name),
      down: call(kind, ref, match.name, item.name),
      operation: {
        kind,
        table: ref,
        from: item.name,
        to: match.name,
      } as MigrationOperation,
    });
  }

  return renames;
}

function sameExceptName(
  a: MigrationConstraint,
  b: MigrationConstraint,
): boolean {
  return same({ ...a, name: undefined }, { ...b, name: undefined });
}

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

function keptTables(current: Schema, desired: Schema): TablePair[] {
  return [...desired.values()]
    .filter((table) => current.has(table.name))
    .map((table) => ({ from: current.get(table.name)!, to: table }));
}

/** A created table, as a pair: everything in it is new. */
function createdTable(table: SchemaTable): TablePair {
  return { from: emptyTable(table.name), to: table };
}

/** A dropped table, as a pair: everything in it goes away. */
function droppedTable(table: SchemaTable): TablePair {
  return { from: table, to: emptyTable(table.name) };
}

function emptyTable(name: string): SchemaTable {
  return { name, columns: [], unique: [], indexes: [], foreignKeys: [] };
}

/** `createTable()` with the columns, primary key and unique constraints. */
function createTableChange(table: SchemaTable): SchemaChange {
  return {
    description: `${table.name}: create table`,
    up: call('createTable', table.name, tableDefinition(table)),
    down: call('dropTable', table.name),
  };
}

function dropTableChange(table: SchemaTable): SchemaChange {
  return {
    description: `${table.name}: drop table`,
    up: call('dropTable', table.name),
    down: call('createTable', table.name, tableDefinition(table)),
    breaking: true,
  };
}

function tableDefinition(table: SchemaTable) {
  return {
    columns: table.columns,
    primaryKey: table.primaryKey,
    unique: table.unique.length > 0 ? table.unique : undefined,
  };
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

/** Added and altered columns (dropped ones come later, after constraints on them are gone). */
function columnChanges(pair: TablePair, notes: string[]): SchemaChange[] {
  const changes: SchemaChange[] = [];

  for (const column of pair.to.columns) {
    const before = findColumn(pair.from, column.name);

    if (!before) {
      changes.push(addColumnChange(pair.to, column, notes));
    } else if (!same(before, column)) {
      changes.push(alterColumnChange(pair.to, before, column));
    }
  }

  return changes;
}

function addColumnChange(
  table: SchemaTable,
  column: MigrationColumn,
  notes: string[],
): SchemaChange {
  if (column.notNull && column.default === undefined) {
    notes.push(
      `${table.name}.${column.name} is added as not null without a default: this fails if ` +
        `${table.name} has rows. Add a default, or add it nullable and fill it first.`,
    );
  }

  return {
    description: `${table.name}: add column ${column.name}`,
    up: call('addColumn', tableRef(table), column),
    down: call('dropColumn', tableRef(table), column.name),
  };
}

function dropColumnChanges(pair: TablePair): SchemaChange[] {
  return pair.from.columns
    .filter((column) => !findColumn(pair.to, column.name))
    .map((column) => ({
      description: `${pair.to.name}: drop column ${column.name}`,
      up: call('dropColumn', tableRef(pair.to), column.name),
      down: call('addColumn', tableRef(pair.to), column),
      breaking: true,
    }));
}

function alterColumnChange(
  table: SchemaTable,
  before: MigrationColumn,
  after: MigrationColumn,
): SchemaChange {
  const up = columnDifference(before, after);
  const down = columnDifference(after, before);
  const what = Object.keys(up).map((key) =>
    key === 'dropDefault' ? 'default' : key,
  );

  return {
    description: `${table.name}: alter column ${after.name} (${[...new Set(what)].join(', ')})`,
    up: call('alterColumn', tableRef(table), after.name, up),
    down: call('alterColumn', tableRef(table), after.name, down),
    breaking: up.type !== undefined || undefined,
  };
}

/** What `alterColumn()` has to change to turn `from` into `to`. */
function columnDifference(
  from: MigrationColumn,
  to: MigrationColumn,
): MigrationColumnChanges {
  const changes: MigrationColumnChanges = {};

  if (!same(from.type, to.type)) changes.type = to.type;

  if (Boolean(from.notNull) !== Boolean(to.notNull))
    changes.notNull = Boolean(to.notNull);

  if (from.default === to.default) return changes;

  if (to.default === undefined) {
    changes.dropDefault = true;
  } else {
    changes.default = to.default;
  }

  return changes;
}

function findColumn(
  table: SchemaTable,
  name: string,
): MigrationColumn | undefined {
  return table.columns.find((column) => column.name === name);
}

// ---------------------------------------------------------------------------
// Primary keys
// ---------------------------------------------------------------------------

function dropPrimaryKeyChanges({ from, to }: TablePair): SchemaChange[] {
  if (!from.primaryKey || same(from.primaryKey, to.primaryKey)) return [];

  return [
    {
      description: `${to.name}: drop primary key ${from.primaryKey.name}`,
      up: call('dropPrimaryKey', to.name, from.primaryKey.name),
      down: call('addPrimaryKey', to.name, from.primaryKey),
      breaking: true,
    },
  ];
}

function addPrimaryKeyChanges({ from, to }: TablePair): SchemaChange[] {
  if (!to.primaryKey || same(from.primaryKey, to.primaryKey)) return [];

  return [
    {
      description: `${to.name}: add primary key ${to.primaryKey.name}`,
      up: call('addPrimaryKey', to.name, to.primaryKey),
      down: call('dropPrimaryKey', to.name, to.primaryKey.name),
    },
  ];
}

// ---------------------------------------------------------------------------
// Unique constraints, indexes, foreign keys
// ---------------------------------------------------------------------------

/** How each named list is added and dropped. */
const NAMED: Record<NamedList, { what: string; add: string; drop: string }> = {
  unique: { what: 'unique', add: 'addUnique', drop: 'dropUnique' },
  indexes: { what: 'index', add: 'createIndex', drop: 'dropIndex' },
  foreignKeys: {
    what: 'foreign key',
    add: 'addForeignKey',
    drop: 'dropForeignKey',
  },
};

/** Foreign keys first: they can depend on the indexes and constraints dropped after them. */
const DROP_ORDER: NamedList[] = ['foreignKeys', 'indexes', 'unique'];

/** Foreign keys last: they need the other tables' keys in place. */
const ADD_ORDER: NamedList[] = ['unique', 'indexes', 'foreignKeys'];

/** For created and dropped tables: `createTable()` already has the unique constraints. */
const OWN_DROP_ORDER: NamedList[] = ['foreignKeys', 'indexes'];
const OWN_ADD_ORDER: NamedList[] = ['indexes', 'foreignKeys'];

/** What goes away, or changes (dropped here and added again later). */
function dropNamedChanges(
  { from, to }: TablePair,
  lists: NamedList[],
): SchemaChange[] {
  return lists.flatMap((list) =>
    from[list]
      .filter((item) => !same(item, findNamed(to[list], item.name)))
      .map((item) => {
        const { what, add, drop } = NAMED[list];

        return {
          description: `${to.name}: drop ${what} ${item.name}`,
          up: call(drop, tableRef(to), item.name),
          down: call(add, tableRef(to), item),
        };
      }),
  );
}

/** What's new, or changed (dropped earlier). */
function addNamedChanges(
  { from, to }: TablePair,
  lists: NamedList[],
): SchemaChange[] {
  return lists.flatMap((list) =>
    to[list]
      .filter((item) => !same(item, findNamed(from[list], item.name)))
      .map((item) => {
        const { what, add, drop } = NAMED[list];

        return {
          description: `${to.name}: ${add === 'createIndex' ? 'create' : 'add'} ${what} ${item.name}`,
          up: call(add, tableRef(to), item),
          down: call(drop, tableRef(to), item.name),
        };
      }),
  );
}

function findNamed<T extends MigrationConstraint>(
  list: T[],
  name: string,
): T | undefined {
  return list.find((item) => item.name === name);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** The table an operation changes, also for `call()`. */
function tableRef(table: SchemaTable): MigrationTableRef {
  return table.coreTable ? { coreTable: table.coreTable } : table.name;
}

/**
 * `await ctx.method('table', arg, ...);`, or for a table of the core
 * `await ctx.coreTable('table').method(arg, ...);`
 */
function call(
  method: string,
  table: MigrationTableRef,
  ...args: unknown[]
): string {
  if (typeof table === 'string') {
    return `await ctx.${method}(${literals([table, ...args])});`;
  }

  return `await ctx.coreTable(${literals([table.coreTable])}).${method}(${literals(args)});`;
}

function literals(args: unknown[]): string {
  return args.map((arg) => tsLiteral(arg)).join(', ');
}

/** Deep equality that ignores key order and `undefined` keys. */
function same(a: unknown, b: unknown): boolean {
  return canonical(a) === canonical(b);
}

function canonical(value: unknown): string {
  return (
    JSON.stringify(value, (_, item: unknown) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return item;

      const entries = Object.entries(item).sort(([a], [b]) =>
        a.localeCompare(b),
      );

      return Object.fromEntries(entries);
    }) ?? 'undefined'
  );
}
