import { useState } from 'react';

import { moved } from '../utils/moved.js';

/** For a list whose order is saved at once. It's shown as it was dropped until `save` is done, which gets all ids. */
export function useReorder<T extends { id: string }>(
  items: T[],
  save: (ids: string[]) => Promise<void>,
) {
  const [dropped, setDropped] = useState<T[]>();
  const shown = dropped ?? items;

  async function move(from: number, to: number): Promise<void> {
    const next = moved(shown, from, to);

    setDropped(next);
    await save(next.map(({ id }) => id));
    setDropped(undefined);
  }

  return { items: shown, move };
}
