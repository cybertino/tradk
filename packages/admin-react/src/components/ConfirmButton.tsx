import { useState } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Button } from './Button.js';

export interface ConfirmButtonProps {
  children: string;
  /** What the second click does, e.g. "Delete for good". */
  confirm: string;
  disabled?: boolean;
  onConfirm(): void;
}

/** For what can't be undone: asks first. */
export function DefaultConfirmButton({
  children,
  confirm,
  disabled,
  onConfirm,
}: ConfirmButtonProps) {
  const [asking, setAsking] = useState(false);

  if (!asking) {
    return (
      <Button disabled={disabled} onPress={() => setAsking(true)}>
        {children}
      </Button>
    );
  }

  function proceed(): void {
    setAsking(false);
    onConfirm();
  }

  return (
    <>
      <Button intent="danger" onPress={proceed}>
        {confirm}
      </Button>
      <Button onPress={() => setAsking(false)}>Back</Button>
    </>
  );
}

export const ConfirmButton = defineSlot('ConfirmButton', DefaultConfirmButton);
