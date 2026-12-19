import { Button } from '@tradk/admin-react';
import { cn } from '@tradk/admin-react/primitives';
import { ChevronRightIcon, PlusIcon } from 'lucide-react';

import {
  type DraftOption,
  type DraftVariant,
  titleOf,
  type ValueIds,
  variantAt,
} from '../utils/productDraft.js';
import { VariantSummary } from './VariantSummary.js';

export interface VariantLinesProps {
  options: DraftOption[];
  /** The one that the places differ by. */
  option: DraftOption;
  /** A line for each, with the variant that's there or a button that creates it. */
  places: ValueIds[];
  variants: DraftVariant[];
  /** The ids of the selected variants. */
  selected: string[];
  onSelect(ids: string[]): void;
  onCreate(place: ValueIds): void;
}

/** Variants where there's no room for a table: each opens to be changed, as do all of them together. */
export function VariantLines({
  options,
  option,
  places,
  variants,
  selected,
  onSelect,
  onCreate,
}: VariantLinesProps) {
  const there = places.flatMap((place) => variantAt(variants, place) ?? []);

  return (
    <div className="divide-y text-sm">
      {places.map((place) => {
        const variant = variantAt(variants, place);
        const name = titleOf([option], place);

        return variant ? (
          <VariantLine
            key={place[option.id]}
            name={name}
            variant={variant}
            selected={selected.includes(variant.id)}
            onPress={() => onSelect([variant.id])}
          />
        ) : (
          <EmptyLine
            key={place[option.id]}
            name={name}
            title={titleOf(options, place)}
            onPress={() => onCreate(place)}
          />
        );
      })}

      {there.length > 1 && (
        <div className="grid *:h-11 *:rounded-none *:border-0 *:bg-transparent! *:shadow-none">
          <Button onPress={() => onSelect(there.map(({ id }) => id))}>
            {`Edit all ${there.length}`}
          </Button>
        </div>
      )}
    </div>
  );
}

const LINE =
  'flex w-full cursor-pointer items-center gap-3 px-4 py-2 text-left outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset';

interface VariantLineProps {
  name: string;
  variant: DraftVariant;
  selected: boolean;
  onPress(): void;
}

function VariantLine({ name, variant, selected, onPress }: VariantLineProps) {
  return (
    <button
      type="button"
      data-slot="line"
      className={cn(LINE, 'min-h-14', selected && 'bg-primary/20')}
      onClick={onPress}
    >
      <span className="min-w-0 flex-1 font-medium wrap-anywhere">{name}</span>
      <span className="flex shrink-0 flex-col items-end">
        <VariantSummary variant={variant} />
      </span>
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </button>
  );
}

interface EmptyLineProps {
  name: string;
  /** With the values of the other options. */
  title: string;
  onPress(): void;
}

/** The product isn't sold with it. */
function EmptyLine({ name, title, onPress }: EmptyLineProps) {
  return (
    <button
      type="button"
      data-slot="line"
      aria-label={`Create ${title}`}
      className={cn(LINE, 'min-h-12 text-muted-foreground')}
      onClick={onPress}
    >
      <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>
      <PlusIcon className="size-4 shrink-0" />
    </button>
  );
}
