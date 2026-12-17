import type { AnyColumn } from './columnSchema.js';
import type { ConstraintViolation, DbRuntime } from './dialect.js';
import { flattenFields, type FlatField } from './internal/fields.js';
import {
  getForeignKeyTarget,
  getTableColumns,
  getTableName,
  type AnyTable,
} from './tableSchema.js';

/**
 * - `taken`: a unique value that another row has;
 * - `missing`: a reference to a row that doesn't exist;
 * - `in_use`: deleting (or renaming) a row that others refer to.
 */
export type ConstraintErrorKind = 'taken' | 'missing' | 'in_use';

interface ConstraintErrorInfo {
  kind: ConstraintErrorKind;
  table: string;
  fields: string[];
  value?: string | undefined;
}

/** An insert, update or delete that a unique constraint or a foreign key refused. */
export class ConstraintError extends Error {
  override readonly name = 'ConstraintError';

  readonly kind: ConstraintErrorKind;
  /** The database name of the table with the row that's taken, missing or in use. */
  readonly table: string;
  /** The written fields that are refused, e.g. `['slug']`. Empty for `in_use`. */
  readonly fields: string[];
  /** For `missing`: what they refer to, as text, e.g. the id. */
  readonly value: string | undefined;

  constructor(
    { kind, table, fields, value }: ConstraintErrorInfo,
    cause?: unknown,
  ) {
    super(describe({ kind, table, fields, value }), { cause });

    this.kind = kind;
    this.table = table;
    this.fields = fields;
    this.value = value;
  }
}

function describe({ kind, table, fields, value }: ConstraintErrorInfo): string {
  switch (kind) {
    case 'taken':
      return `There's already a row in "${table}" with the same ${fields.join(' and ')}.`;

    case 'missing':
      return `"${value}" doesn't exist in "${table}".`;

    case 'in_use':
      return `The row of "${table}" is in use by others.`;
  }
}

/** @internal Runs a statement that changes `table`, with the database's constraint errors as `ConstraintError`. */
export async function runChange(
  runtime: DbRuntime,
  table: AnyTable,
  statement: 'write' | 'delete',
  run: () => Promise<unknown>,
): Promise<Record<string, unknown>[]> {
  try {
    return (await run()) as Record<string, unknown>[];
  } catch (error) {
    const violation = runtime.dialect.constraintViolation(error);

    if (!violation) {
      throw error;
    }

    throw new ConstraintError(errorInfo(table, statement, violation), error);
  }
}

function errorInfo(
  table: AnyTable,
  statement: 'write' | 'delete',
  { kind, table: violated, columns, value }: ConstraintViolation,
): ConstraintErrorInfo {
  const name = getTableName(table);
  const fields = flattenFields(getTableColumns(table)).filter(({ column }) =>
    columns.includes(column.name),
  );
  const fieldNames = fields.map(({ path }) => path.join('.'));

  if (kind === 'unique') {
    return { kind: 'taken', table: name, fields: fieldNames };
  }

  // The foreign key is another table's, or the row it was about is being deleted
  if (statement === 'delete' || violated !== name) {
    return { kind: 'in_use', table: name, fields: [] };
  }

  return {
    kind: 'missing',
    table: referencedTable(table, fields) ?? name,
    fields: fieldNames,
    value,
  };
}

function referencedTable(
  table: AnyTable,
  fields: FlatField[],
): string | undefined {
  const target: AnyColumn[] | undefined = getForeignKeyTarget(
    table,
    fields.map(({ column }) => column),
  );

  return target?.[0]?.table && getTableName(target[0].table);
}
