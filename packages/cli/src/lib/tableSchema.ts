import { createHash } from 'node:crypto';
import type {
  AnyColumn,
  AnyTable,
  MigrationColumn,
  MigrationConstraint,
  MigrationForeignKey,
  MigrationIndex,
  GeneratedValue,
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
 *
 * `owners` maps the tables of the modules it depends on to their package
 * names (see `tableOwners()`), for foreign keys to those tables.
 */
export function tablesSchema(
  db: DbLibrary,
  tableClasses: unknown[],
  owners: TableOwners = new Map(),
): Schema {
  const schema: Schema = new Map();
  const tables = uniqueTables(db, tableClasses);
  const moduleOf = (target: AnyTable) => owningModule(db, tables, owners, target);

  for (const table of tables) {
    const context = describeTable(db, table, moduleOf);

    schema.set(context.name, schemaTable(db, context));
  }

  return schema;
}

/** The package name of the module each table belongs to. */
export type TableOwners = Map<AnyTable, string>;

/** The tables of the given modules (by package name), for `tablesSchema()`. */
export function tableOwners(
  db: DbLibrary,
  modules: { name: string; module: { tables?: Record<string, unknown> } }[],
): TableOwners {
  const owners: TableOwners = new Map();

  for (const { name, module } of modules) {
    for (const table of uniqueTables(db, Object.values(module.tables ?? {}))) {
      owners.set(table, name);
    }
  }

  return owners;
}

/** Undefined for the module's own tables; otherwise the owning module's package name. */
function owningModule(
  db: DbLibrary,
  ownTables: AnyTable[],
  owners: TableOwners,
  table: AnyTable,
): string | undefined {
  if (ownTables.includes(table)) return undefined;

  const owner = owners.get(table);

  if (owner) return owner;

  throw new Error(
    `A foreign key references "${db.getTableName(table)}", which isn't one of the module's tables ` +
      'or a table of a module it depends on. Add the table to its module\'s `tables`, ' +
      'and that module to the dependencies.',
  );
}

/** What the builders below need to know about one table. */
interface TableContext {
  table: AnyTable;
  name: string;
  config: TableConfig;
  columns: AnyColumn[];
  moduleOf(table: AnyTable): string | undefined;
}

function describeTable(
  db: DbLibrary,
  table: AnyTable,
  moduleOf: TableContext['moduleOf'],
): TableContext {
  const config = db.getTableConfig(table);

  return {
    table,
    name: db.getTableName(table),
    config,
    columns: Object.values(config.columns as Record<string, AnyColumn>),
    moduleOf,
  };
}

function schemaTable(db: DbLibrary, context: TableContext): SchemaTable {
  return {
    name: context.name,
    columns: context.columns.map((column) => migrationColumn(context, column)),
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
): MigrationColumn {
  const definition: MigrationColumn = { name: column.name, type: column.config.type };

  if (column.config.notNull) definition.notNull = true;

  const value = column.config.default;

  if (value === undefined) return definition;

  definition.default = migrationDefault(context, column, value);

  return definition;
}

/** A literal, or a generated default (`randomUuid()`, `now()`) as `{ generate }`. */
function migrationDefault(context: TableContext, column: AnyColumn, value: unknown): MigrationColumn['default'] {
  if (value === null || LITERAL_TYPES.includes(typeof value)) {
    return value as MigrationColumn['default'];
  }

  if (typeof value === 'object' && 'generate' in value) {
    return { generate: (value as { generate: GeneratedValue }).generate };
  }

  throw new Error(
    `${context.name}.${column.name}: unsupported database default. Use a literal, randomUuid() or now(), ` +
      'or compute it in the app with .default(() => ...).',
  );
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
  const module = context.moduleOf(targetTable);
  const references = { table: db.getTableName(targetTable), columns: names(source.target) };

  return {
    name: constraintName(context.name, columns, 'fkey'),
    columns,
    references: module ? { module, ...references } : references,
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
