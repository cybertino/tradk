import { ChevronDownIcon } from 'lucide-react';
import type { ReactNode } from 'react';

import type { MoreRows } from '../features/pages/page.types.js';
import { ItemGroup } from '../primitives/Item.js';

export interface ListResultsProps {
  hasMore: boolean;
  more: MoreRows;
  /** Instead of the rows, if there are none. */
  emptyText: string;
  /** The rows. */
  children: ReactNode[];
}

/** The rows of a list that are loaded, and a last one that loads more. */
export function ListResults(props: ListResultsProps) {
  return (
    <ItemGroup>
      <ListRows {...props} />
    </ItemGroup>
  );
}

/** The same without a frame, for a `<SidePanelGroup>`. */
export function ListRows({
  hasMore,
  more,
  emptyText,
  children,
}: ListResultsProps) {
  return (
    <>
      {children}
      {children.length === 0 && (
        <p className="p-4 text-muted-foreground">{emptyText}</p>
      )}
      {hasMore && <ShowMoreRow more={more} />}
    </>
  );
}

/** Where the next rows will be. */
function ShowMoreRow({ more }: { more: MoreRows }) {
  return (
    <button
      type="button"
      disabled={more.loading}
      className="flex min-h-12 w-full items-center justify-center gap-2 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-foreground/4 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset disabled:pointer-events-none"
      onClick={more.load}
    >
      {more.loading ? 'Loading…' : 'Show more'}
      {!more.loading && <ChevronDownIcon className="size-4" />}
    </button>
  );
}
