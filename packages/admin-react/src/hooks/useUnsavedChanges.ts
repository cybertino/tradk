import { useEffect } from 'react';

import { useAdmin } from './useAdmin.js';

/** While there are some, the admin asks before it goes to another page, and the browser before it's closed. */
export function useUnsavedChanges(unsaved: boolean): void {
  const { keepUnsaved } = useAdmin();

  useEffect(
    () => (unsaved ? keepUnsaved() : undefined),
    [unsaved, keepUnsaved],
  );
}
