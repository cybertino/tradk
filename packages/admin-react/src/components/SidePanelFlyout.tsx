import { Dialog } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import { type ReactNode, useRef } from 'react';

import { useLayout } from '../hooks/useLayout.js';
import { useSubViews } from '../hooks/useSubViews.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { ViewStack } from './SidePanelSubView.js';

export interface SidePanelFlyoutProps {
  open: boolean;
  title: string;
  /** With its button or Escape. A click on the page doesn't close it. */
  onClose(): void;
  /** When it has slid out, e.g. to forget what it was about. */
  onClosed?(): void;
  /** Buttons that stay at the bottom. */
  footer?: ReactNode;
  /** `<SidePanelGroup>`s, as in the panel. The first input gets the focus. */
  children: ReactNode;
}

/**
 * For something on the page that's changed for a moment, e.g. the price of one variant: slides in from the right edge
 * over the side panel, also if the panel is closed. The rest of the page can still be used:
 *
 *   <SidePanelFlyout open={variant !== null} title="Red / M" onClose={close}>
 *     <SidePanelGroup title="Price">…</SidePanelGroup>
 *   </SidePanelFlyout>
 */
export function SidePanelFlyout({
  open,
  title,
  onClose,
  onClosed,
  footer,
  children,
}: SidePanelFlyoutProps) {
  const { dialogOutlet } = useLayout();
  const subViews = useSubViews();
  const popup = useRef<HTMLDivElement>(null);

  const firstInput = () =>
    popup.current?.querySelector<HTMLElement>('input, select, textarea') ??
    true;

  return (
    <Dialog.Root
      open={open}
      modal={false}
      disablePointerDismissal
      onOpenChange={(next) => !next && onClose()}
      onOpenChangeComplete={(next) => !next && onClosed?.()}
    >
      <Dialog.Portal container={dialogOutlet}>
        <Dialog.Popup
          ref={popup}
          initialFocus={firstInput}
          className="fixed inset-y-0 right-0 z-40 flex w-96 max-w-full flex-col border-l bg-background text-sm text-foreground shadow-lg transition-[translate] duration-250 ease-out outline-none motion-reduce:transition-none data-ending-style:translate-x-full data-starting-style:translate-x-full"
        >
          <div className="flex h-(--header-height,4.5rem) shrink-0 items-center justify-between border-b bg-card pl-5">
            <Dialog.Title className="truncate text-base font-semibold">
              {title}
            </Dialog.Title>

            <Dialog.Close render={<HeaderButton />}>
              <XIcon />
              Close
            </Dialog.Close>
          </div>

          <ViewStack subViews={subViews} footer={footer}>
            {children}
          </ViewStack>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
