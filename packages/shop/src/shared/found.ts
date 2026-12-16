/** The row, or an error if there's none: `found(row, 'Product', id)`. */
export function found<T>(row: T | undefined, name: string, id: string): T {
  if (row === undefined) {
    throw new Error(`${name} "${id}" doesn't exist.`);
  }

  return row;
}
