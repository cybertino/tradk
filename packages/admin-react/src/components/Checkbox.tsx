import { defineSlot } from '../features/slots/utils/slots.js';

export interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

export function DefaultCheckbox({ label, checked, onChange }: CheckboxProps) {
  return (
    <label className="tradk-checkbox">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      {label}
    </label>
  );
}

export const Checkbox = defineSlot('Checkbox', DefaultCheckbox);
