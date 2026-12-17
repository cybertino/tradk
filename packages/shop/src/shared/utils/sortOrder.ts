import { shopError } from './shopError.js';

/** Rows are numbered 10, 20, 30, ..., so others fit in between without renumbering. */
export const SORT_ORDER_STEP = 10;

/** The `sortOrder` after `last`, the list's current last row (if it has any). */
export function sortOrderAfter(
  last: { sortOrder: number } | undefined,
): number {
  return (last?.sortOrder ?? 0) + SORT_ORDER_STEP;
}

/**
 * New positions for a list in the order of `ids`, which has to have each of
 * the `current` ids once: a row left out would end up in a random place.
 */
export function renumbered(
  current: string[],
  ids: string[],
): { id: string; sortOrder: number }[] {
  const given = new Set(ids);

  if (
    given.size !== ids.length ||
    ids.length !== current.length ||
    current.some((id) => !given.has(id))
  ) {
    throw shopError(
      'LIST_CHANGED',
      'The new order needs each id of the list exactly once.',
    );
  }

  return ids.map((id, i) => ({ id, sortOrder: (i + 1) * SORT_ORDER_STEP }));
}
