import type { AnyTable } from './tableSchema.js';
import type { SelectedFields } from './types.js';
import { InsertBuilder } from './queryBuilders/insertQuery.js';
import { SelectBuilder } from './queryBuilders/selectQuery.js';
import { UpdateBuilder } from './queryBuilders/updateQuery.js';
import { RelationalQueryBuilder } from './queryBuilders/relationalQuery.js';
import { toTable, type AnyModelClass, type TableOf } from './model.js';

export class DbContext {
  /**
   * Relational queries, typed by the model passed in:
   *   db.query(Customer).findMany({ with: { orders: { with: { customer: true } } } })
   */
  query<C extends AnyModelClass>(model: C): RelationalQueryBuilder<C> {
    return new RelationalQueryBuilder(model);
  }

  /** `db.select()` selects all columns; `db.select({ ... })` a custom shape. */
  select(): SelectBuilder<undefined>;
  select<TFields extends SelectedFields>(fields: TFields): SelectBuilder<TFields>;
  select(fields?: SelectedFields): SelectBuilder<any> {
    return new SelectBuilder(fields);
  }

  /** Accepts a table or a model: `db.insert(Customer)`. */
  insert<T extends AnyTable | AnyModelClass>(
    target: T,
  ): InsertBuilder<TableOf<T>> {
    return new InsertBuilder(toTable(target));
  }

  /** Accepts a table or a model: `db.update(Customer)`. */
  update<T extends AnyTable | AnyModelClass>(
    target: T,
  ): UpdateBuilder<TableOf<T>> {
    return new UpdateBuilder(toTable(target));
  }
}
