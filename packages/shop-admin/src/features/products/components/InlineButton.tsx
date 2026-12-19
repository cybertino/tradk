import { Button } from '@tradk/admin-react/primitives';
import type { ReactNode } from 'react';

interface InlineButtonProps {
  label: string;
  onPress(): void;
  /** An icon. */
  children: ReactNode;
}

/** For a text input's `actions`. */
export function InlineButton({ label, onPress, children }: InlineButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      className="size-7 text-muted-foreground"
      onClick={onPress}
    >
      {children}
    </Button>
  );
}
