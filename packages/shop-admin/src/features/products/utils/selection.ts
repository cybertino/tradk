import type { MouseEvent } from 'react';

/** What's selected after a click on one of a list: only that one, or with Ctrl, ⌘ or Shift, that one more or less. */
export function selectedAfter(
  { ctrlKey, metaKey, shiftKey }: MouseEvent,
  id: string,
  selected: string[],
): string[] {
  if (!ctrlKey && !metaKey && !shiftKey) {
    return [id];
  }

  return selected.includes(id)
    ? selected.filter((other) => other !== id)
    : [...selected, id];
}
