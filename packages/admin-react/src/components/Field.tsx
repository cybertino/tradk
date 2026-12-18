import { type ReactNode, useId } from 'react';

import { Label } from '../primitives/Label.js';

/** For the input: connects it with its label and error. */
interface InputAttributes {
  id: string;
  'aria-invalid': boolean;
  'aria-describedby': string | undefined;
}

interface FieldProps {
  label: string;
  error: string | undefined;
  children(attributes: InputAttributes): ReactNode;
}

/** A label, an input and its error, which isn't part of the label. */
export function Field({ label, error, children }: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className="grid gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children({
        id,
        'aria-invalid': error !== undefined,
        'aria-describedby': error && errorId,
      })}

      {error && (
        <small id={errorId} className="text-sm text-destructive" role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
