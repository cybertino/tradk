import { Button, formatMoney } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';
import { PlusIcon } from 'lucide-react';
import { type MouseEvent, type ReactNode, useState } from 'react';

import { Section } from '../../../components/Section.js';
import { useVariantRows } from '../hooks/useVariantRows.js';
import {
  combinationsOf,
  type DraftOption,
  type DraftVariant,
  hasValues,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';
import { selectedAfter } from '../utils/selection.js';
import { AddRow } from './AddRow.js';
import { ColumnsPicker } from './ColumnsPicker.js';
import { CELL, HeadButton } from './HeadButton.js';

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
  const [choosingColumns, setChoosingColumns] = useState(false);
  const [adding, setAdding] = useState(false);

  const columnOption =
    options.find(({ id }) => id === columnId) ?? options.at(-1)!;
  const rowOptions = options.filter((option) => option !== columnOption);
  const { rows, hasMore, addRow } = useVariantRows(rowOptions, variants);
  const columns = combinationsOf([columnOption]);

  // Both open the variant's flyout, where the columns' one would be
  function select(ids: string[]): void {
    setChoosingColumns(false);
    onSelect(ids);
  }

  function create(place: ValueIds): void {
    setChoosingColumns(false);
    onCreate(place);
  }

  function selectAll(some: ValueIds): void {
    select(
      variants
        .filter(({ valueIds }) => hasValues(valueIds, some))
        .map(({ id }) => id),
    );
  }

  const actions = (
    <>
      {hasMore && !adding && (
        <Button onPress={() => setAdding(true)}>Add rows</Button>
      )}

      <ColumnsPicker
        options={options}
        value={columnOption.id}
        onChange={setColumnId}
        open={choosingColumns}
        onOpenChange={setChoosingColumns}
      />
    </>
  );

  return (
    <Section title="Variants" actions={actions}>
      {hasMore && adding && (
        <AddRow
          key={rowOptions.map(({ id }) => id).join()}
          options={rowOptions}
          onAdd={addRow}
          onClose={() => setAdding(false)}
        />
      )}

      <div className="overflow-x-auto rounded-md border bg-card shadow-panel">
        <table className="w-full border-collapse text-sm [&_td]:border-l [&_td]:p-0 [&_th]:p-0 [&_th]:font-normal [&_th+th]:border-l [&_tr+tr]:border-t">
          <thead>
            <tr className="border-b">
              {rowOptions.map((option) => (
                <th
                  key={option.id}
                  scope="col"
                  className="px-3! text-left text-xs text-muted-foreground"
                >
                  {option.name}
                </th>
              ))}

              {columns.map((column, i) => (
                <th key={i} scope="col">
                  <HeadButton
                    name={titleOf(options, column)}
                    onPress={() => selectAll(column)}
                  />
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {rows.map((row, i) => (
              <tr key={Object.values(row).join()}>
                <RowHeads
                  options={rowOptions}
                  rows={rows}
                  index={i}
                  onSelect={selectAll}
                />

                {columns.map((column, j) => {
                  const place = { ...row, ...column };

                  return (
                    <td key={j}>
                      <Cell
                        title={titleOf(options, place)}
                        variant={variantAt(variants, place)}
                        selected={selected}
                        onSelect={(id, event) =>
                          select(selectedAfter(event, id, selected))
                        }
                        onCreate={() => create(place)}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

interface RowHeadsProps {
  options: DraftOption[];
  rows: ValueIds[];
  index: number;
  onSelect(some: ValueIds): void;
}

/** The row's values. One that's the same as in the rows above spans them. */
function RowHeads({ options, rows, index, onSelect }: RowHeadsProps) {
  return options.map((option, depth) => {
    const values: ValueIds = Object.fromEntries(
      options.slice(0, depth + 1).map(({ id }) => [id, rows[index]![id]!]),
    );

    if (index > 0 && hasValues(rows[index - 1]!, values)) {
      return null;
    }

    return (
      <th
        key={option.id}
        scope={depth < options.length - 1 ? 'rowgroup' : 'row'}
        rowSpan={rows.filter((row) => hasValues(row, values)).length}
        className="h-px align-top"
      >
        <HeadButton
          name={titleOf([option], values)}
          className="h-full min-h-13 items-start justify-start px-3 py-4 text-left"
          onPress={() => onSelect(values)}
        />
      </th>
    );
  });
}

interface CellProps {
  title: string;
  variant: DraftVariant | undefined;
  selected: string[];
  onSelect(id: string, event: MouseEvent): void;
  onCreate(): void;
}

function Cell({ title, variant, selected, onSelect, onCreate }: CellProps) {
  if (!variant) {
    return (
      <button
        type="button"
        aria-label={`Create ${title}`}
        className={cn(CELL, 'text-muted-foreground')}
        onClick={onCreate}
      >
        <PlusIcon className="size-4" />
      </button>
    );
  }

  const isSelected = selected.includes(variant.id);

  return (
    <button
      type="button"
      aria-label={title}
      aria-pressed={isSelected}
      className={cn(
        CELL,
        isSelected && 'bg-primary/20 ring-1 ring-primary ring-inset',
      )}
      onClick={(event) => onSelect(variant.id, event)}
    >
      <PriceOf variant={variant} />
      <span className="text-xs whitespace-nowrap text-muted-foreground">
        {stateOf(variant)}
      </span>
    </button>
  );
}

function stateOf({ stock, unavailable }: DraftVariant): string {
  if (unavailable) {
    return 'unavailable';
  }

  return stock === null ? 'not tracked' : `${stock} in stock`;
}

function PriceOf({ variant: { price } }: { variant: DraftVariant }): ReactNode {
  return price === null ? (
    <span className="text-destructive">No price</span>
  ) : (
    <span className="font-medium tabular-nums">{formatMoney(price)}</span>
  );
}
