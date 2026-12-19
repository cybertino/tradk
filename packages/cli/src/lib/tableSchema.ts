import { createHash } from 'node:crypto';
import type {
  AnyColumn,
  AnyTable,
  AnyTableExtension,
  MigrationColumn,
  MigrationConstraint,
  MigrationForeignKey,
  MigrationIndex,
  MigrationUnique,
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
 * The schema the package's table classes describe, in the same shape the
 * migrations build (so the two can be compared). Constraint names follow
 * the convention in `constraintName()`.
 *
 * `core` is a plugin's core, for foreign keys to its tables.
 */
export function tablesSchema(
  db: DbLibrary,
  tableClasses: unknown[],
  core?: DefinedTables,
): Schema {
  const schema: Schema = new Map();
  const tables = uniqueTables(db, tableClasses);
  const coreTables = definedTables(db, core);

  for (const table of tables) {
    const context = describeTable(db, table, tables, coreTables);

    schema.set(context.name, schemaTable(db, context));
  }

  return schema;
}

/** What `extensionsSchema()` reads from a definition. */
interface DefinedTables {
  name?: string;
  tables?: Record<string, unknown>;
  extensions?: AnyTableExtension[];
}

/**
 * What a plugin adds to the core's tables, one entry per extension, in the
 * shape its migrations build. The extensions are applied (and checked) as the
 * app does, so the extended tables have to be those of `core`.
 */
export function extensionsSchema(
  db: DbLibrary,
  definition: DefinedTables,
  core?: DefinedTables,
): Schema {
  const extensions = definition.extensions ?? [];
  const schema: Schema = new Map();

  if (extensions.length === 0) return schema;

  bindNamespaces(db, core ? [definition, core] : [definition]);

  const ownTables = definedTables(db, definition);
  const coreTables = definedTables(db, core);

  for (const extension of extensions) {
    const { table } = extension.extendedTable;

    if (!coreTables.includes(table)) {
      throw new Error(
        `${extension.name} extends "${db.getTableName(table)}", which isn't a table of the plugin's core. ` +
          "Two copies of the core's package may be installed.",
      );
    }

    const group = db.bindExtension(extension, extension.prefix);
    const extended = db.extendedTableClass(extension.extendedTable, {
      [extension.prefix]: group,
    });
    const context = describeTable(db, extended.table, ownTables, coreTables);
    const added = extensionTable(db, context, extension.prefix);

    schema.set(added.name, added);
  }

  return schema;
}

function bindNamespaces(db: DbLibrary, definitions: DefinedTables[]): void {
  for (const { name, tables } of definitions) {
    db.bindNamespace(Object.values(tables ?? {}), name!);
  }
}

/** An extension's columns with their constraints, named without the prefix as in migrations. */
function extensionTable(
  db: DbLibrary,
  context: TableContext,
  prefix: string,
): SchemaTable {
  const group: Record<string, AnyColumn> = db.getTableColumns(context.table)[
    prefix
  ];
  const columns = Object.values(group);

  const config: TableConfig = {
    ...context.config,
    primaryKeys: [],
    indexes: [],
    uniqueConstraints: [],
    foreignKeys: context.config.foreignKeys.filter((fk) =>
      columns.includes(fk.columns[0]!),
    ),
  };

  const added = schemaTable(db, { ...context, columns, config });
  const start = db.extensionColumnName(prefix, '').length;
  const local = (name: string) => name.slice(start);

  return {
    ...db.coreSchemaTable(context.name),
    columns: added.columns.map((column) => ({
      ...column,
      name: local(column.name),
    })),
    unique: added.unique.map((unique) =>
      localConstraint(context.name, unique, local, 'key'),
    ),
    foreignKeys: added.foreignKeys.map((foreignKey) =>
      localConstraint(context.name, foreignKey, local, 'fkey'),
    ),
  };
}

/** `products_rev_similar_id_fkey` on `rev_similar_id` is `products_similar_id_fkey` on `similar_id`. */
function localConstraint<T extends MigrationConstraint>(
  table: string,
  constraint: T,
  local: (name: string) => string,
  suffix: 'key' | 'fkey',
): T {
  const columns = constraint.columns.map(local);

  return {
    ...constraint,
    name: `${table}_${columns.join('_')}_${suffix}`,
    columns,
  };
}

function definedTables(db: DbLibrary, definition?: DefinedTables): AnyTable[] {
  return uniqueTables(db, Object.values(definition?.tables ?? {}));
}

/** Whether a foreign key's target is the core's; fails if it's neither that nor the package's own. */
function isCoreTable(
  db: DbLibrary,
  { ownTables, coreTables }: TableContext,
  table: AnyTable,
): boolean {
  if (ownTables.includes(table)) return false;

  if (coreTables.includes(table)) return true;

  throw new Error(
    `A foreign key references "${db.getTableName(table)}", which isn't one of the package's tables ` +
      "or, in a plugin, of its core's. Add the table to the `tables` of the package it belongs to.",
  );
}

/** What the builders below need to know about one table. */
interface TableContext {
  table: AnyTable;
  name: string;
  config: TableConfig;
  columns: AnyColumn[];
  /** The package's tables, and its core's: what foreign keys can reference. */
  ownTables: AnyTable[];
  coreTables: AnyTable[];
}

function describeTable(
  db: DbLibrary,
  table: AnyTable,
  ownTables: AnyTable[],
  coreTables: AnyTable[],
): TableContext {
  const config = db.getTableConfig(table);

  return {
    table,
    name: db.getTableName(table),
    config,
    columns: config.columns,
    ownTables,
    coreTables,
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
  const definition: MigrationColumn = {
    name: column.name,
    type: column.config.type,
  };

  if (column.config.notNull) definition.notNull = true;

  const value = column.config.default;

  if (value === undefined) return definition;

  definition.default = migrationDefault(context, column, value);

  return definition;
}

/** A literal, or a generated default (`randomUuid()`, `now()`) as `{ generate }`. */
function migrationDefault(
  context: TableContext,
  column: AnyColumn,
  value: unknown,
): MigrationColumn['default'] {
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

  return {
    name: constraintName(context.name, [], 'pkey'),
    columns: names(columns),
  };
}

/** Table-level `unique([...])`, and the columns marked `.unique()`. */
function uniqueConstraints(context: TableContext): MigrationUnique[] {
  const tableLevel = context.config.uniqueConstraints.map((u) => ({
    columns: names(u.columns),
    nullsNotDistinct: u.options.nullsNotDistinct || undefined,
  }));
  const columnLevel = context.columns
    .filter((column) => column.config.unique)
    .map((column) => ({ columns: [column.name] }));

  return [...tableLevel, ...columnLevel].map((unique) => ({
    name: constraintName(context.name, unique.columns, 'key'),
    ...unique,
  }));
}

function indexes(context: TableContext): MigrationIndex[] {
  return context.config.indexes.map((index) => {
    const columns = names(index.columns);
    const name = constraintName(
      context.name,
      columns,
      index.isUnique ? 'key' : 'idx',
    );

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

function foreignKeys(
  db: DbLibrary,
  context: TableContext,
): MigrationForeignKey[] {
  const definitions: MigrationForeignKey[] = [];

  for (const source of foreignKeySources(context)) {
    const definition = foreignKeyDefinition(db, context, source);

    if (definition) definitions.push(definition);
  }

  return definitions;
}

/** Single-column `.references()` and table-level `foreignKey(...)`. */
function foreignKeySources(context: TableContext): ForeignKeySource[] {
  return context.config.foreignKeys.map((fk) => ({
    columns: fk.columns,
    target: fk.foreignColumns,
    onDelete: fk.onDelete,
    onUpdate: fk.onUpdate,
  }));
}

function foreignKeyDefinition(
  db: DbLibrary,
  context: TableContext,
  source: ForeignKeySource,
): MigrationForeignKey | undefined {
  const targetTable = source.target[0]?.table;

  if (!targetTable) return undefined;

  const columns = names(source.columns);
  const core = isCoreTable(db, context, targetTable);
  const references = {
    table: db.getTableName(targetTable),
    columns: names(source.target),
  };

  return {
    name: constraintName(context.name, columns, 'fkey'),
    columns,
    references: core ? { core, ...references } : references,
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
