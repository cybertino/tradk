import { Dialog } from '@base-ui/react/dialog';
import { XIcon } from 'lucide-react';
import { type ReactNode, useCallback, useRef } from 'react';

import { useLayout } from '../hooks/useLayout.js';
import { useSubViews } from '../hooks/useSubViews.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { cn } from '../utils/cn.js';
import { keepScroll } from '../utils/keepScroll.js';
import { ViewStack } from './SidePanelSubView.js';

export interface SlidingPanelProps {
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

/** What `<SidePanelFlyout>` and `<SidePanelItem>` have in common: it slides in from the right edge. */
export function SlidingPanel({
  open,
  title,
  onClose,
  onClosed,
  footer,
  className,
  children,
}: SlidingPanelProps & { className?: string }) {
  const { dialogOutlet } = useLayout();
  const subViews = useSubViews();
  const popup = useRef<HTMLDivElement>(null);

  const setPopup = useCallback((element: HTMLDivElement | null) => {
    popup.current = element;

    return element ? keepScroll(element) : undefined;
  }, []);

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
          ref={setPopup}
          initialFocus={firstInput}
          className={cn(
            'fixed inset-y-0 right-0 z-40 flex w-96 max-w-full flex-col border-l bg-background text-sm text-foreground shadow-lg transition-[translate] duration-250 ease-out outline-none motion-reduce:transition-none data-ending-style:translate-x-full data-starting-style:translate-x-full',
            className,
          )}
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
