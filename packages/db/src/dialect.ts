import type { Expression, Kysely, RawBuilder } from 'kysely';
import type { ColumnType } from './columnTypes.js';
import type { GeneratedValue } from './generatedDefaults.js';
import type { QualifiedName } from './namespaces.js';

/** What a unique constraint or a foreign key refused, with database names. */
export interface ConstraintViolation {
  kind: 'unique' | 'foreign_key';
  /** The table that has the constraint. */
  table: string;
  columns: string[];
  /** The refused value as text, if the database tells. */
  value?: string | undefined;
}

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
  /**
   * A value read from a JSON object the database built (relations loaded
   * with `.with()`) → the JS value for the column type. Not called for `null`.
   */
  fromJson(type: ColumnType, value: unknown): unknown;
  /** A JS value → the native value the database client expects. Not called for `null`. */
  toNative(type: ColumnType, value: unknown): unknown;
  /**
   * Turns a subquery into one JSON object: its first row, or `null` when it
   * has none (`jsonObjectFrom` of Kysely's dialect helpers).
   */
  jsonObject(subquery: Expression<unknown>): RawBuilder<unknown>;
  /**
   * Turns a subquery into a JSON array of its rows, `[]` when it has none
   * (`jsonArrayFrom` of Kysely's dialect helpers).
   */
  jsonArray(subquery: Expression<unknown>): RawBuilder<unknown>;
  /** What a constraint refused, if that's what an error from the database client is about. */
  constraintViolation(error: unknown): ConstraintViolation | undefined;
  /** What to end a select with to lock its rows, e.g. `for update`. */
  readonly rowLock: string;
  /**
   * What to add to `rowLock` to skip rows that others have locked, e.g.
   * `skip locked`. Absent if the database can't: rows are waited for then.
   */
  readonly skipLocked?: string;
  /**
   * The database's current time, `ms` later (0: now). Machines' clocks may
   * differ, so times that several processes compare come from the database.
   */
  timeAfter(ms: number): RawBuilder<Date>;
  /** The SQL expression for a generated default, e.g. `'uuid'` → `gen_random_uuid()`. */
  generatedDefault(value: GeneratedValue): string;
  /**
   * Where a table or index of a namespace lives: a schema
   * (`{ schema: 'shop', name: 'products' }`) or a prefixed name
   * (`{ name: 'shop_products' }`).
   */
  qualify(namespace: string, name: string): QualifiedName;
  /** SQL that creates a namespace if it doesn't exist; `undefined` when there's nothing to create (prefixes). */
  createNamespace(namespace: string): string | undefined;
  /** SQL that renames a namespace, with everything in it. */
  renameNamespace(from: string, to: string): string;
  /** SQL that drops an empty namespace; `undefined` when there's nothing to drop (prefixes). */
  dropNamespace(namespace: string): string | undefined;
}

/** @internal What the query builders run with: the engine and the dialect. */
export interface DbRuntime {
  readonly executor: Kysely<any>;
  readonly dialect: Dialect;
}
