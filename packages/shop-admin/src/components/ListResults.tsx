import { Button, type MoreRows } from '@tradk/admin-react';
import { ItemGroup } from '@tradk/admin-react/primitives';
import type { ReactNode } from 'react';

interface ListResultsProps {
  hasMore: boolean;
  more: MoreRows;
  /** Instead of the rows, if there are none. */
  emptyText: string;
  /** The rows. */
  children: ReactNode[];
}

/** The rows of a list that are loaded, with a button for more. */
export function ListResults({
  hasMore,
  more,
  emptyText,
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

      {hasMore && (
        <Button disabled={more.loading} onPress={more.load}>
          {more.loading ? 'Loading…' : 'Show more'}
        </Button>
      )}
    </div>
  );
}
