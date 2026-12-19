import { useState } from 'react';

import { Section } from '../../../components/Section.js';
import { useIsNarrow } from '../../../hooks/useIsNarrow.js';
import { useVariantRows } from '../hooks/useVariantRows.js';
import {
  combinationsOf,
  type DraftOption,
  type DraftVariant,
  type ValueIds,
} from '../utils/productDraft.js';
import { ColumnsPicker } from './ColumnsPicker.js';
import { MatrixTable } from './MatrixTable.js';
import { RowsPicker } from './RowsPicker.js';
import { VariantGroups } from './VariantGroups.js';

export interface VariantMatrixProps {
  /** Each has values. At least two. */
  options: DraftOption[];
  variants: DraftVariant[];
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  /** Asks for a variant with these values. */
  onCreate(place: ValueIds): void;
}

/**
 * A new product's variants: a column for each value of one option, and a row
 * for each combination of the others. Where there's no variant, it can be
 * created. A product with one option has a `VariantRows` instead.
 */
export function VariantMatrix({
  options,
  variants,
  selected,
  onSelect,
  onCreate,
}: VariantMatrixProps) {
  const [columnId, setColumnId] = useState<string>();
  const [flyout, setFlyout] = useState<'rows' | 'columns'>();

  const columnOption =
    options.find(({ id }) => id === columnId) ?? options.at(-1)!;
  const rowOptions = options.filter((option) => option !== columnOption);
  const { rows, missing, addRows } = useVariantRows(rowOptions, variants);
  const [element, narrow] = useIsNarrow();
  const Body = narrow ? VariantGroups : MatrixTable;

  // Both open the variant's flyout, where this one would be
  function select(ids: string[]): void {
    setFlyout(undefined);
    onSelect(ids);
  }

  function create(place: ValueIds): void {
    setFlyout(undefined);
    onCreate(place);
  }

  const actions = (
    <>
      <RowsPicker
        options={rowOptions}
        missing={missing}
        onAdd={addRows}
        open={flyout === 'rows'}
        onOpenChange={(open) => setFlyout(open ? 'rows' : undefined)}
      />

      <ColumnsPicker
        options={options}
        value={columnOption.id}
        onChange={setColumnId}
        open={flyout === 'columns'}
        onOpenChange={(open) => setFlyout(open ? 'columns' : undefined)}
      />
    </>
  );

  return (
    <Section title="Variants" actions={actions}>
      <div ref={element}>
        <Body
          options={options}
          rowOptions={rowOptions}
          columnOption={columnOption}
          rows={rows}
          columns={combinationsOf([columnOption])}
          variants={variants}
          selected={selected}
          onSelect={select}
          onCreate={create}
        />
      </div>
    </Section>
  );
}
