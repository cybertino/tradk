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
  labelHidden?: boolean;
  /** The label is before the input, not over it. */
  inline?: boolean;
  error: string | undefined;
  children(attributes: InputAttributes): ReactNode;
}

/** A label, an input and its error, which isn't part of the label. */
export function Field({
  label,
  labelHidden,
  inline,
  error,
  children,
}: FieldProps) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div
      data-slot="field"
      className={inline ? 'flex items-center gap-2' : 'grid gap-2'}
    >
      <Label htmlFor={id} className={labelHidden ? 'sr-only' : undefined}>
        {label}
      </Label>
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
