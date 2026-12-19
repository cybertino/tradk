import { useId } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Label } from '../primitives/Label.js';
import { Switch as SwitchPrimitive } from '../primitives/Switch.js';

export interface SwitchProps {
  label: string;
  checked: boolean;
  disabled?: boolean;
  onChange(checked: boolean): void;
}

/** For something that's on or off, with its label at the left, e.g. in the side panel. */
export function DefaultSwitch({
  label,
  checked,
  disabled,
  onChange,
}: SwitchProps) {
  const id = useId();

  return (
    <div className="flex items-center justify-between gap-3">
      <Label htmlFor={id} className="flex-1 cursor-pointer">
        {label}
      </Label>
      <SwitchPrimitive
        id={id}
        checked={checked}
        disabled={disabled}
        onCheckedChange={onChange}
      />
    </div>
  );
}

export const Switch = defineSlot('Switch', DefaultSwitch);
