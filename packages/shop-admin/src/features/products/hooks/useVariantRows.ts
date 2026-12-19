import { useState } from 'react';

import {
  combinationsOf,
  type DraftOption,
  type DraftVariant,
  hasValues,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';

/** Up to this many, all rows are there. With more, only those with variants and those that were added. */
const MAX_EMPTY_ROWS = 12;

interface VariantRows {
  rows: ValueIds[];
  /** Whether there are rows to add. */
  hasMore: boolean;
  addRow(row: ValueIds): void;
}

/** A row for each combination of the options' values, unless they're too many. */
export function useVariantRows(
  options: DraftOption[],
  variants: DraftVariant[],
): VariantRows {
  const [added, setAdded] = useState<ValueIds[]>([]);
  const all = combinationsOf(options);

  const isUsed = (row: ValueIds) =>
    variantAt(variants, row) || added.some((other) => isSame(row, other));
  const rows = all.length <= MAX_EMPTY_ROWS ? all : all.filter(isUsed);

  return {
    rows,
    hasMore: rows.length < all.length,
    addRow: (row) => setAdded([...added, row]),
  };
}

function isSame(a: ValueIds, b: ValueIds): boolean {
  return hasValues(a, b) && hasValues(b, a);
}
