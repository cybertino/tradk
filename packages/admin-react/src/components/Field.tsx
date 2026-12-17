import { type ReactNode, useId } from 'react';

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
    <div className="tradk-field">
      <label htmlFor={id}>{label}</label>
      {children({
        id,
        'aria-invalid': error !== undefined,
        'aria-describedby': error && errorId,
      })}

      {error && (
        <small id={errorId} role="alert">
          {error}
        </small>
      )}
    </div>
  );
}
