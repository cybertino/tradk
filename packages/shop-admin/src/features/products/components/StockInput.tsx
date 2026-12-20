import { TextInput, type TextInputProps } from '@tradk/admin-react';
import { EraserIcon } from 'lucide-react';

import { InlineButton } from '../../../components/InlineButton.js';

interface StockInputProps extends Pick<
  TextInputProps,
  'label' | 'labelHidden' | 'placeholder' | 'error'
> {
  /** `null`, when it's empty: not tracked. */
  value: number | null;
  /** It's for several variants, whose stock isn't the same. */
  differs?: boolean;
  onChange(value: number | null): void;
}

/** A number, or a button that makes it none. */
export function StockInput({
  value,
  differs = false,
  placeholder = 'Not tracked',
  onChange,
  ...props
}: StockInputProps) {
  const tracked = differs || value !== null;

  return (
    <TextInput
      type="number"
      placeholder={differs ? 'They differ' : placeholder}
      value={String(value ?? '')}
      onChange={(text) => onChange(text === '' ? null : Number(text))}
      actions={
        tracked && (
          <InlineButton
            label={`Don't track: ${props.label}`}
            onPress={() => onChange(null)}
          >
            <EraserIcon />
          </InlineButton>
        )
      }
      {...props}
    />
  );
}
