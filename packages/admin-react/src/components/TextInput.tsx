import type { ChangeEvent, ReactNode } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Input } from '../primitives/Input.js';
import { Textarea } from '../primitives/Textarea.js';
import { cn } from '../utils/cn.js';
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
  /** It can be read and copied, but not changed. */
  readOnly?: boolean;
  /** Small buttons within it, at its end. Not for a multiline one. */
  actions?: ReactNode;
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
  readOnly,
  actions,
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
            readOnly={readOnly}
            rows={4}
            value={value}
            onChange={change}
            {...attributes}
          />
        ) : (
          <div className="relative has-[button+button]:[&>input]:pr-17">
            <Input
              placeholder={placeholder}
              type={type}
              readOnly={readOnly}
              value={value}
              onChange={change}
              className={cn(
                // A number's own arrows would be under them
                actions &&
                  '[appearance:textfield] pr-10 [&::-webkit-inner-spin-button]:appearance-none',
                readOnly && 'text-muted-foreground',
              )}
              {...attributes}
            />

            {actions && (
              <div className="absolute inset-y-0 right-1 flex items-center">
                {actions}
              </div>
            )}
          </div>
        )
      }
    </Field>
  );
}

export const TextInput = defineSlot('TextInput', DefaultTextInput);
