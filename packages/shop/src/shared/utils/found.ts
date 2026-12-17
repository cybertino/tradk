import type { AnyTableClass } from '@tradk/db';

import { shopError } from './shopError.js';

/** The row, or an error if there's none: `found(row, Products, id)`. */
export function found<T>(
  row: T | undefined,
  table: AnyTableClass,
  id: string,
): T {
  if (row === undefined) {
    throw notFound(table, id);
  }

  return row;
}

export function notFound(table: AnyTableClass, id: string) {
  const entity = table.tableName;

  return shopError('NOT_FOUND', `"${id}" doesn't exist in "${entity}".`, {
    entity,
    id,
  });
}
