import { useId } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Checkbox as CheckboxPrimitive } from '../primitives/Checkbox.js';
import { Label } from '../primitives/Label.js';

export interface CheckboxProps {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

export function DefaultCheckbox({ label, checked, onChange }: CheckboxProps) {
  const id = useId();

  return (
    <div className="flex items-center gap-2">
      <CheckboxPrimitive
        id={id}
        checked={checked}
        onCheckedChange={(state) => onChange(state === true)}
      />
      <Label htmlFor={id}>{label}</Label>
    </div>
  );
}

export const Checkbox = defineSlot('Checkbox', DefaultCheckbox);
