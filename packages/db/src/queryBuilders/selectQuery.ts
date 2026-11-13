import type {
  AnyColumn,
  ColumnsOf,
  CompiledQuery,
  InferSelection,
  SelectedFields,
  SqlExpression,
} from '../types.js';
import type { AnyTable } from '../tableSchema.js';
import type { AnyModelClass, TableOf } from '../model.js';

export type OrderDirection = 'asc' | 'desc';

export interface OrderByItem {
  column: AnyColumn;
  direction: OrderDirection;
}

/** Collected query state that a dialect turns into SQL. */
export interface SelectConfig {
  table: AnyTable;
  fields: SelectedFields;
  where?: SqlExpression;
  orderBy: OrderByItem[];
  groupBy: AnyColumn[];
  limit?: number;
  offset?: number;
}

// ---------------------------------------------------------------------------
// Builders
// ---------------------------------------------------------------------------

/**
 * Step 1: `db.select()` / `db.select({ ... })`.
 * Only exposes `from()`, so a query can't be run without a source.
 */
export class SelectBuilder<TFields extends SelectedFields | undefined> {
  constructor(protected readonly fields: TFields) {}

  /** Accepts a table or a model: `db.select().from(Customer)`. */
  from<T extends AnyTable | AnyModelClass>(
    source: T,
  ): SelectQuery<
    TableOf<T>,
    TFields extends SelectedFields ? TFields : ColumnsOf<TableOf<T>>
  > {
    throw new Error('Not implemented');
  }
}

/**
 * Step 2: the actual query. Chain methods only record state in `config`;
 * awaiting it runs the query and resolves to the result rows.
 */
export class SelectQuery<
  TTable extends AnyTable,
  TFields extends SelectedFields,
  TResult = InferSelection<TFields>,
> implements PromiseLike<TResult[]> {
  protected config!: SelectConfig;

  where(condition: SqlExpression | ((fields: TFields) => SqlExpression)): this {
    return this;
  }

  orderBy(column: AnyColumn, direction?: OrderDirection): this {
    return this;
  }

  groupBy(...columns: AnyColumn[]): this {
    return this;
  }

  limit(limit: number): this {
    return this;
  }

  offset(offset: number): this {
    return this;
  }

  toSQL(): CompiledQuery {
    throw new Error('Not implemented');
  }

  execute(): Promise<TResult[]> {
    throw new Error('Not implemented');
  }

  then<TOk = TResult[], TErr = never>(
    onFulfilled?: ((value: TResult[]) => TOk | PromiseLike<TOk>) | null,
    onRejected?: ((reason: unknown) => TErr | PromiseLike<TErr>) | null,
  ): Promise<TOk | TErr> {
    return this.execute().then(onFulfilled, onRejected);
  }
}
