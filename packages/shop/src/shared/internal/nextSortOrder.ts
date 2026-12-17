import {
  columnsOf,
  type AnyColumn,
  type AnyTableClass,
  type SqlExpression,
} from '@tradk/db';
import { defineAction } from '@tradk/framework';

import { sortOrderAfter } from '../utils/sortOrder.js';

/** A table whose rows have a `sortOrder`. */
type SortedTable = AnyTableClass &
  (abstract new () => { sortOrder: AnyColumn });

interface SortedList {
  table: SortedTable;
  /** Which of its rows the list has, e.g. `eq(columnsOf(ProductImages).productId, id)`. All without it. */
  where?: SqlExpression;
}

/** The `sortOrder` of a row added at the end of the list. */
export const nextSortOrder = defineAction(
  async ({ db }, { table, where }: SortedList) => {
    const query = db
      .query(table)
      .orderBy(columnsOf(table).sortOrder, 'desc')
      .select(() => ({ sortOrder: columnsOf(table).sortOrder }));

    if (where) {
      query.where(where);
    }

    return sortOrderAfter(
      (await query.first()) as { sortOrder: number } | undefined,
    );
  },
);
