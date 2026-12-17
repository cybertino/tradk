import { runChange } from '../constraintError.js';
import type { DbRuntime } from '../dialect.js';
import { tableSource } from '../namespaces.js';
import type {
  ColumnsOf,
  CompiledQuery,
  InferSelection,
  InferSelectModel,
  InferUpdateModel,
  SelectedFields,
} from '../types.js';
import type { SqlExpression } from '../sql.js';
import {
  getTableColumns,
  getTableName,
  type AnyTable,
} from '../tableSchema.js';
import {
  buildRow,
  checkFieldsFrom,
  encodeRow,
  selectionOf,
} from '../internal/encoding.js';
import { flattenFields } from '../internal/fields.js';

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------

/** Values passed to `set()`: any subset of the table's columns. */
export type UpdateSet<TTable extends AnyTable> = InferUpdateModel<TTable>;

/** Collected query state that is compiled to SQL. */
export interface UpdateConfig<TTable extends AnyTable = AnyTable> {
  table: TTable;
  set: UpdateSet<TTable>;
  where?: SqlExpression;
  returning?: SelectedFields;
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

/**
 * Step 1: `db.update(table)`.
 * Only exposes `set()`, so an update can't be run without values.
 */
export class UpdateBuilder<TTable extends AnyTable> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly table: TTable,
  ) {}

  set(values: UpdateSet<TTable>): UpdateQuery<TTable> {
    return new UpdateQuery(this.runtime, { table: this.table, set: values });
  }
}

/**
 * Step 2: the actual query. Resolves to `void` unless `returning()` is
 * called, in which case it resolves to the updated rows.
 */
export class UpdateQuery<
  TTable extends AnyTable,
  TResult = void,
> implements PromiseLike<TResult> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly config: UpdateConfig<TTable>,
  ) {}

  /** Without `where()`, every row in the table is updated. */
  where(
    condition: SqlExpression | ((columns: ColumnsOf<TTable>) => SqlExpression),
  ): this {
    this.config.where =
      typeof condition === 'function'
        ? condition(getTableColumns(this.config.table))
        : condition;
    return this;
  }

  /** Return all columns of the updated rows. */
  returning(): UpdateQuery<TTable, InferSelectModel<TTable>[]>;
  /**
   * Return only the given fields, picked from the table's columns:
   * `returning((t) => ({ id: t.id }))`.
   */
  returning<TFields extends SelectedFields>(
    fields: TFields | ((columns: ColumnsOf<TTable>) => TFields),
  ): UpdateQuery<TTable, InferSelection<TFields>[]>;
  returning(
    fields?: SelectedFields | ((columns: any) => SelectedFields),
  ): UpdateQuery<TTable, any> {
    const columns = getTableColumns(this.config.table);
    this.config.returning =
      typeof fields === 'function' ? fields(columns) : (fields ?? columns);
    return this as UpdateQuery<TTable, any>;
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
    const { table, set, where, returning } = this.config;
    const columns = getTableColumns(table);

    // Columns not given get their app-side update value (`.onUpdate(() => ...)`).
    const values = encodeRow(
      table,
      columns,
      set as Record<string, unknown>,
      (column) => column.config.onUpdateFn?.(),
      this.runtime,
    );
    if (Object.keys(values).length === 0) {
      throw new Error(`update(${getTableName(table)}).set() has no values.`);
    }

    let query: any = this.runtime.executor
      .updateTable(tableSource(this.runtime.dialect, table))
      .set(values as any);
    if (where) query = query.where((eb: any) => where.build(eb, this.runtime));

    let fields;
    if (returning) {
      fields = flattenFields(returning);
      checkFieldsFrom(fields, table);
      query = query.returning(selectionOf(fields));
    }

    return { query, fields };
  }
}
