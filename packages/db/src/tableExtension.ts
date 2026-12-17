import { ColumnSchema, type AnyColumn } from './columnSchema.js';
import { getTableName, listColumns, type AnyTable } from './tableSchema.js';
import {
  checkDatabaseName,
  extensionColumnName,
  isPrefix,
} from './internal/databaseNames.js';
import {
  createExtensionTable,
  getExtendedFrom,
  setExtendedFrom,
  tableWithGroups,
} from './internal/extensionTables.js';
import type { Many, One } from './relations.js';
import type { AnyTableClass } from './tableClass.js';
import type { ColumnGroup } from './types.js';

/**
 * Adds a plugin's columns to one of its core's tables, grouped under
 * `prefix`: a short word for what the plugin adds.
 *
 *   export class OrderDelivery extends TableExtension(shop.tables.Orders, 'delivery') {
 *     date = date();
 *   }
 *
 * The plugin uses its columns through this class, which is the table with
 * only its own columns added, always under this prefix:
 *
 *   db.query(OrderDelivery).where((o) => eq(o.delivery.date, today))
 *   order = one(() => OrderDelivery, this.orderId)          // in its own tables
 *
 * In the app and the database they're under the key the app gives the plugin.
 *
 * The core inserts rows without knowing these columns, so each has to be
 * nullable or have a database default.
 */
export function TableExtension<
  TTable extends AnyTableClass,
  TPrefix extends string,
>(table: TTable, prefix: TPrefix) {
  abstract class BaseExtension {
    /** The key of its columns in the table, and the start of their database names. */
    static readonly prefix: TPrefix = prefix;
    /** The table class it adds columns to. */
    static readonly extendedTable: TTable = table;
  }

  return BaseExtension;
}

/** Any class made with `TableExtension()`. */
export type AnyTableExtension = (abstract new () => object) & {
  readonly prefix: string;
  readonly extendedTable: AnyTableClass;
};

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** The extension's columns, by field. */
export type ExtensionColumns<E extends AnyTableExtension> = {
  [K in keyof InstanceType<E>]: InstanceType<E>[K];
};

/** A table class with groups of columns, by key: `{ delivery: { date } }`. */
export type WithColumns<
  C extends AnyTableClass,
  TGroups,
> = (abstract new () => InstanceType<C> & TGroups) & {
  readonly tableName: C['tableName'];
  readonly table: AnyTable;
};

/** The extended table class with the columns of this extension only. */
export type ExtendedTableClass<E extends AnyTableExtension> = WithColumns<
  E['extendedTable'],
  { [P in E['prefix']]: ExtensionColumns<E> }
>;

/**
 * A core's table class as the app sees it: with the plugins' columns, also in
 * the rows its relations load. `G` has them by the table's database name:
 * `{ orders: { delivery: { date } } }`.
 */
export type AppTableClass<
  C extends AnyTableClass,
  G,
> = (abstract new () => AppFields<InstanceType<C>, G> &
  GroupsOf<C['tableName'], G>) & {
  readonly tableName: C['tableName'];
  readonly table: AnyTable;
};

type GroupsOf<TName extends string, G> = TName extends keyof G ? G[TName] : {};

/** The fields of a table class, with relations to the app's tables. */
type AppFields<I, G> = { [K in keyof I]: AppField<I[K], G> };

type AppField<F, G> = F extends AnyColumn
  ? F
  : F extends Many<infer T, infer L>
    ? Many<AppTarget<T, G>, L>
    : F extends One<infer T, infer N>
      ? One<AppTarget<T, G>, N>
      : F;

/** A relation to an extension keeps the extension's columns. */
type AppTarget<T, G> = T extends AnyTableExtension
  ? T
  : T extends AnyTableClass
    ? AppTableClass<T, G>
    : never;

// ---------------------------------------------------------------------------
// Binding to an app's key
// ---------------------------------------------------------------------------

/** The extensions bound by `bindExtension()`, with their key and columns. */
const bound = new WeakMap<
  AnyTableExtension,
  { key: string; group: ColumnGroup }
>();

/**
 * Binds a plugin's extension under `key`, the app's name for the plugin: its
 * database columns start with it. The extended table stays as it is;
 * `extendedTableClass()` makes one with the columns.
 */
export function bindExtension<E extends AnyTableExtension>(
  extension: E,
  key: string,
): ExtensionColumns<E> {
  const existing = bound.get(extension);

  if (existing && existing.key !== key) {
    throw new Error(
      `${describe(extension)} is already in use as "${existing.key}", so it can't be "${key}".`,
    );
  }

  if (existing) {
    return existing.group as ExtensionColumns<E>;
  }

  checkPrefix(extension, key);

  const group = extensionColumns(extension);

  for (const [field, column] of Object.entries(group)) {
    checkColumn(extension, key, field, column);
  }

  for (const [field, column] of Object.entries(group)) {
    column.config.name = extensionColumnName(key, field);
    column.bind(extension.extendedTable.table, field);
  }

  createExtensionTable(extension, group);
  bound.set(extension, { key, group });

  return group as ExtensionColumns<E>;
}

/**
 * A table class with columns of several plugins, by key: `order.delivery.date`.
 * It's the same database table as `base`, which stays as it is.
 */
export function extendedTableClass<
  C extends AnyTableClass,
  TGroups extends Record<string, ColumnGroup>,
>(base: C, groups: TGroups): WithColumns<C, TGroups> {
  checkGroups(base, groups);

  const extended = class extends (base as unknown as new () => object) {};

  Object.defineProperty(extended, 'name', { value: base.name });
  Object.defineProperty(extended, 'table', {
    value: tableWithGroups(base.table, groups),
  });

  return extended as unknown as WithColumns<C, TGroups>;
}

/**
 * A core's tables as the app sees them: with the plugins' columns
 * (`groups`, by the table's key in `tables`), also in the rows that relations
 * load. The core's own classes stay as they are.
 */
export function extendTables(
  tables: Record<string, AnyTableClass>,
  groups: Record<string, Record<string, ColumnGroup>>,
): Record<string, AnyTableClass> {
  const groupsOf = new Map(
    Object.entries(tables).map(([name, model]) => [model.table, groups[name]]),
  );
  const extended = new Map<AnyTableClass, AnyTableClass>();

  // Relations can also lead to a subclass of a table, or to one that isn't in `tables`
  const extend = (base: AnyTableClass): AnyTableClass => {
    if (getExtendedFrom(base)) return base;

    const existing = extended.get(base);

    if (existing) return existing;

    const model: AnyTableClass = extendedTableClass(
      base,
      groupsOf.get(base.table) ?? {},
    );

    setExtendedFrom(model, { base, extend });
    extended.set(base, model);

    return model;
  };

  return Object.fromEntries(
    Object.entries(tables).map(([name, model]) => [name, extend(model)]),
  );
}

/** The extension's fields, which all have to be columns. */
function extensionColumns(extension: AnyTableExtension): ColumnGroup {
  const instance = new (extension as unknown as new () => object)();

  for (const [field, value] of Object.entries(instance)) {
    if (!(value instanceof ColumnSchema)) {
      throw new Error(
        `${describe(extension)}: "${field}" isn't a column. An extension can only add columns.`,
      );
    }
  }

  return { ...instance } as ColumnGroup;
}

// ---------------------------------------------------------------------------
// Checks
// ---------------------------------------------------------------------------

function checkPrefix(extension: AnyTableExtension, prefix: string): void {
  const { table } = extension.extendedTable;

  if (!isPrefix(prefix)) {
    throw new Error(
      `${describe(extension)}: "${prefix}" must be letters and digits, ` +
        'starting with a lowercase letter, e.g. "seo".',
    );
  }

  // Also the table's own columns and methods (`index`, ...)
  if (prefix in table) {
    throw new Error(
      `${describe(extension)}: "${prefix}" is already used in the table, e.g. by a column. ` +
        'Use another key for the plugin.',
    );
  }
}

/** Keys can't be fields of the table, and two keys can't make the same database column. */
function checkGroups(
  base: AnyTableClass,
  groups: Record<string, ColumnGroup>,
): void {
  const fields = new (base as unknown as new () => object)();
  const names = new Map<string, string>();

  for (const [key, group] of Object.entries(groups)) {
    if (key in fields) {
      throw new Error(
        `"${key}" can't be a plugin's key: "${base.tableName}" has a field with that name.`,
      );
    }

    for (const { name } of Object.values(group)) {
      const other = names.get(name);

      if (other) {
        throw new Error(
          `The plugins "${other}" and "${key}" both add the column "${name}" to "${base.tableName}".`,
        );
      }

      names.set(name, key);
    }
  }
}

function checkColumn(
  extension: AnyTableExtension,
  prefix: string,
  field: string,
  column: AnyColumn,
): void {
  const { name, primaryKey, notNull, default: databaseDefault } = column.config;
  const where = `${describe(extension)}: "${field}"`;
  const generated = extensionColumnName(prefix, field);

  if (name !== undefined) {
    throw new Error(
      `${where} can't have its own database name ("${name}"): it's always "${generated}".`,
    );
  }

  checkDatabaseName(generated, where);

  if (
    listColumns(extension.extendedTable.table).some(
      (existing) => existing.name === generated,
    )
  ) {
    throw new Error(
      `${where}: the table already has a database column "${generated}".`,
    );
  }

  if (primaryKey) {
    throw new Error(`${where} can't be a primary key: the table has its own.`);
  }

  if (notNull && databaseDefault === undefined) {
    throw new Error(
      `${where} must be nullable or have a database default: ` +
        `the table has rows, and gets new ones, that don't set it.`,
    );
  }
}

/** `ProductExt (extends "products")`, for messages. */
function describe(extension: AnyTableExtension): string {
  return `${extension.name || 'An extension'} (extends "${getTableName(extension.extendedTable.table)}")`;
}
