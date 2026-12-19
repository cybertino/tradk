import { useState } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { formatMoney, isMoneyText, parseMoney } from '../utils/money.js';
import { Input } from '../primitives/Input.js';
import { Field } from './Field.js';

export interface MoneyInputProps {
  label: string;
  /** Only for screen readers, e.g. in a table whose column says it. */
  labelHidden?: boolean;
  /** In the currency's smallest unit, e.g. cents. */
  value: number | null;
  onChange(value: number | null): void;
  placeholder?: string;
  error?: string;
}

export function DefaultMoneyInput({
  label,
  labelHidden,
  value,
  onChange,
  placeholder = '0.00',
  error,
}: MoneyInputProps) {
  const [text, setText] = useState(formatMoney(value));

  // What's typed stays as it is (`19.9`), unless the value was changed from outside
  const shown = parseMoney(text) === value ? text : formatMoney(value);

  function change(next: string): void {
    if (isMoneyText(next)) {
      setText(next);
      onChange(parseMoney(next));
    }
  }

  return (
    <Field label={label} labelHidden={labelHidden} error={error}>
      {(attributes) => (
        <Input
          placeholder={placeholder}
          inputMode="decimal"
          value={shown}
          onChange={(event) => change(event.target.value)}
          {...attributes}
        />
      )}
    </Field>
  );
}

export const MoneyInput = defineSlot('MoneyInput', DefaultMoneyInput);
