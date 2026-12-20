import { Button, cn, Input } from '@tradk/admin-react/primitives';
import { XIcon } from 'lucide-react';
import type { KeyboardEvent, ReactNode } from 'react';

interface ValueRowProps {
  label: string;
  name: string;
  placeholder?: string;
  /** Whether it was just added, to be typed in. */
  added: boolean;
  /** Without a handle before it. */
  indented: boolean;
  /** After the input, e.g. how many products have it. */
  note?: ReactNode;
  onChange(name: string): void;
  onEnter(): void;
  onRemove(): void;
}

/** In a `<SortableItem>`: a value of an option or facet, by its name. */
export function ValueRow({
  label,
  name,
  placeholder,
  added,
  indented,
  note,
  onChange,
  onEnter,
  onRemove,
}: ValueRowProps) {
  function handleKey(event: KeyboardEvent): void {
    if (event.key === 'Enter') {
      event.preventDefault();
      onEnter();
    }
  }

  return (
    <div
      className={cn(
        'flex items-center gap-1 py-1 pr-1.5',
        indented ? 'pl-4' : 'pl-1.5',
      )}
    >
      <Input
        aria-label={label}
        placeholder={placeholder}
        autoFocus={added}
        value={name}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={handleKey}
      />
      {note}
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={`Remove ${name || label}`}
        onClick={onRemove}
      >
        <XIcon />
      </Button>
    </div>
  );
}
