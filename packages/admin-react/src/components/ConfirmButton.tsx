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
import { Button as IconButton } from '../primitives/Button.js';
import { HeaderButton } from './HeaderButton.js';
import { Button, type ButtonProps } from './Button.js';

export interface ConfirmButtonProps {
  children: string;
  /** Makes it an `<HeaderButton>`, for `<PageActions>`. */
  icon?: ReactNode;
  /** With an icon: only shows that, e.g. in a row of a list. The label is for screen readers. */
  compact?: boolean;
  /** What it asks, e.g. "Cancel the order?". By default it's the label. */
  question?: string;
  /** The button that does it, e.g. "Delete for good". */
  confirm: string;
  /** Of the button that asks. */
  intent?: ButtonProps['intent'];
  disabled?: boolean;
  onConfirm(): void;
}

/** For what can't be undone: asks first. */
export function DefaultConfirmButton({
  children,
  icon,
  compact,
  question = `${children}?`,
  confirm,
  intent,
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
      <AskButton
        icon={icon}
        compact={compact}
        intent={intent}
        disabled={disabled}
        onPress={ask}
      >
        {children}
      </AskButton>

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

type AskButtonProps = Pick<
  ConfirmButtonProps,
  'children' | 'icon' | 'compact' | 'intent' | 'disabled'
> & { onPress(): void };

function AskButton({
  children,
  icon,
  compact,
  intent,
  disabled,
  onPress,
}: AskButtonProps) {
  if (icon && compact) {
    return (
      <IconButton
        type="button"
        variant="ghost"
        size="icon"
        aria-label={children}
        title={children}
        disabled={disabled}
        onClick={onPress}
      >
        {icon}
      </IconButton>
    );
  }

  return icon ? (
    <HeaderButton
      icon={icon}
      intent={intent}
      disabled={disabled}
      onPress={onPress}
    >
      {children}
    </HeaderButton>
  ) : (
    <Button intent={intent} disabled={disabled} onPress={onPress}>
      {children}
    </Button>
  );
}

export const ConfirmButton = defineSlot('ConfirmButton', DefaultConfirmButton);
