import type {
  ColumnsOf,
  CompiledQuery,
  InferSelection,
  InferUpdateModel,
  SelectedFields,
  SqlExpression,
} from '../types.js';
import type { AnyTable } from '../tableSchema.js';

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------

/** Values passed to `set()`: any subset of the table's columns. */
export type UpdateSet<TTable extends AnyTable> = InferUpdateModel<TTable>;

/** Collected query state that a dialect turns into SQL. */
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
  constructor(protected readonly table: TTable) {}

  set(values: UpdateSet<TTable>): UpdateQuery<TTable> {
    throw new Error('Not implemented');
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
  protected config!: UpdateConfig<TTable>;

  /** Without `where()`, every row in the table is updated. */
  where(
    condition: SqlExpression | ((columns: ColumnsOf<TTable>) => SqlExpression),
  ): this {
    return this;
  }

  /** Return all columns of the updated rows. */
  returning(): UpdateQuery<TTable, InferSelection<ColumnsOf<TTable>>[]>;
  /** Return only the given fields of the updated rows. */
  returning<TFields extends SelectedFields>(
    fields: TFields,
  ): UpdateQuery<TTable, InferSelection<TFields>[]>;
  returning(fields?: SelectedFields): UpdateQuery<TTable, any> {
    throw new Error('Not implemented');
  }

  toSQL(): CompiledQuery {
    throw new Error('Not implemented');
  }

  execute(): Promise<TResult> {
    throw new Error('Not implemented');
  }

  then<TOk = TResult, TErr = never>(
    onFulfilled?: ((value: TResult) => TOk | PromiseLike<TOk>) | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }
}
