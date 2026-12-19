import { cn } from '@tradk/admin-react/primitives';
import { ChevronRightIcon } from 'lucide-react';
import { useId, useState } from 'react';

import {
  type DraftOption,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';
import type { MatrixBodyProps } from './MatrixTable.js';
import { VariantLines, type VariantLinesProps } from './VariantLines.js';

/**
 * The matrix where there's no room for a table: each row opens to show a line for each column. With several options in
 * the rows, they're grouped by the first one: "S" and "M" under "Red".
 */
export function VariantGroups({ rowOptions, ...body }: MatrixBodyProps) {
  const [first, ...others] = rowOptions as [DraftOption, ...DraftOption[]];

  if (others.length === 0) {
    return <RowStack {...body} rowOptions={rowOptions} />;
  }

  return (
    <div className="grid gap-5">
      {first.values.map(({ id, name }) => {
        const rows = body.rows.filter((row) => row[first.id] === id);

        return (
          rows.length > 0 && (
            <VariantGroup
              key={id}
              title={name}
              {...body}
              rows={rows}
              rowOptions={others}
            />
          )
        );
      })}
    </div>
  );
}

interface VariantGroupProps extends MatrixBodyProps {
  title: string;
}

function VariantGroup({ title, ...body }: VariantGroupProps) {
  const titleId = useId();

  return (
    <section aria-labelledby={titleId} className="space-y-2">
      <h3 id={titleId} className="px-1 text-sm font-medium wrap-anywhere">
        {title}
      </h3>
      <RowStack {...body} />
    </section>
  );
}

function RowStack({
  rowOptions,
  columnOption,
  rows,
  columns,
  ...lines
}: MatrixBodyProps) {
  return (
    <div className="divide-y overflow-hidden rounded-lg border bg-card text-sm shadow-panel">
      {rows.map((row) => (
        <VariantRow
          key={Object.values(row).join()}
          title={titleOf(rowOptions, row)}
          option={columnOption}
          places={columns.map((column) => ({ ...row, ...column }))}
          {...lines}
        />
      ))}
    </div>
  );
}

interface VariantRowProps extends VariantLinesProps {
  title: string;
}

/** Open at first if there are variants in it. */
function VariantRow({ title, ...lines }: VariantRowProps) {
  const { places, variants } = lines;
  const count = countOf(places, variants);
  const [open, setOpen] = useState(count > 0);
  const linesId = useId();

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={linesId}
        className="flex min-h-12 w-full cursor-pointer items-center gap-3 px-4 py-2.5 text-left outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
        onClick={() => setOpen(!open)}
      >
        <ChevronRightIcon
          className={cn(
            'size-4 shrink-0 text-muted-foreground transition-transform motion-reduce:transition-none',
            open && 'rotate-90',
          )}
        />
        <span className="min-w-0 flex-1 font-medium wrap-anywhere">
          {title}
        </span>
        <span className="shrink-0 text-xs text-muted-foreground">
          {`${count} of ${places.length}`}
        </span>
      </button>

      <div
        id={linesId}
        inert={!open}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <div className="border-t bg-background/40 [&_[data-slot=line]]:pl-11">
            <VariantLines {...lines} />
          </div>
        </div>
      </div>
    </div>
  );
}

function countOf(
  places: ValueIds[],
  variants: VariantLinesProps['variants'],
): number {
  return places.filter((place) => variantAt(variants, place)).length;
}
