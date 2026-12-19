import { cn } from '@tradk/admin-react/primitives';
import type { MouseEvent } from 'react';

/** A button that fills a table's cell. */
export const CELL =
  'flex h-13 w-full cursor-pointer flex-col items-center justify-center px-2 outline-none hover:bg-foreground/8 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset';

/** Selects the variants of a row or column. */
export function HeadButton({
  name,
  note,
  pressed,
  className,
  onPress,
}: {
  name: string;
  /** Smaller, under the name. */
  note?: string;
  /** If it's a single variant: whether it's selected. */
  pressed?: boolean;
  className?: string;
  onPress(event: MouseEvent): void;
}) {
  return (
    <button
      type="button"
      aria-label={`Select ${name}`}
      aria-pressed={pressed}
      className={cn(CELL, 'h-9 font-medium', className)}
      onClick={onPress}
    >
      <span className="max-w-full">{name}</span>
      {note && (
        <span className="text-xs font-normal text-muted-foreground">
          {note}
        </span>
      )}
    </button>
  );
}
