import type { Kysely } from 'kysely';
import type { ColumnType } from './columnTypes.js';

/**
 * What a database package (e.g. `@tradk/postgres`) provides so that tables,
 * defined with generic column types, work on that database.
 */
export interface Dialect {
  readonly name: string;
  /** The native type for DDL, e.g. `{ kind: 'string', length: 64 }` → `varchar(64)`. */
  nativeType(type: ColumnType): string;
  /** A native value (as read from the database) → the JS value for the column type. Not called for `null`. */
  fromNative(type: ColumnType, value: unknown): unknown;
  /** A JS value → the native value the database client expects. Not called for `null`. */
  toNative(type: ColumnType, value: unknown): unknown;
}

/** @internal What the query builders run with: the engine and the dialect. */
export interface DbRuntime {
  readonly executor: Kysely<any>;
  readonly dialect: Dialect;
}
