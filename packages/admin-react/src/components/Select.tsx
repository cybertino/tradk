import { defineSlot } from '../features/slots/utils/slots.js';
import { NativeSelect } from '../primitives/NativeSelect.js';
import { Field } from './Field.js';

export interface SelectProps {
  label: string;
  /** Empty if nothing is chosen yet. */
  value: string;
  options: { value: string; label: string }[];
  onChange(value: string): void;
  error?: string;
}

export function DefaultSelect({
  label,
  value,
  options,
  onChange,
  error,
}: SelectProps) {
  return (
    <Field label={label} error={error}>
      {(attributes) => (
        <NativeSelect
          value={value}
          onChange={(event) => onChange(event.target.value)}
          {...attributes}
        >
          {value === '' && <option value="">Choose…</option>}

          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </NativeSelect>
      )}
    </Field>
  );
}

export const Select = defineSlot('Select', DefaultSelect);
