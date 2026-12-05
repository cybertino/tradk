import { expressionBuilder } from 'kysely';
import type { AnyColumn } from '../columnSchema.js';
import { getTableColumns, getTableName, type AnyTable } from '../tableSchema.js';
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
  const out: Record<string, AnyColumn> = {};
  const columns = getTableColumns(table) as Record<string, AnyColumn>;
  for (const [key, column] of Object.entries(columns)) {
    out[key] = Object.create(column, { [AliasKey]: { value: alias } });
  }
  return out;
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

/** Whether a value is a column (including aliased columns). */
export function isColumn(value: unknown): value is AnyColumn {
  return (
    typeof value === 'object' &&
    value !== null &&
    'config' in value &&
    'table' in value
  );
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

export interface FlatField {
  /** Path of keys in the result object, e.g. ['customer', 'name']. */
  path: string[];
  /** Column alias in SQL (unique per query). */
  alias: string;
  column: AnyColumn;
}

/** Flattens `{ a: col, b: { c: col } }` into fields with paths and aliases. */
export function flattenFields(
  fields: SelectedFields,
  prefix: string[] = [],
): FlatField[] {
  const out: FlatField[] = [];
  for (const [key, value] of Object.entries(fields)) {
    const path = [...prefix, key];
    if (value && typeof value === 'object' && 'config' in value) {
      out.push({ path, alias: path.join('.'), column: value as AnyColumn });
    } else {
      out.push(...flattenFields(value as SelectedFields, path));
    }
  }
  return out;
}

/** Builds the nested result object from a flat row, decoding each value. */
export function buildRow(
  fields: FlatField[],
  row: Record<string, unknown>,
  ctx: EncodingContext,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const field of fields) {
    let node = result;
    for (const key of field.path.slice(0, -1)) {
      node = (node[key] ??= {}) as Record<string, unknown>;
    }
    node[field.path[field.path.length - 1]!] = decodeValue(
      field.column,
      row[field.alias],
      ctx,
    );
  }
  return result;
}

/** Throws if a selected column isn't from the query's table. */
export function checkFieldsFrom(
  fields: FlatField[],
  tables: AnyTable | AnyTable[],
): void {
  const allowed = Array.isArray(tables) ? tables : [tables];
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
 * Maps `{ key: value }` (column keys) to `{ db_name: encoded }`, rejecting
 * unknown keys. `fill` adds values for columns that weren't given (e.g.
 * `.default(() => ...)` on insert, `.onUpdate(() => ...)` on update).
 */
export function encodeRow(
  table: AnyTable,
  columns: Record<string, AnyColumn>,
  row: Record<string, unknown>,
  fill: (column: AnyColumn) => unknown,
  ctx: EncodingContext,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(row)) {
    if (!(key in columns)) {
      throw new Error(`"${getTableName(table)}" has no column "${key}".`);
    }
  }
  for (const [key, column] of Object.entries(columns)) {
    let value = row[key];
    if (value === undefined) value = fill(column);
    if (value !== undefined) out[column.name] = writeValue(column, value, ctx);
  }
  return out;
}
