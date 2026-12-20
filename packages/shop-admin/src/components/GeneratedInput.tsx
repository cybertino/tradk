import { TextInput } from '@tradk/admin-react';
import { LockIcon, LockOpenIcon, RefreshCwIcon } from 'lucide-react';
import { useState } from 'react';

import { InlineButton } from './InlineButton.js';

interface GeneratedInputProps {
  /** E.g. "Slug". */
  label: string;
  value: string;
  error: string | undefined;
  /** Something else was typed. */
  onChange(value: string): void;
  /** It should be made from the name again. */
  onRegenerate(): void;
}

/** For a slug or code, made from a name. Locked at first, as it's seldom typed, and links with the old one wouldn't work any more. */
export function GeneratedInput({
  label,
  value,
  error,
  onChange,
  onRegenerate,
}: GeneratedInputProps) {
  const [locked, setLocked] = useState(true);
  const noun = label.toLowerCase();

  return (
    <TextInput
      label={label}
      value={value}
      error={error}
      readOnly={locked}
      onChange={onChange}
      actions={
        <>
          {!locked && (
            <InlineButton
              label={`Regenerate ${noun} from the name`}
              onPress={onRegenerate}
            >
              <RefreshCwIcon />
            </InlineButton>
          )}

          <InlineButton
            label={locked ? `Unlock ${noun}` : `Lock ${noun}`}
            onPress={() => setLocked(!locked)}
          >
            {locked ? <LockIcon /> : <LockOpenIcon />}
          </InlineButton>
        </>
      }
    />
  );
}
