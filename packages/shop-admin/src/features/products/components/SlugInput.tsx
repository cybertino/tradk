import { TextInput } from '@tradk/admin-react';
import { LockIcon, LockOpenIcon, RefreshCwIcon } from 'lucide-react';
import { useState } from 'react';

import { InlineButton } from './InlineButton.js';

interface SlugInputProps {
  value: string;
  error: string | undefined;
  /** Something else was typed. */
  onChange(slug: string): void;
  /** It should be made from the product's name again. */
  onRegenerate(): void;
}

/** Locked at first, as it's seldom typed, and a link with the old one wouldn't work any more. */
export function SlugInput({
  value,
  error,
  onChange,
  onRegenerate,
}: SlugInputProps) {
  const [locked, setLocked] = useState(true);

  return (
    <TextInput
      label="Slug"
      value={value}
      error={error}
      readOnly={locked}
      onChange={onChange}
      actions={
        <>
          {!locked && (
            <InlineButton
              label="Regenerate slug from the name"
              onPress={onRegenerate}
            >
              <RefreshCwIcon />
            </InlineButton>
          )}

          <InlineButton
            label={locked ? 'Unlock slug' : 'Lock slug'}
            onPress={() => setLocked(!locked)}
          >
            {locked ? <LockIcon /> : <LockOpenIcon />}
          </InlineButton>
        </>
      }
    />
  );
}
