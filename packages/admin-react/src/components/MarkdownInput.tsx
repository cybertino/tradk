import { lazy, Suspense } from 'react';

import { defineSlot } from '../features/slots/utils/slots.js';
import { Skeleton } from '../primitives/Skeleton.js';
import { Field } from './Field.js';

// Only loaded with a page that has one, as it's larger than the rest of the admin's inputs together
const MarkdownEditor = lazy(() => import('./MarkdownEditor.js'));

export interface MarkdownInputProps {
  label: string;
  /** Markdown. */
  value: string;
  onChange(value: string): void;
  error?: string;
}

/** For formatted texts, e.g. a product's description: they look as they will, and are stored as Markdown. */
export function DefaultMarkdownInput({
  label,
  value,
  onChange,
  error,
}: MarkdownInputProps) {
  return (
    <Field label={label} error={error}>
      {(attributes) => (
        <Suspense fallback={<Skeleton className="h-48" />}>
          <MarkdownEditor
            label={label}
            value={value}
            onChange={onChange}
            {...attributes}
          />
        </Suspense>
      )}
    </Field>
  );
}

export const MarkdownInput = defineSlot('MarkdownInput', DefaultMarkdownInput);
