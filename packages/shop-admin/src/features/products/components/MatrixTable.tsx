import { cn } from '@tradk/admin-react/primitives';
import { PlusIcon } from 'lucide-react';
import type { MouseEvent } from 'react';

import {
  type DraftOption,
  type DraftVariant,
  hasValues,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';
import { selectedAfter } from '../utils/selection.js';
import { CELL, HeadButton } from './HeadButton.js';
import { VariantSummary } from './VariantSummary.js';

/** For the table, and the groups that are instead of it on a phone. */
export interface MatrixBodyProps {
  options: DraftOption[];
  rowOptions: DraftOption[];
  columnOption: DraftOption;
  rows: ValueIds[];
  columns: ValueIds[];
  variants: DraftVariant[];
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  onCreate(place: ValueIds): void;
}

/** A column's width at least, in rem. Where they don't fit, the table scrolls. */
const MIN_COLUMN_WIDTH = 7;

/** Its columns are all as wide, whatever is in them. */
export function MatrixTable({
  options,
  rowOptions,
  rows,
  columns,
  variants,
  selected,
  onSelect,
  onCreate,
}: MatrixBodyProps) {
  function selectAll(some: ValueIds): void {
    onSelect(
      variants
        .filter(({ valueIds }) => hasValues(valueIds, some))
        .map(({ id }) => id),
    );
  }

  const columnCount = rowOptions.length + columns.length;

  return (
    <div className="overflow-x-auto rounded-md border bg-card shadow-panel">
      <table
        style={{ minWidth: `${columnCount * MIN_COLUMN_WIDTH}rem` }}
        className="w-full table-fixed border-collapse text-sm wrap-break-word [&_td]:border-l [&_td]:p-0 [&_th]:p-0 [&_th]:font-normal [&_th+th]:border-l [&_tr+tr]:border-t"
      >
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
              <th key={i} scope="col" className="h-px">
                <HeadButton
                  name={titleOf(options, column)}
                  className="h-full min-h-9 py-2"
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
                        onSelect(selectedAfter(event, id, selected))
                      }
                      onCreate={() => onCreate(place)}
                    />
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
        // In the rows that the one before it spans, it's the first cell
        className={cn('h-px align-top', depth > 0 && 'border-l')}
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
      <VariantSummary variant={variant} />
    </button>
  );
}
