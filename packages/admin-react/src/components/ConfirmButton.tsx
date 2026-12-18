import { type ReactNode, useState } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { useLayout } from '../hooks/useLayout.js';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from '../primitives/AlertDialog.js';
import { HeaderButton } from './HeaderButton.js';
import { Button } from './Button.js';

export interface ConfirmButtonProps {
  children: string;
  /** Makes it an `<HeaderButton>`, for `<PageActions>`. */
  icon?: ReactNode;
  /** What it asks, e.g. "Cancel the order?". By default it's the label. */
  question?: string;
  /** The button that does it, e.g. "Delete for good". */
  confirm: string;
  disabled?: boolean;
  onConfirm(): void;
}

/** For what can't be undone: asks first. */
export function DefaultConfirmButton({
  children,
  icon,
  question = `${children}?`,
  confirm,
  disabled,
  onConfirm,
}: ConfirmButtonProps) {
  const { dialogOutlet } = useLayout();
  const [asking, setAsking] = useState(false);

  const ask = () => setAsking(true);

  function proceed(): void {
    setAsking(false);
    onConfirm();
  }

  return (
    <>
      {icon ? (
        <HeaderButton icon={icon} disabled={disabled} onPress={ask}>
          {children}
        </HeaderButton>
      ) : (
        <Button disabled={disabled} onPress={ask}>
          {children}
        </Button>
      )}

      <AlertDialog open={asking} onOpenChange={setAsking}>
        <AlertDialogContent container={dialogOutlet}>
          <AlertDialogTitle>{question}</AlertDialogTitle>
          <AlertDialogDescription>This can't be undone.</AlertDialogDescription>

          <AlertDialogFooter>
            <Button onPress={() => setAsking(false)}>Back</Button>
            <Button intent="danger" onPress={proceed}>
              {confirm}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

export const ConfirmButton = defineSlot('ConfirmButton', DefaultConfirmButton);
