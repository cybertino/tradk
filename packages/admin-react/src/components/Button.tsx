import type { ReactNode } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Button as ButtonPrimitive } from '../primitives/Button.js';

/** What a button means, not how it looks, so any design system can draw it. */
export interface ButtonProps {
  children: ReactNode;
  intent?: 'primary' | 'secondary' | 'danger';
  /** Submits the form it's in. */
  submit?: boolean;
  /** The `id` of the form to submit, for a button that's outside of it. */
  form?: string;
  disabled?: boolean;
  onPress?(): void;
}

const VARIANTS = {
  primary: 'default',
  secondary: 'outline',
  danger: 'destructive',
} as const;

export function DefaultButton({
  children,
  intent = 'secondary',
  submit,
  form,
  disabled,
  onPress,
}: ButtonProps) {
  return (
    <ButtonPrimitive
      variant={VARIANTS[intent]}
      type={submit ? 'submit' : 'button'}
      form={form}
      disabled={disabled}
      onClick={onPress}
    >
      {children}
    </ButtonPrimitive>
  );
}

export const Button = defineSlot('Button', DefaultButton);
