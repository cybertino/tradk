import { useState } from 'react';

import type { DraftVariant } from '../utils/productDraft.js';

/** Which variants are selected. They're edited until that's closed. */
export function useSelection(variants: DraftVariant[]) {
  const [ids, setIds] = useState<string[]>([]);
  const [editing, setEditing] = useState(false);
  const selected = variants.filter(({ id }) => ids.includes(id));

  function select(next: string[]): void {
    setIds(next);
    setEditing(next.length > 0);
  }

  return {
    selected,
    selectedIds: selected.map(({ id }) => id),
    editing: editing && selected.length > 0,
    select,
    close: () => setEditing(false),
    deselect: () => setIds([]),
  };
}
