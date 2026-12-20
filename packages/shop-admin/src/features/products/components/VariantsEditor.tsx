import type { ReactNode } from 'react';

import { useSelection } from '../hooks/useSelection.js';
import type {
  DraftOption,
  DraftVariant,
  ValueIds,
  VariantFields,
} from '../utils/productDraft.js';
import { VariantFlyout } from './VariantFlyout.js';
import { VariantMatrix } from './VariantMatrix.js';
import { VariantRows } from './VariantRows.js';

interface VariantsEditorProps {
  /** Each has values. At least one. */
  options: DraftOption[];
  variants: DraftVariant[];
  /** The product's slug, for the suggested SKUs. */
  slug: string;
  /** Returns the ids of the new variants. */
  onCreate(places: ValueIds[]): string[];
  onChange(ids: string[], changes: VariantFields): void;
  onRemove(ids: string[]): void;
  /** More fields of a variant, in its flyout. */
  moreFields?(id: string): ReactNode;
}

/** The variants of a product with options, and the flyout for those that are selected. */
export function VariantsEditor({
  options,
  variants,
  slug,
  onCreate,
  onChange,
  onRemove,
  moreFields,
}: VariantsEditorProps) {
  const { selected, selectedIds, editing, select, close, deselect } =
    useSelection(variants);

  return (
    <>
      {options.length === 1 ? (
        <VariantRows
          option={options[0]!}
          variants={variants}
          slug={slug}
          selected={selectedIds}
          onSelect={select}
          onCreate={onCreate}
          onChange={(id, changes) => onChange([id], changes)}
          onRemove={(id) => onRemove([id])}
        />
      ) : (
        <VariantMatrix
          options={options}
          variants={variants}
          selected={selectedIds}
          onSelect={select}
          onCreate={(place) => select(onCreate([place]))}
        />
      )}

      <VariantFlyout
        open={editing}
        onClose={close}
        onClosed={deselect}
        options={options}
        selected={selected}
        slug={slug}
        removable={selected.length < variants.length}
        onChange={(changes) => onChange(selectedIds, changes)}
        onRemove={() => {
          onRemove(selectedIds);
          close();
        }}
        moreFields={moreFields}
      />
    </>
  );
}
