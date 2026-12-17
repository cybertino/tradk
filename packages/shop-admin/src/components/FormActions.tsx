import { Button } from '@tradk/admin-react';
import type { ReactNode } from 'react';

interface FormActionsProps {
  submit: string;
  disabled: boolean;
  /** An error that isn't about one field. */
  error?: string;
  /** More buttons. */
  children?: ReactNode;
}

export function FormActions({
  submit,
  disabled,
  error,
  children,
}: FormActionsProps) {
  return (
    <div className="tradk-actions">
      <Button intent="primary" submit disabled={disabled}>
        {submit}
      </Button>

      {children}

      {error && (
        <span className="tradk-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
