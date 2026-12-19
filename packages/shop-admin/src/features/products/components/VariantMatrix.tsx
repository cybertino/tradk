import { Button, formatMoney, Select } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';
import { PlusIcon } from 'lucide-react';
import { type MouseEvent, type ReactNode, useState } from 'react';

import {
  combinationsOf,
  type DraftOption,
  type DraftVariant,
  hasValues,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';

/** Up to this many, all rows are there. With more, only those with variants and those that were added. */
const MAX_EMPTY_ROWS = 12;

const CELL =
  'flex h-13 w-full cursor-pointer flex-col items-center justify-center px-2 outline-none hover:bg-foreground/8 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset';

export interface VariantMatrixProps {
  /** Each has values. At least one. */
  options: DraftOption[];
  variants: DraftVariant[];
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  /** Asks for a variant with each of these values. */
  onCreate(places: ValueIds[]): void;
}

/**
 * A new product's variants: a column for each value of one option, and a row
 * for each combination of the others. Where there's no variant, it can be
 * created. With one option, its values are the rows.
 */
export function VariantMatrix({
  options,
  variants,
  selected,
  onSelect,
  onCreate,
}: VariantMatrixProps) {
  const [columnId, setColumnId] = useState<string>();
  const [added, setAdded] = useState<ValueIds[]>([]);

  const columnOption =
    options.length > 1
      ? (options.find(({ id }) => id === columnId) ?? options.at(-1))
      : undefined;
  const rowOptions = options.filter((option) => option !== columnOption);
  const all = combinationsOf(rowOptions);
  const isUsed = (row: ValueIds) =>
    variantAt(variants, row) || added.some((other) => isSame(row, other));
  const rows = all.length <= MAX_EMPTY_ROWS ? all : all.filter(isUsed);
  const columns = columnOption ? combinationsOf([columnOption]) : [{}];
  const missing = rows
    .flatMap((row) => columns.map((column) => ({ ...row, ...column })))
    .filter((place) => !variantAt(variants, place));

  function selectAll(some: ValueIds): void {
    onSelect(
      variants
        .filter(({ valueIds }) => hasValues(valueIds, some))
        .map(({ id }) => id),
    );
  }

  function select(id: string, event: MouseEvent): void {
    if (!event.ctrlKey && !event.metaKey && !event.shiftKey) {
      return onSelect([id]);
    }

    onSelect(
      selected.includes(id)
        ? selected.filter((other) => other !== id)
        : [...selected, id],
    );
  }

  return (
    <div className="space-y-3">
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
                  {columnOption ? (
                    <HeadButton
                      name={titleOf(options, column)}
                      onPress={() => selectAll(column)}
                    />
                  ) : (
                    <span className="flex h-9 items-center justify-center text-xs text-muted-foreground">
                      Variant
                    </span>
                  )}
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
                        onSelect={select}
                        onCreate={() => onCreate([place])}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        {missing.length > 0 && (
          <Button onPress={() => onCreate(missing)}>
            {`Create the other ${missing.length}`}
          </Button>
        )}

        {options.length > 1 && (
          <div className="w-40">
            <Select
              label="Columns"
              value={columnOption!.id}
              options={options.map(({ id, name }) => ({
                value: id,
                label: name,
              }))}
              onChange={setColumnId}
            />
          </div>
        )}
      </div>

      {rows.length < all.length && (
        <AddRow
          key={rowOptions.map(({ id }) => id).join()}
          options={rowOptions}
          onAdd={(row) => setAdded([...added, row])}
        />
      )}
    </div>
  );
}

function isSame(a: ValueIds, b: ValueIds): boolean {
  return hasValues(a, b) && hasValues(b, a);
}

function HeadButton({
  name,
  className,
  onPress,
}: {
  name: string;
  className?: string;
  onPress(): void;
}) {
  return (
    <button
      type="button"
      aria-label={`Select ${name}`}
      className={cn(CELL, 'h-9 font-medium', className)}
      onClick={onPress}
    >
      {name}
    </button>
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
        {variant.stock === null ? 'not tracked' : `${variant.stock} in stock`}
      </span>
    </button>
  );
}

function PriceOf({ variant: { price } }: { variant: DraftVariant }): ReactNode {
  return price === null ? (
    <span className="text-destructive">No price</span>
  ) : (
    <span className="font-medium tabular-nums">{formatMoney(price)}</span>
  );
}

/** For a row that isn't there, as most combinations aren't sold. */
function AddRow({
  options,
  onAdd,
}: {
  options: DraftOption[];
  onAdd(row: ValueIds): void;
}) {
  const [chosen, setChosen] = useState<ValueIds>({});
  const row = Object.fromEntries(
    options.map(({ id, values }) => [
      id,
      values.find((value) => value.id === chosen[id])?.id ?? values[0]!.id,
    ]),
  );

  return (
    <fieldset className="flex flex-wrap items-end gap-3">
      <legend className="mb-2 text-sm font-medium">Another row</legend>

      {options.map(({ id, name, values }) => (
        <div key={id} className="w-32">
          <Select
            label={name}
            value={row[id]!}
            options={values.map((value) => ({
              value: value.id,
              label: value.name,
            }))}
            onChange={(valueId) => setChosen({ ...chosen, [id]: valueId })}
          />
        </div>
      ))}

      <Button onPress={() => onAdd(row)}>Add row</Button>
    </fieldset>
  );
}
