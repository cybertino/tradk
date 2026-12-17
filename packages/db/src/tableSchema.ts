import {
  ForeignKey,
  Index,
  PrimaryKey,
  UniqueConstraint,
  type ForeignKeyOptions,
  type TableConstraint,
} from './constraints.js';
import type { AnyColumn } from './columnSchema.js';
import { checkDatabaseName, snakeCase } from './internal/databaseNames.js';
import { flattenFields } from './internal/fields.js';
import type {
  ColumnGroup,
  InferInsertModel,
  InferSelectModel,
  TableColumns,
} from './types.js';

export type { TableColumns } from './types.js';

// Table metadata lives under symbols so it can never clash with a column
// name: columns are spread directly onto the table (`orders.id`).
export const TableName = Symbol.for('tradk:TableName');
export const TableColumnsKey = Symbol.for('tradk:TableColumns');
/** On an extension's view of a table: the table itself (see `internal/extensionTables.ts`). */
export const BaseTableKey = Symbol.for('tradk:BaseTable');
export const TableConstraintsKey = Symbol.for('tradk:TableConstraints');

/** Names that can't be used as column keys, because the table uses them. */
export const RESERVED_COLUMN_KEYS = [
  '_',
  '$inferSelect',
  '$inferInsert',
  'primaryKey',
  'index',
  'uniqueIndex',
  'unique',
  'foreignKey',
] as const;

type ReservedColumnKey = (typeof RESERVED_COLUMN_KEYS)[number];

/**
 * Columns after `defineTable()`: each one also carries its table's name in
 * its type, so APIs can check which table a column is from.
 */
export type BoundColumns<
  TColumns extends TableColumns,
  TName extends string,
> = {
  [K in keyof TColumns]: TColumns[K] extends AnyColumn
    ? TColumns[K] & { readonly _: { tableName: TName } }
    : TColumns[K] extends ColumnGroup
      ? {
          [F in keyof TColumns[K]]: TColumns[K][F] & {
            readonly _: { tableName: TName };
          };
        }
      : never;
};

/** A column of the table named `TName`. */
export type ColumnOfTable<TName extends string> = AnyColumn & {
  readonly _: { tableName: TName };
};

type OwnColumns<TName extends string> = [
  ColumnOfTable<TName>,
  ...ColumnOfTable<TName>[],
];

export class TableSchema<
  TName extends string = string,
  TColumns extends TableColumns = TableColumns,
> {
  /** Type-only info, used by query builders and inference helpers. */
  declare readonly _: { name: TName; columns: TColumns };

  /** Type-only: `typeof orders.$inferSelect` is one selected row. */
  declare readonly $inferSelect: InferSelectModel<TableSchema<TName, TColumns>>;
  /** Type-only: `typeof orders.$inferInsert` is one row for `insert()`. */
  declare readonly $inferInsert: InferInsertModel<TableSchema<TName, TColumns>>;

  [TableName]: TName;
  [TableColumnsKey]: TColumns;
  [TableConstraintsKey]: TableConstraint[] = [];

  constructor(name: TName, columns: TColumns) {
    this[TableName] = name;
    this[TableColumnsKey] = columns;
  }

  /** Composite primary key: `orders.primaryKey([orders.orderId, orders.productId])`. */
  primaryKey(columns: OwnColumns<TName>, name?: string): this {
    return this.addConstraint(new PrimaryKey(columns, name));
  }

  /** `orders.index([orders.customerId])`. */
  index(columns: OwnColumns<TName>, name?: string): this {
    return this.addConstraint(new Index(columns, false, name));
  }

  /** `orders.uniqueIndex([orders.number])`. */
  uniqueIndex(columns: OwnColumns<TName>, name?: string): this {
    return this.addConstraint(new Index(columns, true, name));
  }

  /** Unique constraint over several columns: `orders.unique([orders.storeId, orders.number])`. */
  unique(columns: OwnColumns<TName>, name?: string): this {
    return this.addConstraint(new UniqueConstraint(columns, name));
  }

  /**
   * Composite (or named) foreign key. `references` is a thunk, so it can
   * point to tables in files that aren't loaded yet:
   *
   *   orders.foreignKey([orders.customerId], () => [customers.id], { onDelete: 'cascade' });
   *
   * For a single column, `.references(() => ...)` on the column is shorter.
   */
  foreignKey(
    columns: OwnColumns<TName>,
    references: () => [AnyColumn, ...AnyColumn[]],
    options?: ForeignKeyOptions,
  ): this {
    return this.addConstraint(new ForeignKey(columns, references, options));
  }

  private addConstraint(constraint: TableConstraint): this {
    for (const col of constraint.columns) {
      if (col.table !== this) {
        throw new Error(
          `Table "${this[TableName]}": ${constraint.kind} columns must be columns of this table.`,
        );
      }
    }
    this[TableConstraintsKey].push(constraint);
    return this;
  }
}

export type AnyTable = TableSchema<string, any>;

/** A table with its columns available as properties: `orders.id`. */
export type DefinedTable<
  TName extends string = string,
  TColumns extends TableColumns = TableColumns,
> = TableSchema<TName, TColumns> & TColumns;

export function defineTable<
  TName extends string,
  TColumns extends Record<string, AnyColumn>,
>(
  name: TName,
  columns: TColumns & { [K in ReservedColumnKey]?: never },
): DefinedTable<TName, BoundColumns<TColumns, TName>> {
  checkDatabaseName(name, `Table "${name}"`);

  const table = new TableSchema(
    name,
    columns as unknown as BoundColumns<TColumns, TName>,
  );
  for (const [key, column] of Object.entries(columns as TColumns)) {
    if ((RESERVED_COLUMN_KEYS as readonly string[]).includes(key)) {
      throw new Error(
        `Table "${name}": "${key}" can't be used as a column key. ` +
          `Use another key and pass the database name, e.g. ${key}X: text('${snakeCase(key)}').`,
      );
    }
    column.bind(table, key);
    checkDatabaseName(column.name, `Table "${name}", column "${key}"`);
  }
  return Object.assign(table, columns) as DefinedTable<
    TName,
    BoundColumns<TColumns, TName>
  >;
}

// ---------------------------------------------------------------------------
// Runtime accessors (for dialects, migrations, ...)
// ---------------------------------------------------------------------------

export function getTableName<T extends AnyTable>(table: T): T['_']['name'] {
  return table[TableName];
}

/** The table's columns by key; those other packages added are grouped by prefix (`rev: { rating }`). */
export function getTableColumns<T extends AnyTable>(
  table: T,
): T['_']['columns'] {
  return table[TableColumnsKey];
}

/** The table that columns are bound to, also for an extension's view of it. */
export function baseTable(table: AnyTable): AnyTable {
  return (
    (table as AnyTable & { [BaseTableKey]?: AnyTable })[BaseTableKey] ?? table
  );
}

/** Every column of the table, also those other packages added. */
export function listColumns(table: AnyTable): AnyColumn[] {
  return flattenFields(table[TableColumnsKey]).map((field) => field.column);
}

/** Whether a value is a table. Uses a global symbol, not `instanceof`, so it
 * also works when several copies of `@tradk/db` are installed. */
export function isTable(value: unknown): value is AnyTable {
  return typeof value === 'object' && value !== null && TableName in value;
}

/** The columns a table-level foreign key points to. */
function resolveForeignColumns(fk: ForeignKey, table: AnyTable): AnyColumn[] {
  const target = fk.references();
  if (typeof target !== 'function') return target;
  // A model: the picked columns, or its primary key.
  if (fk.pick) {
    const picked = fk.pick(getTableColumns(target.table));
    return Array.isArray(picked) ? picked : [picked];
  }
  const pk = getPrimaryKey(target.table);
  if (pk.length === 0) {
    throw new Error(
      `Table "${table[TableName]}": foreign key to "${getTableName(target.table)}", ` +
        `which has no primary key. Pick the referenced columns.`,
    );
  }
  return pk;
}

/**
 * The table's columns, constraints and indexes (for dialects, migrations,
 * ...). Foreign key targets are resolved here, so call it once all tables
 * have loaded.
 */
export function getTableConfig(table: AnyTable) {
  const constraints = table[TableConstraintsKey];
  return {
    name: table[TableName],
    columns: listColumns(table),
    primaryKeys: constraints.filter(
      (c): c is PrimaryKey => c.kind === 'primaryKey',
    ),
    indexes: constraints.filter((c): c is Index => c.kind === 'index'),
    uniqueConstraints: constraints.filter(
      (c): c is UniqueConstraint => c.kind === 'unique',
    ),
    foreignKeys: [...columnForeignKeys(table), ...tableForeignKeys(table)],
  };
}

/** A foreign key with its target resolved, as `getTableConfig()` lists it. */
export interface ResolvedForeignKey extends ForeignKeyOptions {
  columns: AnyColumn[];
  foreignColumns: AnyColumn[];
}

/** Single-column foreign keys: `.references(...)` on a column. */
function columnForeignKeys(table: AnyTable): ResolvedForeignKey[] {
  return listColumns(table)
    .filter((column) => column.config.references)
    .map((column) => {
      const { onDelete, onUpdate } = column.config.references!;

      return {
        columns: [column],
        foreignColumns: resolveColumnReference(table, column),
        onDelete,
        onUpdate,
      };
    });
}

/** The column a `.references()` points to: the column itself, or a model's primary key. */
function resolveColumnReference(
  table: AnyTable,
  column: AnyColumn,
): AnyColumn[] {
  const target = column.config.references!.ref();

  if (typeof target !== 'function') {
    return [target];
  }

  const pk = getPrimaryKey(target.table);

  if (pk.length !== 1) {
    throw new Error(
      `"${getTableName(table)}.${column.name}" references "${getTableName(target.table)}", ` +
        `which has ${pk.length === 0 ? 'no' : 'a composite'} primary key. Reference a column instead.`,
    );
  }

  return pk;
}

/** Table-level foreign keys: `foreignKey(...)` in `constraints()`. */
function tableForeignKeys(table: AnyTable): ResolvedForeignKey[] {
  const foreignKeys = table[TableConstraintsKey].filter(
    (c): c is ForeignKey => c.kind === 'foreignKey',
  );

  return foreignKeys.map((fk) => {
    const foreignColumns = resolveForeignColumns(fk, table);

    if (foreignColumns.length !== fk.columns.length) {
      throw new Error(
        `Table "${table[TableName]}": foreign key has ${fk.columns.length} columns ` +
          `but references ${foreignColumns.length}.`,
      );
    }

    return { columns: fk.columns, foreignColumns, ...fk.options };
  });
}

/**
 * The columns that `columns` reference through a foreign key (same columns,
 * same order). A column's own `.references()` wins over a table-level
 * `foreignKey()` on the same column.
 */
export function getForeignKeyTarget(
  table: AnyTable,
  columns: AnyColumn[],
): AnyColumn[] | undefined {
  const fk = getTableConfig(table).foreignKeys.find(
    (f) =>
      f.columns.length === columns.length &&
      f.columns.every((c, i) => c === columns[i]),
  );

  return fk?.foreignColumns;
}

/**
 * The table's primary key columns: the table-level `primaryKey([...])` if
 * set, otherwise the columns marked `.primaryKey()`. Empty if none.
 */
export function getPrimaryKey(table: AnyTable): AnyColumn[] {
  // Read the constraints directly: getTableConfig() also resolves foreign
  // keys, which may themselves need a primary key (e.g. a self-reference).
  const composite = table[TableConstraintsKey].find(
    (c): c is PrimaryKey => c.kind === 'primaryKey',
  );
  if (composite) return composite.columns;
  return listColumns(table).filter((c) => c.config.primaryKey);
}

export type InferSelectModelOf<T extends AnyTable> = T['$inferSelect'];
export type InferInsertModelOf<T extends AnyTable> = T['$inferInsert'];
