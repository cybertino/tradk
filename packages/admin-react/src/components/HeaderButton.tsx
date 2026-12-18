import type { ReactNode } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { HeaderButton as HeaderButtonPrimitive } from '../primitives/HeaderButton.js';
import type { ButtonProps } from './Button.js';

export interface HeaderButtonProps extends ButtonProps {
  icon: ReactNode;
}

const COLORS = {
  primary:
    'text-primary dark:text-[color-mix(in_oklab,var(--primary),white_35%)]',
  secondary: '',
  danger: 'text-destructive',
} as const;

/** A button for `<PageActions>`, in the header. Its label has to be short. */
export function DefaultHeaderButton({
  children,
  icon,
  intent = 'secondary',
  submit,
  form,
  disabled,
  onPress,
}: HeaderButtonProps) {
  return (
    <HeaderButtonPrimitive
      className={COLORS[intent]}
      type={submit ? 'submit' : 'button'}
      form={form}
      disabled={disabled}
      onClick={onPress}
    >
      {icon}
      {children}
    </HeaderButtonPrimitive>
  );
}

export const HeaderButton = defineSlot('HeaderButton', DefaultHeaderButton);
