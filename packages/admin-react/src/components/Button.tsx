import type { ReactNode } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';

/** What a button means, not how it looks, so any design system can draw it. */
export interface ButtonProps {
  children: ReactNode;
  intent?: 'primary' | 'secondary' | 'danger';
  /** Submits the form it's in. */
  submit?: boolean;
  disabled?: boolean;
  onPress?(): void;
}

export function DefaultButton({
  children,
  intent = 'secondary',
  submit,
  disabled,
  onPress,
}: ButtonProps) {
  return (
    <button
      className={`tradk-button tradk-button-${intent}`}
      type={submit ? 'submit' : 'button'}
      disabled={disabled}
      onClick={onPress}
    >
      {children}
    </button>
  );
}

export const Button = defineSlot('Button', DefaultButton);
