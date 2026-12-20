import { FunnelIcon, XIcon } from 'lucide-react';
import {
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { useLayout } from '../hooks/useLayout.js';
import { useSubViews } from '../hooks/useSubViews.js';
import { Button } from '../primitives/Button.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { cn } from '../utils/cn.js';
import { PageActions } from './PageActions.js';
import { ViewStack } from './SidePanelSubView.js';

export interface SidePanelFiltersProps {
  /** How many filters are set. */
  count: number;
  /** Whether a `<SidePanelItem>` is open, which is shown over them. */
  covered?: boolean;
  onClear(): void;
  /** `<SidePanelGroup>`s with the inputs. */
  children: ReactNode;
}

/**
 * For a list: what it's filtered by, in a panel next to it. On a narrow screen a button in the header opens them over
 * the list:
 *
 *   <SidePanelFilters count={search ? 1 : 0} covered={facet !== undefined} onClear={clear}>
 *     <SidePanelGroup>
 *       <TextInput label="Search" value={search} onChange={setSearch} />
 *     </SidePanelGroup>
 *   </SidePanelFilters>
 */
export function SidePanelFilters({
  count,
  covered = false,
  onClear,
  children,
}: SidePanelFiltersProps) {
  const { makeRoom } = useLayout();
  const subViews = useSubViews();
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLElement>(null);

  useLayoutEffect(() => makeRoom(), [makeRoom]);

  useEffect(() => {
    if (open) {
      panel.current?.focus({ preventScroll: true });
    }
  }, [open]);

  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <>
      <PageActions>
        <div className="h-full lg:hidden">
          <HeaderButton aria-expanded={open} onClick={() => setOpen(true)}>
            <FunnelIcon />
            {count > 0 ? `Filter (${count})` : 'Filter'}
          </HeaderButton>
        </div>
      </PageActions>

      <aside
        ref={panel}
        aria-label="Filters"
        tabIndex={-1}
        inert={covered}
        className={cn(
          'fixed inset-y-0 right-0 z-30 flex w-96 max-w-full flex-col border-l bg-background text-sm text-foreground outline-none',
          'max-lg:shadow-lg max-lg:transition-[translate,visibility] max-lg:duration-250 max-lg:ease-out motion-reduce:transition-none',
          !open && 'max-lg:invisible max-lg:translate-x-full',
        )}
        onKeyDown={handleKey}
      >
        <div className="flex h-(--header-height,4.5rem) shrink-0 items-center justify-between border-b bg-card pl-5">
          <h2 className="truncate text-base font-semibold">Filters</h2>

          <HeaderButton
            className="lg:hidden"
            aria-label="Close the filters"
            onClick={() => setOpen(false)}
          >
            <XIcon />
            Close
          </HeaderButton>
        </div>

        <ViewStack
          subViews={subViews}
          footer={
            count > 0 && (
              <Button type="button" variant="outline" onClick={onClear}>
                Clear filters
              </Button>
            )
          }
        >
          {children}
        </ViewStack>
      </aside>
    </>
  );
}
