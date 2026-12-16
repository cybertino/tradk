/** Rows are numbered 10, 20, 30, ..., so others fit in between without renumbering. */
export const SORT_ORDER_STEP = 10;

/** The `sortOrder` after `last`, the list's current last row (if it has any). */
export function sortOrderAfter(last: { sortOrder: number } | undefined): number {
  return (last?.sortOrder ?? 0) + SORT_ORDER_STEP;
}
