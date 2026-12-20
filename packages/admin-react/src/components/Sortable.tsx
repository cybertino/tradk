import { GripVerticalIcon } from 'lucide-react';
import { type KeyboardEvent, type ReactNode, useContext } from 'react';

import { SortingContext, useSorting } from '../hooks/useSorting.js';
import { cn } from '../utils/cn.js';

export interface SortableProps {
  /** How many items there are. */
  count: number;
  /** Without handles, e.g. as only some of the items are shown. */
  disabled?: boolean;
  /** An item was dropped at the place of another, or moved with the arrow keys. */
  onMove(from: number, to: number): void;
  /** `<SortableItem>`s. */
  children: ReactNode;
}

/**
 * Rows of a `<SidePanelGroup>` that can be dragged by their handles, also on a touch screen, or moved with the arrow
 * keys:
 *
 *   <SidePanelGroup>
 *     <Sortable count={options.length} onMove={move}>
 *       {options.map(({ id, name }, i) => (
 *         <SortableItem key={id} index={i} label={name}>…</SortableItem>
 *       ))}
 *     </Sortable>
 *   </SidePanelGroup>
 */
export function Sortable({
  count,
  disabled = false,
  onMove,
  children,
}: SortableProps) {
  const sorting = useSorting(disabled ? 0 : count, onMove);

  return <SortingContext value={sorting}>{children}</SortingContext>;
}

export interface SortableItemProps {
  index: number;
  /** For screen readers: what's moved. */
  label: string;
  children: ReactNode;
}

/** The only item has no handle, as there's nowhere to move it. */
export function SortableItem({ index, label, children }: SortableItemProps) {
  const sorting = useContext(SortingContext);

  if (!sorting) {
    throw new Error('A <SortableItem> has to be in a <Sortable>');
  }

  const { count, dragged, offsetOf, register } = sorting;
  const offset = offsetOf(index);

  return (
    <div
      ref={(element) => {
        register(index, element);

        return () => register(index, null);
      }}
      style={offset !== 0 ? { translate: `0 ${offset}px` } : undefined}
      className={cn(
        'flex items-center p-0! has-[a[aria-current=page]]:bg-foreground/4 has-[input:focus]:bg-foreground/4',
        dragged === index && 'relative z-10 bg-accent shadow-lg',
        dragged !== undefined &&
          dragged !== index &&
          'transition-[translate] duration-150 motion-reduce:transition-none',
      )}
    >
      {count > 1 && <Handle index={index} label={label} />}

      <div
        className={cn(
          'min-w-0 flex-1',
          count > 1 && '[&>[data-slot=row]>button]:pl-1.5',
        )}
      >
        {children}
      </div>
    </div>
  );
}

function Handle({ index, label }: Pick<SortableItemProps, 'index' | 'label'>) {
  const { count, dragged, start, cancel, onMove } = useContext(SortingContext)!;

  function moveTo(to: number): void {
    if (to >= 0 && to < count) {
      onMove(index, to);
    }
  }

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape' && dragged !== undefined) {
      event.stopPropagation();
      cancel();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      moveTo(index - 1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      moveTo(index + 1);
    }
  }

  return (
    <button
      type="button"
      aria-label={`Move ${label}, ${index + 1} of ${count}`}
      className={cn(
        'grid w-9 shrink-0 touch-none place-content-center self-stretch text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset',
        dragged === index ? 'cursor-grabbing' : 'cursor-grab',
      )}
      onPointerDown={(event) => start(index, event)}
      onKeyDown={handleKey}
    >
      <GripVerticalIcon className="size-4" />
    </button>
  );
}
