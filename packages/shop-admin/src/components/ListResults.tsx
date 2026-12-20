import { Button } from '@tradk/admin-react';
import { ItemGroup } from '@tradk/admin-react/primitives';
import type { ReactNode } from 'react';

interface ListResultsProps {
  page: number;
  hasMore: boolean;
  /** Instead of the rows, if there are none. */
  emptyText: string;
  onPageChange(page: number): void;
  /** The rows. */
  children: ReactNode[];
}

/** One page of a list, with buttons for the others. */
export function ListResults({
  page,
  hasMore,
  emptyText,
  onPageChange,
  children,
}: ListResultsProps) {
  return (
    <div className="grid gap-5">
      <ItemGroup>
        {children}
        {children.length === 0 && (
          <p className="p-4 text-muted-foreground">{emptyText}</p>
        )}
      </ItemGroup>

      <div className="flex items-center gap-2">
        <Button disabled={page === 1} onPress={() => onPageChange(page - 1)}>
          Previous
        </Button>
        <Button disabled={!hasMore} onPress={() => onPageChange(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
