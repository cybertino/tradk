import { shopError } from './shopError.js';

/** The row, or an error if there's none: `found(row, 'Product', id)`. */
export function found<T>(row: T | undefined, name: string, id: string): T {
  if (row === undefined) {
    throw shopError('NOT_FOUND', `${name} "${id}" doesn't exist.`, { entity: name, id });
  }

  return row;
}
