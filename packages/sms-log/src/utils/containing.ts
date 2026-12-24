/** A pattern for `ilike()` that has `%` and `_` as they are. */
export function containing(text: string): string {
  return `%${text.replace(/[\\%_]/g, '\\$&')}%`;
}
