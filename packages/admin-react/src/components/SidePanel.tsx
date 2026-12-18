import { PanelRightIcon, XIcon } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { createPortal } from 'react-dom';

import { useSidePanel, useSidePanelOutlet } from '../hooks/useSidePanel.js';
import { Button } from '../primitives/Button.js';
import { cn } from '../utils/cn.js';

const ID = 'side-panel';

/**
 * For a layout: what the page has in `<SidePanelGroup>`s. It's pinned to the right edge, and under the page if the
 * screen is too narrow for both. A page without groups has no panel.
 */
export function SidePanel() {
  const { setOutlet, used, folded, setFolded } = useSidePanel();

  return (
    <aside
      id={ID}
      aria-label="Details"
      className={cn(
        'shrink-0 bg-card max-xl:border-t xl:sticky xl:top-(--header-height) xl:h-[calc(100svh-var(--header-height))] xl:w-80 xl:overflow-y-auto xl:border-l',
        !used && 'hidden',
        folded && 'xl:hidden',
      )}
    >
      <div className="flex h-14 items-center justify-between border-b px-4 lg:px-8 xl:px-5">
        <h2 className="text-base font-semibold">Details</h2>

        <Button
          className="-mr-2 hidden text-muted-foreground xl:inline-flex"
          variant="ghost"
          size="icon"
          aria-label="Close the details"
          onClick={() => setFolded(true)}
        >
          <XIcon />
        </Button>
      </div>

      <div
        ref={setOutlet}
        className="grid gap-8 px-4 pt-8 pb-6 lg:px-8 xl:px-5"
      />
    </aside>
  );
}

/** For a header. On a narrow screen the panel doesn't fold, so there's no button. */
export function SidePanelTrigger() {
  const { used, folded, setFolded } = useSidePanel();

  if (!used) {
    return null;
  }

  return (
    <Button
      className="hidden text-muted-foreground xl:inline-flex"
      variant="ghost"
      size="icon"
      aria-label="Toggle the details"
      aria-controls={ID}
      aria-expanded={!folded}
      onClick={() => setFolded(!folded)}
    >
      <PanelRightIcon className="size-5" />
    </Button>
  );
}

export interface SidePanelGroupProps {
  title: string;
  children: ReactNode;
}

/**
 * A part of the page that's shown in the panel at the right. Any component of a page can have one, a plugin's too:
 *
 *   <SidePanelGroup title="Loyalty">{points} points</SidePanelGroup>
 */
export function SidePanelGroup({ title, children }: SidePanelGroupProps) {
  const outlet = useSidePanelOutlet();
  const titleId = useId();

  const group = (
    <section
      aria-labelledby={titleId}
      className="relative min-w-0 space-y-3 rounded-lg border border-dashed border-input px-4 pt-6 pb-4"
    >
      <h3
        id={titleId}
        className="absolute -top-3 right-3 rounded bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
      >
        {title}
      </h3>
      {children}
    </section>
  );

  return outlet ? createPortal(group, outlet) : group;
}
