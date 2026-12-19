import type { ChangeEvent } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Input } from '../primitives/Input.js';
import { Textarea } from '../primitives/Textarea.js';
import { Field } from './Field.js';

export interface TextInputProps {
  label: string;
  /** Only for screen readers, e.g. in a table whose column says it. */
  labelHidden?: boolean;
  value: string;
  onChange(value: string): void;
  type?: 'text' | 'email' | 'tel' | 'number' | 'search';
  /** For long texts. */
  multiline?: boolean;
  /** What it means that it's empty, e.g. "Not tracked". */
  placeholder?: string;
  error?: string;
}

export function DefaultTextInput({
  label,
  labelHidden,
  value,
  onChange,
  type = 'text',
  multiline,
  placeholder,
  error,
}: TextInputProps) {
  const change = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    onChange(event.target.value);

  return (
    <Field label={label} labelHidden={labelHidden} error={error}>
      {(attributes) =>
        multiline ? (
          <Textarea
            placeholder={placeholder}
            rows={4}
            value={value}
            onChange={change}
            {...attributes}
          />
        ) : (
          <Input
            placeholder={placeholder}
            type={type}
            value={value}
            onChange={change}
            {...attributes}
          />
        )
      }
    </Field>
  );
}

export const TextInput = defineSlot('TextInput', DefaultTextInput);
