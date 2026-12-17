import { runChange } from '../constraintError.js';
import type { DbRuntime } from '../dialect.js';
import {
  buildRow,
  checkFieldsFrom,
  selectionOf,
} from '../internal/encoding.js';
import { flattenFields } from '../internal/fields.js';
import { tableSource } from '../namespaces.js';
import type { SqlExpression } from '../sql.js';
import { getTableColumns, type AnyTable } from '../tableSchema.js';
import type {
  ColumnsOf,
  CompiledQuery,
  InferSelection,
  InferSelectModel,
  SelectedFields,
} from '../types.js';

/** Collected query state that is compiled to SQL. */
export interface DeleteConfig<TTable extends AnyTable = AnyTable> {
  table: TTable;
  where: SqlExpression;
  returning?: SelectedFields;
}

/**
 * Step 1: `db.delete(table)`.
 * Only exposes `where()`, so a forgotten condition can't empty the table.
 */
export class DeleteBuilder<TTable extends AnyTable> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly table: TTable,
  ) {}

  where(
    condition: SqlExpression | ((columns: ColumnsOf<TTable>) => SqlExpression),
  ): DeleteQuery<TTable> {
    const where =
      typeof condition === 'function'
        ? condition(getTableColumns(this.table))
        : condition;

    return new DeleteQuery(this.runtime, { table: this.table, where });
  }
}

/**
 * Step 2: the actual query. Resolves to `void` unless `returning()` is
 * called, in which case it resolves to the deleted rows.
 */
export class DeleteQuery<
  TTable extends AnyTable,
  TResult = void,
> implements PromiseLike<TResult> {
  /** @internal */
  constructor(
    protected readonly runtime: DbRuntime,
    protected readonly config: DeleteConfig<TTable>,
  ) {}

  /** Return all columns of the deleted rows. */
  returning(): DeleteQuery<TTable, InferSelectModel<TTable>[]>;
  /**
   * Return only the given fields, picked from the table's columns:
   * `returning((t) => ({ id: t.id }))`.
   */
  returning<TFields extends SelectedFields>(
    fields: TFields | ((columns: ColumnsOf<TTable>) => TFields),
  ): DeleteQuery<TTable, InferSelection<TFields>[]>;
  returning(
    fields?: SelectedFields | ((columns: any) => SelectedFields),
  ): DeleteQuery<TTable, any> {
    const columns = getTableColumns(this.config.table);

    this.config.returning =
      typeof fields === 'function' ? fields(columns) : (fields ?? columns);

    return this as DeleteQuery<TTable, any>;
  }

  toSQL(): CompiledQuery {
    const { sql, parameters } = this.build().query.compile();

    return { sql, params: [...parameters] };
  }

  async execute(): Promise<TResult> {
    const { query, fields } = this.build();
    const rows = await runChange(
      this.runtime,
      this.config.table,
      'delete',
      () => query.execute(),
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
    const { table, where, returning } = this.config;

    const query: any = this.runtime.executor
      .deleteFrom(tableSource(this.runtime.dialect, table))
      .where((eb: any) => where.build(eb, this.runtime));

    if (!returning) {
      return { query, fields: undefined };
    }

    const fields = flattenFields(returning);

    checkFieldsFrom(fields, table);

    return { query: query.returning(selectionOf(fields)), fields };
  }
}
