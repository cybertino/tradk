import type {
  AnyColumn,
  ColumnsOf,
  CompiledQuery,
  InferInsertModel,
  InferSelection,
  InferUpdateModel,
  SelectedFields,
} from '../types.js';
import type { AnyTable } from '../tableSchema.js';

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------

/** One row passed to `values()`: `notNull()` columns without a default are required. */
export type InferInsert<TTable extends AnyTable> = InferInsertModel<TTable>;

/** Values for `ON CONFLICT ... DO UPDATE SET`. */
export type InsertSet<TTable extends AnyTable> = InferUpdateModel<TTable>;

export type ConflictTarget = AnyColumn | AnyColumn[];

export type OnConflict<TTable extends AnyTable> =
  | { action: 'nothing'; target?: ConflictTarget }
  | { action: 'update'; target: ConflictTarget; set: InsertSet<TTable> };

/** Collected query state that a dialect turns into SQL. */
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
  constructor(protected readonly table: TTable) {}

  values(
    values: InferInsert<TTable> | InferInsert<TTable>[],
  ): InsertQuery<TTable> {
    throw new Error('Not implemented');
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
  protected config!: InsertConfig<TTable>;

  onConflictDoNothing(config?: { target?: ConflictTarget }): this {
    return this;
  }

  onConflictDoUpdate(config: {
    target: ConflictTarget;
    set: InsertSet<TTable>;
  }): this {
    return this;
  }

  /** Return all columns of the inserted rows. */
  returning(): InsertQuery<TTable, InferSelection<ColumnsOf<TTable>>[]>;
  /** Return only the given fields of the inserted rows. */
  returning<TFields extends SelectedFields>(
    fields: TFields,
  ): InsertQuery<TTable, InferSelection<TFields>[]>;
  returning(fields?: SelectedFields): InsertQuery<TTable, any> {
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
