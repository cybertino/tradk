import { sql, type Expression, type RawBuilder } from 'kysely';
import { jsonArrayFrom, jsonObjectFrom } from 'kysely/helpers/postgres';
import type {
  ColumnType,
  ConstraintViolation,
  Dialect,
  GeneratedValue,
  QualifiedName,
} from '@tradk/db';
import { PgDataType } from './dataTypes.js';

/** `numeric` / `bigint` arrive from node-postgres as strings. */
const toNumber = (value: unknown) =>
  typeof value === 'string' ? Number(value) : value;

/** `date` arrives as a local-midnight Date; keep it as 'YYYY-MM-DD'. */
const dateToString = (value: unknown) => {
  if (!(value instanceof Date)) return value;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())}`;
};

/** The parts of a node-postgres error about a constraint. */
interface PgConstraintError {
  code: string;
  table: string;
  detail?: string;
}

const CONSTRAINT_KINDS: Record<string, ConstraintViolation['kind']> = {
  '23505': 'unique',
  '23503': 'foreign_key',
};

function isConstraintError(error: unknown): error is PgConstraintError {
  const { code, table } = (error ?? {}) as Partial<PgConstraintError>;

  return (
    typeof code === 'string' &&
    code in CONSTRAINT_KINDS &&
    typeof table === 'string'
  );
}

/**
 * PostgreSQL: native types for the generic column types, and value
 * conversion for node-postgres.
 */
export const postgresDialect: Dialect = {
  name: 'postgres',

  /** Each namespace is a schema: `"shop"."products"`. */
  qualify(namespace: string, name: string): QualifiedName {
    return { schema: namespace, name };
  },

  createNamespace(namespace: string): string {
    return `create schema if not exists "${namespace}"`;
  },

  renameNamespace(from: string, to: string): string {
    return `alter schema "${from}" rename to "${to}"`;
  },

  /** Without `cascade`, so it fails if something is left in the schema. */
  dropNamespace(namespace: string): string {
    return `drop schema "${namespace}"`;
  },

  /** Other transactions can still refer to the rows: `for update` would block inserts with a foreign key to them. */
  timeAfter(ms: number): RawBuilder<Date> {
    return ms === 0
      ? sql<Date>`now()`
      : sql<Date>`now() + ${ms} * interval '1 millisecond'`;
  },

  rowLock: 'for no key update',
  skipLocked: 'skip locked',

  constraintViolation(error: unknown): ConstraintViolation | undefined {
    if (!isConstraintError(error)) {
      return undefined;
    }

    // `Key (facet_id, code)=(1, red) already exists.`, where the words may be translated
    const [, columns = '', value] =
      error.detail?.match(/\((.*?)\)=\((.*)\)/s) ?? [];

    return {
      kind: CONSTRAINT_KINDS[error.code]!,
      table: error.table,
      columns: columns.split(', ').map((column) => column.replaceAll('"', '')),
      value,
    };
  },

  generatedDefault(value: GeneratedValue): string {
    switch (value) {
      case 'uuid':
        return 'gen_random_uuid()';

      case 'now':
        return 'now()';
    }
  },

  nativeType(type: ColumnType): string {
    switch (type.kind) {
      case 'uuid':
        return PgDataType.UUID;
      case 'string':
        return type.length !== undefined
          ? `${PgDataType.VARCHAR}(${type.length})`
          : PgDataType.VARCHAR;
      case 'text':
        return PgDataType.TEXT;
      case 'integer':
        return type.autoIncrement ? PgDataType.SERIAL : PgDataType.INTEGER;
      case 'bigint':
        return type.autoIncrement ? PgDataType.BIGSERIAL : PgDataType.BIGINT;
      case 'decimal':
        if (type.precision === undefined) return PgDataType.NUMERIC;
        return type.scale === undefined
          ? `${PgDataType.NUMERIC}(${type.precision})`
          : `${PgDataType.NUMERIC}(${type.precision}, ${type.scale})`;
      case 'float':
        return PgDataType.REAL;
      case 'double':
        return PgDataType.DOUBLE_PRECISION;
      case 'boolean':
        return PgDataType.BOOLEAN;
      case 'date':
        return PgDataType.DATE;
      case 'time':
        return PgDataType.TIME;
      case 'timestamp':
        return type.withTimezone
          ? PgDataType.TIMESTAMPTZ
          : PgDataType.TIMESTAMP;
      case 'json':
        return PgDataType.JSONB;
    }
  },

  fromNative(type: ColumnType, value: unknown): unknown {
    switch (type.kind) {
      case 'bigint':
      case 'decimal':
        return toNumber(value);
      case 'date':
        return dateToString(value);
      default:
        // json / jsonb are already parsed by node-postgres.
        return value;
    }
  },

  /** `to_json` writes timestamps as ISO strings and numbers as JSON numbers. */
  fromJson(type: ColumnType, value: unknown): unknown {
    switch (type.kind) {
      case 'timestamp':
        return new Date(value as string);
      case 'bigint':
      case 'decimal':
        return toNumber(value);
      default:
        return value;
    }
  },

  jsonObject(subquery: Expression<unknown>): RawBuilder<unknown> {
    return jsonObjectFrom(subquery);
  },

  jsonArray(subquery: Expression<unknown>): RawBuilder<unknown> {
    return jsonArrayFrom(subquery);
  },

  toNative(type: ColumnType, value: unknown): unknown {
    // node-postgres would send a JS array as a Postgres array, not JSON.
    if (type.kind === 'json') return JSON.stringify(value);
    return value;
  },
};
