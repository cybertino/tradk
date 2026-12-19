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
  /** Those that can be added. */
  missing: ValueIds[];
  addRows(rows: ValueIds[]): void;
}

/** A row for each combination of the options' values, unless they're too many. */
export function useVariantRows(
  options: DraftOption[],
  variants: DraftVariant[],
): VariantRows {
  const [added, setAdded] = useState<ValueIds[]>([]);
  const all = combinationsOf(options);

  const addRows = (rows: ValueIds[]) => setAdded([...added, ...rows]);
  const isUsed = (row: ValueIds) =>
    variantAt(variants, row) || added.some((other) => isSame(row, other));

  if (all.length <= MAX_EMPTY_ROWS) {
    return { rows: all, missing: [], addRows };
  }

  return {
    rows: all.filter(isUsed),
    missing: all.filter((row) => !isUsed(row)),
    addRows,
  };
}

function isSame(a: ValueIds, b: ValueIds): boolean {
  return hasValues(a, b) && hasValues(b, a);
}
