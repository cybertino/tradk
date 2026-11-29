import { createHash } from 'node:crypto';
import type {
  AnyColumn,
  AnyTable,
  MigrationColumn,
  MigrationConstraint,
  MigrationForeignKey,
  MigrationIndex,
  ReferenceAction,
  Schema,
  SchemaTable,
} from '@tradk/db';

type DbLibrary = typeof import('@tradk/db');

type TableConfig = ReturnType<DbLibrary['getTableConfig']>;

/** Postgres's limit; longer names are shortened with a hash. */
const MAX_NAME = 63;

/** Default values that can be written into a migration as literals. */
const LITERAL_TYPES = ['string', 'number', 'boolean'];

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * The schema the module's table classes describe, in the same shape the
 * migrations build (so the two can be compared). Constraint names follow
 * the convention in `constraintName()`.
 */
export function tablesSchema(
  db: DbLibrary,
  tableClasses: unknown[],
): { schema: Schema; notes: string[] } {
  const schema: Schema = new Map();
  const notes: string[] = [];

  for (const table of uniqueTables(db, tableClasses)) {
    const context = describeTable(db, table);

    schema.set(context.name, schemaTable(db, context, notes));
  }

  return { schema, notes };
}

/** What the builders below need to know about one table. */
interface TableContext {
  table: AnyTable;
  name: string;
  config: TableConfig;
  columns: AnyColumn[];
}

function describeTable(db: DbLibrary, table: AnyTable): TableContext {
  const config = db.getTableConfig(table);

  return {
    table,
    name: db.getTableName(table),
    config,
    columns: Object.values(config.columns as Record<string, AnyColumn>),
  };
}

function schemaTable(db: DbLibrary, context: TableContext, notes: string[]): SchemaTable {
  return {
    name: context.name,
    columns: context.columns.map((column) => migrationColumn(context, column, notes)),
    primaryKey: primaryKey(context),
    unique: uniqueConstraints(context),
    indexes: indexes(context),
    foreignKeys: foreignKeys(db, context),
  };
}

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

function migrationColumn(
  context: TableContext,
  column: AnyColumn,
  notes: string[],
): MigrationColumn {
  const definition: MigrationColumn = { name: column.name, type: column.config.type };

  if (column.config.notNull) definition.notNull = true;

  const value = column.config.default;

  if (value === undefined) return definition;

  if (value === null || LITERAL_TYPES.includes(typeof value)) {
    definition.default = value as MigrationColumn['default'];
  } else {
    notes.push(
      `${context.name}.${column.name}: its default is an SQL expression, which isn't generated yet. Add it by hand.`,
    );
  }

  return definition;
}

// ---------------------------------------------------------------------------
// Constraints and indexes
// ---------------------------------------------------------------------------

/** Table-level `primaryKey([...])`, or the columns marked `.primaryKey()`. */
function primaryKey(context: TableContext): MigrationConstraint | undefined {
  const columns =
    context.config.primaryKeys[0]?.columns ??
    context.columns.filter((column) => column.config.primaryKey);

  if (columns.length === 0) return undefined;

  return { name: constraintName(context.name, [], 'pkey'), columns: names(columns) };
}

/** Table-level `unique([...])`, and the columns marked `.unique()`. */
function uniqueConstraints(context: TableContext): MigrationConstraint[] {
  const tableLevel = context.config.uniqueConstraints.map((u) => names(u.columns));
  const columnLevel = context.columns
    .filter((column) => column.config.unique)
    .map((column) => [column.name]);

  return [...tableLevel, ...columnLevel].map((columns) => ({
    name: constraintName(context.name, columns, 'key'),
    columns,
  }));
}

function indexes(context: TableContext): MigrationIndex[] {
  return context.config.indexes.map((index) => {
    const columns = names(index.columns);
    const name = constraintName(context.name, columns, index.isUnique ? 'key' : 'idx');

    return { name, columns, unique: index.isUnique || undefined };
  });
}

/** A foreign key from either source, before it's named. */
interface ForeignKeySource {
  columns: AnyColumn[];
  target: AnyColumn[];
  onDelete?: ReferenceAction;
  onUpdate?: ReferenceAction;
}

function foreignKeys(db: DbLibrary, context: TableContext): MigrationForeignKey[] {
  const definitions: MigrationForeignKey[] = [];

  for (const source of foreignKeySources(db, context)) {
    const definition = foreignKeyDefinition(db, context, source);

    if (definition) definitions.push(definition);
  }

  return definitions;
}

/** Table-level `foreignKey(...)`, and single-column `.references()`. */
function foreignKeySources(db: DbLibrary, context: TableContext): ForeignKeySource[] {
  const tableLevel = context.config.foreignKeys.map((fk) => ({
    columns: fk.columns,
    target: fk.foreignColumns,
    onDelete: fk.onDelete,
    onUpdate: fk.onUpdate,
  }));

  const columnLevel = context.columns
    .filter((column) => column.config.references)
    .map((column) => ({
      columns: [column],
      target: db.getForeignKeyTarget(context.table, [column]) ?? [],
      onDelete: column.config.references!.onDelete,
      onUpdate: column.config.references!.onUpdate,
    }));

  return [...tableLevel, ...columnLevel];
}

function foreignKeyDefinition(
  db: DbLibrary,
  context: TableContext,
  source: ForeignKeySource,
): MigrationForeignKey | undefined {
  const targetTable = source.target[0]?.table;

  if (!targetTable) return undefined;

  const columns = names(source.columns);

  return {
    name: constraintName(context.name, columns, 'fkey'),
    columns,
    references: { table: db.getTableName(targetTable), columns: names(source.target) },
    onDelete: source.onDelete,
    onUpdate: source.onUpdate,
  };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Constraint names, by convention: `<table>_pkey`, `<table>_<columns>_idx`,
 * `<table>_<columns>_key` (unique), `<table>_<columns>_fkey`. Names longer
 * than 63 characters get a stable hash instead of their tail.
 */
export function constraintName(
  table: string,
  columns: string[],
  suffix: 'pkey' | 'idx' | 'key' | 'fkey',
): string {
  const base = suffix === 'pkey' ? table : `${table}_${columns.join('_')}`;
  const name = `${base}_${suffix}`;

  if (name.length <= MAX_NAME) return name;

  const hash = createHash('sha1').update(base).digest('hex').slice(0, 8);
  const kept = base.slice(0, MAX_NAME - suffix.length - hash.length - 2);

  return `${kept}_${hash}_${suffix}`;
}

/** Database column names. */
function names(columns: AnyColumn[]): string[] {
  return columns.map((column) => column.name);
}

/** The tables behind the given table classes (or tables), each once. */
function uniqueTables(db: DbLibrary, values: unknown[]): AnyTable[] {
  const tables: AnyTable[] = [];

  for (const value of values) {
    const table = tableOf(db, value);

    if (table && !tables.includes(table)) tables.push(table);
  }

  return tables;
}

function tableOf(db: DbLibrary, value: unknown): AnyTable | undefined {
  if (db.isTableClass(value)) return value.table;

  if (db.isTable(value)) return value;

  return undefined;
}
