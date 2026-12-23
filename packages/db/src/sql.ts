import { sql as kyselySql } from 'kysely';
import type { AnyColumn } from './columnSchema.js';
import type { InferColumnValue } from './types.js';
import {
  columnRef,
  encodeValue,
  type EncodingContext,
} from './internal/encoding.js';

/**
 * A piece of SQL: a condition (`eq(orders.status, 'paid')`), a raw fragment
 * (sql`now()`), or a value for `insert()` / `update()`.
 *
 * It's built lazily when the query is compiled, by whatever engine the db
 * uses; consumers only combine it with the helpers below.
 */
export class SqlExpression<T = unknown> {
  declare readonly _type: T;

  /** @internal Builds the engine expression. */
  readonly build: (eb: any, ctx: EncodingContext) => any;

  constructor(build: (eb: any, ctx: EncodingContext) => any) {
    this.build = build;
  }
}

export function isSqlExpression(value: unknown): value is SqlExpression {
  return value instanceof SqlExpression;
}

/** A value compared with a column: a plain value, another column, or SQL. */
type Operand<C extends AnyColumn> =
  InferColumnValue<C> | AnyColumn | SqlExpression;

/** Builds the right side of a comparison, encoded for the left column. */
function operand(
  column: AnyColumn,
  value: unknown,
  eb: any,
  ctx: EncodingContext,
): any {
  if (isSqlExpression(value)) return value.build(eb, ctx);
  if (value instanceof Object && 'config' in value && 'table' in value) {
    return eb.ref(columnRef(value as AnyColumn));
  }
  return eb.val(encodeValue(column, value, ctx));
}

function compare(op: string) {
  return <C extends AnyColumn>(column: C, value: Operand<C>) =>
    new SqlExpression<boolean>((eb, ctx) =>
      eb(eb.ref(columnRef(column)), op, operand(column, value, eb, ctx)),
    );
}

/** `column = value` (or another column / SQL). */
export const eq = compare('=');
/** `column <> value`. */
export const ne = compare('<>');
/** `column > value`. */
export const gt = compare('>');
/** `column >= value`. */
export const gte = compare('>=');
/** `column < value`. */
export const lt = compare('<');
/** `column <= value`. */
export const lte = compare('<=');
/** `column LIKE pattern`. */
export const like = compare('like');
/** `column ILIKE pattern` (case-insensitive; not supported by every database). */
export const ilike = compare('ilike');

/** A query with `select()`, which can be a part of another query's condition: `T` is what its only field has. */
export interface Subquery<T> extends PromiseLike<Record<string, T>[]> {
  /** @internal Builds it for the engine. */
  toSubquery(): any;
}

function isSubquery(value: object): value is Subquery<unknown> {
  return 'toSubquery' in value;
}

/**
 * `column IN (...)`: a list of values, where an empty one matches nothing, or a query for them:
 *
 *   inArray(product.id, db.query(Images).select((image) => ({ id: image.productId })))
 */
export function inArray<C extends AnyColumn>(
  column: C,
  values: readonly InferColumnValue<C>[] | Subquery<InferColumnValue<C>>,
): SqlExpression<boolean> {
  if (isSubquery(values)) {
    return new SqlExpression((eb) =>
      eb(eb.ref(columnRef(column)), 'in', values.toSubquery()),
    );
  }

  return new SqlExpression((eb, ctx) =>
    values.length === 0
      ? eb.lit(false)
      : eb(
          eb.ref(columnRef(column)),
          'in',
          values.map((v) => eb.val(encodeValue(column, v, ctx))),
        ),
  );
}

/** `column NOT IN (...)`. An empty list matches everything. */
export function notInArray<C extends AnyColumn>(
  column: C,
  values: readonly InferColumnValue<C>[],
): SqlExpression<boolean> {
  return new SqlExpression((eb, ctx) =>
    values.length === 0
      ? eb.lit(true)
      : eb(
          eb.ref(columnRef(column)),
          'not in',
          values.map((v) => eb.val(encodeValue(column, v, ctx))),
        ),
  );
}

/** `column IS NULL`. */
export function isNull(column: AnyColumn): SqlExpression<boolean> {
  return new SqlExpression((eb) => eb(eb.ref(columnRef(column)), 'is', null));
}

/** `column IS NOT NULL`. */
export function isNotNull(column: AnyColumn): SqlExpression<boolean> {
  return new SqlExpression((eb) =>
    eb(eb.ref(columnRef(column)), 'is not', null),
  );
}

/** All conditions must hold. `undefined` entries are skipped (handy for optional filters). */
export function and(
  ...conditions: (SqlExpression<boolean> | undefined)[]
): SqlExpression<boolean> {
  const list = conditions.filter((c): c is SqlExpression<boolean> => !!c);
  return new SqlExpression((eb, ctx) =>
    list.length === 0
      ? eb.lit(true)
      : eb.and(list.map((c) => c.build(eb, ctx))),
  );
}

/** At least one condition must hold. `undefined` entries are skipped. */
export function or(
  ...conditions: (SqlExpression<boolean> | undefined)[]
): SqlExpression<boolean> {
  const list = conditions.filter((c): c is SqlExpression<boolean> => !!c);
  return new SqlExpression((eb, ctx) =>
    list.length === 0
      ? eb.lit(false)
      : eb.or(list.map((c) => c.build(eb, ctx))),
  );
}

/**
 * The database's current time, `ms` later: for times that several processes
 * compare, whose clocks may differ.
 *
 *   db.update(Jobs).set({ lockedUntil: databaseTime(60_000) })
 *   lte(jobs.runAt, databaseTime())
 */
export function databaseTime(ms = 0): SqlExpression<Date> {
  if (!Number.isFinite(ms)) {
    throw new Error(`Not a number of milliseconds: ${ms}.`);
  }

  return new SqlExpression((_eb, ctx) => ctx.dialect.timeAfter(ms));
}

/** Negates a condition. */
export function not(condition: SqlExpression<boolean>): SqlExpression<boolean> {
  return new SqlExpression((eb, ctx) => eb.not(condition.build(eb, ctx)));
}

/**
 * Raw SQL. Interpolated columns become column references, other
 * `SqlExpression`s are embedded, and anything else becomes a parameter:
 *
 *   sql`now()`
 *   sql<number>`${orders.total} * 1.1`
 */
export function sql<T = unknown>(
  strings: TemplateStringsArray,
  ...values: unknown[]
): SqlExpression<T> {
  return new SqlExpression((eb, ctx) =>
    kyselySql(
      strings,
      ...values.map((v) => {
        if (isSqlExpression(v)) return v.build(eb, ctx);
        if (v instanceof Object && 'config' in v && 'table' in v) {
          return kyselySql.ref(columnRef(v as AnyColumn));
        }
        return v;
      }),
    ),
  );
}
