import { expressionBuilder } from 'kysely';
import type { AnyColumn } from '../columnSchema.js';
import {
  flattenFields,
  getPath,
  isColumn,
  setPath,
  type FlatField,
} from './fields.js';
import {
  baseTable,
  getTableColumns,
  getTableName,
  type AnyTable,
} from '../tableSchema.js';
import type { SelectedFields } from '../types.js';
import type { SqlExpression } from '../sql.js';
import type { Dialect } from '../dialect.js';

/** What encoding needs to know: the dialect of the database in use. */
export interface EncodingContext {
  readonly dialect: Dialect;
}

/** Internal helpers shared by the query builders. Not exported from the package. */

const AliasKey = Symbol('tradk:alias');

/** `"table"."column"` (or `"alias"."column"`) reference for the engine. */
export function columnRef(column: AnyColumn): string {
  if (!column.table) {
    throw new Error(
      `Column "${column.name}" is not part of a table (create it inside defineTable()).`,
    );
  }
  const alias = (column as { [AliasKey]?: string })[AliasKey];
  return `${alias ?? getTableName(column.table)}.${column.name}`;
}

/**
 * The columns of `table` as seen through `alias` (used when a query joins
 * the same table more than once). Each column inherits from the original,
 * so its config and table are unchanged; only its SQL reference differs.
 */
export function aliasedColumns(
  table: AnyTable,
  alias: string,
): Record<string, AnyColumn> {
  const out: Record<string, unknown> = {};

  for (const { path, column } of flattenFields(getTableColumns(table))) {
    setPath(out, path, Object.create(column, { [AliasKey]: { value: alias } }));
  }

  return out as Record<string, AnyColumn>;
}

/** A JS value → what the driver expects for this column. */
export function encodeValue(
  column: AnyColumn,
  value: unknown,
  ctx: EncodingContext,
): unknown {
  if (value === null || value === undefined) return value;
  return ctx.dialect.toNative(column.config.type, value);
}

/** A driver value → the JS value for this column. */
export function decodeValue(
  column: AnyColumn,
  value: unknown,
  ctx: EncodingContext,
): unknown {
  if (value === null || value === undefined) return null;
  return ctx.dialect.fromNative(column.config.type, value);
}

/** A value from a JSON object the database built (`.with()`) → the JS value for this column. */
export function decodeJsonValue(
  column: AnyColumn,
  value: unknown,
  ctx: EncodingContext,
): unknown {
  if (value === null || value === undefined) {
    return null;
  }

  return ctx.dialect.fromJson(column.config.type, value);
}

/**
 * A value for insert/update: SQL expressions are built, columns become
 * column references (e.g. `excluded.name` in an upsert), others are encoded.
 */
export function writeValue(
  column: AnyColumn,
  value: unknown,
  ctx: EncodingContext,
): unknown {
  if (isColumn(value)) {
    return expressionBuilder<any, any>().ref(columnRef(value));
  }
  if (isSqlExpressionLike(value)) {
    return value.build(expressionBuilder<any, any>(), ctx);
  }
  return encodeValue(column, value, ctx);
}

function isSqlExpressionLike(v: unknown): v is SqlExpression {
  // Avoid a runtime import cycle with sql.ts: check the shape.
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { build?: unknown }).build === 'function' &&
    !('config' in v)
  );
}

// ---------------------------------------------------------------------------
// Selections
// ---------------------------------------------------------------------------

/** Builds the nested result object from a flat row, decoding each value. */
export function buildRow(
  fields: FlatField[],
  row: Record<string, unknown>,
  ctx: EncodingContext,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    setPath(
      result,
      field.path,
      decodeValue(field.column, row[field.alias], ctx),
    );
  }
  return result;
}

/** Throws if a selected column isn't from the query's table. */
export function checkFieldsFrom(
  fields: FlatField[],
  tables: AnyTable | AnyTable[],
): void {
  const allowed = (Array.isArray(tables) ? tables : [tables]).map(baseTable);
  for (const field of fields) {
    const table = field.column.table;
    if (!table || !allowed.includes(table)) {
      throw new Error(
        `Field "${field.path.join('.')}" is a column of "${
          table ? getTableName(table) : '?'
        }", which is not part of this query (${allowed
          .map((t) => `"${getTableName(t)}"`)
          .join(', ')}).`,
      );
    }
  }
}

/** Selection callback for Kysely: `"table"."col" as "alias"` for each field. */
export function selectionOf(fields: FlatField[]) {
  return (eb: any) =>
    fields.map((f) => eb.ref(columnRef(f.column)).as(f.alias));
}

// ---------------------------------------------------------------------------
// Writes
// ---------------------------------------------------------------------------

/**
 * Maps `{ key: value }` (column keys, nested for groups) to `{ db_name:
 * encoded }`, rejecting unknown keys. `fill` adds values for columns that
 * weren't given (e.g. `.default(() => ...)` on insert, `.onUpdate(() => ...)`
 * on update).
 */
export function encodeRow(
  table: AnyTable,
  columns: SelectedFields,
  row: Record<string, unknown>,
  fill: (column: AnyColumn) => unknown,
  ctx: EncodingContext,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};

  checkKeys(table, columns, row);

  for (const { path, column } of flattenFields(columns)) {
    const given = getPath(row, path);
    const value = given === undefined ? fill(column) : given;

    if (value !== undefined) out[column.name] = writeValue(column, value, ctx);
  }

  return out;
}

/** Throws if a row has a key that isn't a column, also within a group. */
function checkKeys(
  table: AnyTable,
  columns: SelectedFields,
  row: Record<string, unknown>,
  prefix = '',
): void {
  for (const [key, value] of Object.entries(row)) {
    const column = Object.hasOwn(columns, key) ? columns[key] : undefined;

    if (column === undefined) {
      throw new Error(
        `"${getTableName(table)}" has no column "${prefix}${key}".`,
      );
    }

    if (isColumn(column) || value === undefined) {
      continue;
    }

    if (typeof value !== 'object' || value === null) {
      throw new Error(
        `"${getTableName(table)}": "${prefix}${key}" must be an object with its columns.`,
      );
    }

    checkKeys(
      table,
      column,
      value as Record<string, unknown>,
      `${prefix}${key}.`,
    );
  }
}
