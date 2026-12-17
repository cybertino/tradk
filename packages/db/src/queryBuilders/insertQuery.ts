import { sql } from 'kysely';
import { runChange } from '../constraintError.js';
import type { DbRuntime } from '../dialect.js';
import { tableRef } from '../namespaces.js';
import type {
  AnyColumn,
  ColumnsOf,
  CompiledQuery,
  InferColumnWrite,
  InferInsertModel,
  InferSelection,
  InferSelectModel,
  SelectedFields,
} from '../types.js';
import {
  getPrimaryKey,
  getTableColumns,
  getTableName,
  listColumns,
  type AnyTable,
} from '../tableSchema.js';
import {
  aliasedColumns,
  buildRow,
  checkFieldsFrom,
  encodeRow,
  selectionOf,
} from '../internal/encoding.js';
import { flattenFields, getPath, setPath } from '../internal/fields.js';

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------

/** One row passed to `values()`: `notNull()` columns without a default are required. */
export type InferInsert<TTable extends AnyTable> = InferInsertModel<TTable>;

/**
 * Values for `ON CONFLICT ... DO UPDATE SET`. Besides values and SQL, a
 * value can be a column, e.g. one of the `excluded` columns.
 */
export type InsertSet<TTable extends AnyTable> = {
  [K in keyof ColumnsOf<TTable>]?: ColumnsOf<TTable>[K] extends AnyColumn
    ? InferColumnWrite<ColumnsOf<TTable>[K]> | AnyColumn
    : {
        [F in keyof ColumnsOf<TTable>[K]]?:
          InferColumnWrite<ColumnsOf<TTable>[K][F]> | AnyColumn;
      };
};

export type ConflictTarget = AnyColumn | AnyColumn[];

export type OnConflict<TTable extends AnyTable> =
  | { action: 'nothing'; target?: ConflictTarget }
  | { action: 'update'; target: ConflictTarget; set: InsertSet<TTable> };

/** Collected query state that is compiled to SQL. */
export interface InsertConfig<TTable extends AnyTable = AnyTable> {
  table: TTable;
  values: InferInsert<TTable>[];
  onConflict?: OnConflict<TTable>;
  returning?: SelectedFields;
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

/**
 * Step 1: `db.insert(table)`.
 * Only exposes `values()`, so an insert can't be run without rows.
 */
export class InsertBuilder<TTable extends AnyTable> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly table: TTable,
  ) {}

  values(
    values: InferInsert<TTable> | InferInsert<TTable>[],
  ): InsertQuery<TTable> {
    const rows = Array.isArray(values) ? values : [values];
    if (rows.length === 0) {
      throw new Error(
        `insert(${getTableName(this.table)}).values() needs at least one row.`,
      );
    }
    return new InsertQuery(this.runtime, { table: this.table, values: rows });
  }
}

/**
 * Step 2: the actual query. Resolves to `void` unless `returning()` is
 * called, in which case it resolves to the returned rows.
 */
export class InsertQuery<
  TTable extends AnyTable,
  TResult = void,
> implements PromiseLike<TResult> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly config: InsertConfig<TTable>,
  ) {}

  onConflictDoNothing(config?: { target?: ConflictTarget }): this {
    this.config.onConflict = { action: 'nothing', target: config?.target };
    return this;
  }

  /**
   * On a conflict, update the existing row. `set` can be a callback that
   * receives the row that failed to insert (`excluded`), so multi-row
   * inserts update each row with its own values:
   *
   *   .onConflictDoUpdate({
   *     target: counters.key,
   *     set: (excluded) => ({ count: sql`${counters.count} + ${excluded.count}` }),
   *   })
   *
   * For the common case, `db.upsert()` is shorter.
   */
  onConflictDoUpdate(config: {
    target: ConflictTarget;
    set:
      InsertSet<TTable> | ((excluded: ColumnsOf<TTable>) => InsertSet<TTable>);
  }): this {
    const set =
      typeof config.set === 'function'
        ? config.set(
            aliasedColumns(this.config.table, 'excluded') as ColumnsOf<TTable>,
          )
        : config.set;
    this.config.onConflict = { action: 'update', target: config.target, set };
    return this;
  }

  /** Return all columns of the inserted rows. */
  returning(): InsertQuery<TTable, InferSelectModel<TTable>[]>;
  /**
   * Return only the given fields, picked from the table's columns:
   * `returning((t) => ({ id: t.id }))`.
   */
  returning<TFields extends SelectedFields>(
    fields: TFields | ((columns: ColumnsOf<TTable>) => TFields),
  ): InsertQuery<TTable, InferSelection<TFields>[]>;
  returning(
    fields?: SelectedFields | ((columns: any) => SelectedFields),
  ): InsertQuery<TTable, any> {
    const columns = getTableColumns(this.config.table);
    this.config.returning =
      typeof fields === 'function' ? fields(columns) : (fields ?? columns);
    return this as InsertQuery<TTable, any>;
  }

  toSQL(): CompiledQuery {
    const { sql, parameters } = this.build().query.compile();
    return { sql, params: [...parameters] };
  }

  async execute(): Promise<TResult> {
    const { query, fields } = this.build();
    const rows = await runChange(this.runtime, this.config.table, 'write', () =>
      query.execute(),
    );
    return (
      fields
        ? rows.map((row) => buildRow(fields, row, this.runtime))
        : undefined
    ) as TResult;
  }

  then<TOk = TResult, TErr = never>(
    onFulfilled?: ((value: TResult) => TOk | PromiseLike<TOk>) | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }

  private build() {
    return buildInsert(this.runtime, this.config);
  }
}

/** Compiles an insert config (shared by `insert()` and `upsert()`). */
function buildInsert(runtime: DbRuntime, config: InsertConfig) {
  const { table, values, onConflict, returning } = config;
  const columns = getTableColumns(table);

  // Columns not given get their app-side default (`.default(() => ...)`).
  const rows = values.map((row) =>
    encodeRow(
      table,
      columns,
      row as Record<string, unknown>,
      (column) => column.config.defaultFn?.(),
      runtime,
    ),
  );

  // Inserts can't be aliased; `returning` still reads `products.id` because
  // the dialect keeps the plain name inside its schema.
  let query: any = runtime.executor
    .insertInto(tableRef(runtime.dialect, table))
    .values(withDefaults(rows, table));

  if (onConflict) {
    const target = onConflict.target
      ? toColumnList(onConflict.target).map((c) => c.name)
      : undefined;
    query = query.onConflict((oc: any) => {
      const builder = target ? oc.columns(target) : oc;
      return onConflict.action === 'nothing'
        ? builder.doNothing()
        : builder.doUpdateSet(
            encodeRow(
              table,
              columns,
              onConflict.set as Record<string, unknown>,
              () => undefined,
              runtime,
            ),
          );
    });
  }

  let fields;
  if (returning) {
    fields = flattenFields(returning);
    checkFieldsFrom(fields, table);
    query = query.returning(selectionOf(fields));
  }

  return { query, fields };
}

/** SQL has no rows without columns, so if no row has any, they get one with its default. */
function withDefaults(
  rows: Record<string, unknown>[],
  table: AnyTable,
): Record<string, unknown>[] {
  if (rows.some((row) => Object.keys(row).length > 0)) {
    return rows;
  }

  const [column] = listColumns(table);

  return rows.map(() => ({ [column!.name]: sql`default` }));
}

function toColumnList(target: ConflictTarget): AnyColumn[] {
  return Array.isArray(target) ? target : [target];
}

// ---------------------------------------------------------------------------
// Upsert
// ---------------------------------------------------------------------------

/**
 * Step 1: `db.upsert(table)`.
 * Only exposes `values()`, so an upsert can't be run without rows.
 */
export class UpsertBuilder<TTable extends AnyTable> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly table: TTable,
  ) {}

  values(
    values: InferInsert<TTable> | InferInsert<TTable>[],
  ): UpsertQuery<TTable> {
    const rows = Array.isArray(values) ? values : [values];
    if (rows.length === 0) {
      throw new Error(
        `upsert(${getTableName(this.table)}).values() needs at least one row.`,
      );
    }
    return new UpsertQuery(this.runtime, this.table, rows);
  }
}

/**
 * Inserts rows, or updates them when they already exist:
 *
 *   await db.upsert(Customer).values({ id, name });
 *   // insert ... on conflict (id) do update set name = excluded.name
 *
 * By default the conflict target is the primary key and every column you
 * passed (except the target) is updated from the new row. Change either
 * with `.on()` / `.update()`. Columns with `.onUpdate()` are refreshed too.
 */
export class UpsertQuery<
  TTable extends AnyTable,
  TResult = void,
> implements PromiseLike<TResult> {
  private target?: AnyColumn[];
  private updateColumns?: AnyColumn[];
  private returningFields?: SelectedFields;

  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly table: TTable,
    protected readonly rows: InferInsert<TTable>[],
  ) {}

  /** The unique columns that identify an existing row (default: the primary key). */
  on(columns: (columns: ColumnsOf<TTable>) => AnyColumn | AnyColumn[]): this {
    this.target = toColumnList(columns(getTableColumns(this.table)));
    return this;
  }

  /** The columns to update on a conflict (default: every column passed in `values()`). */
  update(
    columns: (columns: ColumnsOf<TTable>) => AnyColumn | AnyColumn[],
  ): this {
    this.updateColumns = toColumnList(columns(getTableColumns(this.table)));
    return this;
  }

  /** Return all columns of the inserted or updated rows. */
  returning(): UpsertQuery<TTable, InferSelectModel<TTable>[]>;
  /** Return only the given fields: `returning((t) => ({ id: t.id }))`. */
  returning<TFields extends SelectedFields>(
    fields: TFields | ((columns: ColumnsOf<TTable>) => TFields),
  ): UpsertQuery<TTable, InferSelection<TFields>[]>;
  returning(
    fields?: SelectedFields | ((columns: any) => SelectedFields),
  ): UpsertQuery<TTable, any> {
    const columns = getTableColumns(this.table);
    this.returningFields =
      typeof fields === 'function' ? fields(columns) : (fields ?? columns);
    return this as UpsertQuery<TTable, any>;
  }

  toSQL(): CompiledQuery {
    const { sql, parameters } = this.build().query.compile();
    return { sql, params: [...parameters] };
  }

  async execute(): Promise<TResult> {
    const { query, fields } = this.build();
    const rows = await runChange(this.runtime, this.table, 'write', () =>
      query.execute(),
    );
    return (
      fields
        ? rows.map((row) => buildRow(fields, row, this.runtime))
        : undefined
    ) as TResult;
  }

  then<TOk = TResult, TErr = never>(
    onFulfilled?: ((value: TResult) => TOk | PromiseLike<TOk>) | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }

  private build() {
    const table = this.table;
    const name = getTableName(table);
    const fields = flattenFields(getTableColumns(table));

    const target = this.target ?? getPrimaryKey(table);
    if (target.length === 0) {
      throw new Error(
        `upsert(${name}): the table has no primary key. Choose the conflict columns with .on().`,
      );
    }

    // Default: every column passed in any row, except the conflict target.
    const isPassed = (path: string[]) =>
      this.rows.some(
        (row) => getPath(row as Record<string, unknown>, path) !== undefined,
      );

    const update =
      this.updateColumns ??
      fields
        .filter(
          ({ path, column }) => isPassed(path) && !target.includes(column),
        )
        .map(({ column }) => column);

    if (
      update.some((column) => !fields.some((field) => field.column === column))
    ) {
      throw new Error(
        `upsert(${name}): .update() columns must be columns of "${name}".`,
      );
    }

    // `col = excluded.col` for each updated column, plus `.onUpdate()` values.
    const excluded = aliasedColumns(table, 'excluded');
    const set: Record<string, unknown> = {};

    for (const { path, column } of fields) {
      if (update.includes(column)) {
        setPath(set, path, getPath(excluded, path));
      } else if (column.config.onUpdateFn && !target.includes(column)) {
        setPath(set, path, column.config.onUpdateFn());
      }
    }

    return buildInsert(this.runtime, {
      table,
      values: this.rows,
      // Nothing to update (e.g. only key columns passed): just keep the existing row.
      onConflict:
        Object.keys(set).length === 0
          ? { action: 'nothing', target }
          : { action: 'update', target, set: set as InsertSet<TTable> },
      returning: this.returningFields,
    });
  }
}
