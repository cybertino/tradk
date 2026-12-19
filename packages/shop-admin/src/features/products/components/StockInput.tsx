import { TextInput, type TextInputProps } from '@tradk/admin-react';

interface StockInputProps extends Pick<
  TextInputProps,
  'label' | 'labelHidden' | 'placeholder' | 'error'
> {
  /** `null`, when it's empty: not tracked. */
  value: number | null;
  onChange(value: number | null): void;
}

export function StockInput({ value, onChange, ...props }: StockInputProps) {
  return (
    <TextInput
      type="number"
      placeholder="Not tracked"
      value={String(value ?? '')}
      onChange={(text) => onChange(text === '' ? null : Number(text))}
      {...props}
    />
  );
}
