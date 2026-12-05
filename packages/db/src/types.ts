import type { AnyColumn } from './columnSchema.js';
import type { AnyTable } from './tableSchema.js';
import type { SqlExpression } from './sql.js';

export type { AnyColumn } from './columnSchema.js';

type Simplify<T> = { [K in keyof T]: T[K] } & {};

// ---------------------------------------------------------------------------
// Columns
// ---------------------------------------------------------------------------

/** The TypeScript value type of a column (`$type<T>()` wins if set). */
export type InferColumnValue<C extends AnyColumn> = C['_'] extends {
  $type: infer T;
}
  ? T
  : C['_']['data'];

/** Value type when reading: `null` is possible unless the column is `notNull()`. */
export type InferColumnSelect<C extends AnyColumn> = C['_'] extends {
  joinNullable: true;
}
  ? InferColumnValue<C> | null
  : C['_']['notNull'] extends true
    ? InferColumnValue<C>
    : InferColumnValue<C> | null;

/**
 * Columns of a table joined with `leftJoin()`: their values can be `null`
 * (no matching row), whatever the column's own nullability.
 */
export type JoinNullableColumns<TColumns> = {
  [K in keyof TColumns]: TColumns[K] & { readonly _: { joinNullable: true } };
};

/** Value type when writing: like select, but SQL expressions are allowed too. */
export type InferColumnWrite<C extends AnyColumn> =
  | InferColumnSelect<C>
  | SqlExpression;

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

/** The column definitions of a table, e.g. `{ id: uuid(), status: varchar() }`. */
export type TableColumns = Record<string, AnyColumn>;

/** The columns of a table type. */
export type ColumnsOf<T extends AnyTable> = T['_']['columns'];

/** Columns that must be given on insert: `notNull()` without a default. */
type RequiredInsertKeys<TColumns extends TableColumns> = {
  [K in keyof TColumns]: TColumns[K]['_']['notNull'] extends true
    ? TColumns[K]['_']['hasDefault'] extends true
      ? never
      : K
    : never;
}[keyof TColumns];

type OptionalInsertKeys<TColumns extends TableColumns> = Exclude<
  keyof TColumns,
  RequiredInsertKeys<TColumns>
>;

/** One row as read from the table. */
export type InferSelectModel<T extends AnyTable> = Simplify<{
  [K in keyof ColumnsOf<T>]: InferColumnSelect<ColumnsOf<T>[K]>;
}>;

/** One row as passed to `insert().values()`. */
export type InferInsertModel<T extends AnyTable> = Simplify<
  {
    [K in RequiredInsertKeys<ColumnsOf<T>>]: InferColumnWrite<ColumnsOf<T>[K]>;
  } & {
    [K in OptionalInsertKeys<ColumnsOf<T>>]?: InferColumnWrite<
      ColumnsOf<T>[K]
    >;
  }
>;

/** Columns set by the database or the app (`randomUuid()`, `now()`, `onUpdate()`). */
type GeneratedKeys<TColumns extends TableColumns> = {
  [K in keyof TColumns]: TColumns[K]['_']['isGenerated'] extends true ? K : never;
}[keyof TColumns];

/**
 * A new row as plain values (no SQL expressions): what a function that
 * creates one takes. Generated columns are left out; columns that are
 * `notNull()` without a default are required, the rest optional.
 */
export type InferNewRow<T extends AnyTable> = Simplify<
  {
    [K in Exclude<RequiredInsertKeys<ColumnsOf<T>>, GeneratedKeys<ColumnsOf<T>>>]: InferColumnSelect<
      ColumnsOf<T>[K]
    >;
  } & {
    [K in Exclude<OptionalInsertKeys<ColumnsOf<T>>, GeneratedKeys<ColumnsOf<T>>>]?: InferColumnSelect<
      ColumnsOf<T>[K]
    >;
  }
>;

/** Values passed to `update().set()`: any subset of the columns. */
export type InferUpdateModel<T extends AnyTable> = Simplify<{
  [K in keyof ColumnsOf<T>]?: InferColumnWrite<ColumnsOf<T>[K]>;
}>;

// ---------------------------------------------------------------------------
// Selections
// ---------------------------------------------------------------------------

/** What can be selected / returned: columns, possibly nested in objects. */
export type SelectedFields = { [key: string]: AnyColumn | SelectedFields };

/** Turns a selection (or a table's columns) into the type of one result row. */
export type InferSelection<S> = Simplify<{
  [K in keyof S]: S[K] extends AnyColumn
    ? InferColumnSelect<S[K]>
    : InferSelection<S[K]>;
}>;

// ---------------------------------------------------------------------------
// SQL
// ---------------------------------------------------------------------------

export type { SqlExpression } from './sql.js';

export interface CompiledQuery {
  sql: string;
  params: unknown[];
}
