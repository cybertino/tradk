import { useCallback, useEffect, useRef, useState } from 'react';

/** Asks before unsaved changes are lost. */
export function useLeaving() {
  const unsaved = useRef(new Set<symbol>());
  // What was asked for, until it's decided
  const [leave, setLeave] = useState<() => void>();

  const keepUnsaved = useCallback(() => {
    const changes = Symbol();

    unsaved.current.add(changes);

    return () => {
      unsaved.current.delete(changes);
    };
  }, []);

  const hasUnsaved = useCallback(() => unsaved.current.size > 0, []);

  const ask = useCallback((proceed: () => void) => {
    setLeave(() => proceed);
  }, []);

  const discard = useCallback(() => {
    // Until something else is changed
    unsaved.current.clear();
    setLeave(undefined);
    leave?.();
  }, [leave]);

  const stay = useCallback(() => setLeave(undefined), []);

  useEffect(() => {
    function handleUnload(event: BeforeUnloadEvent): void {
      if (hasUnsaved()) {
        event.preventDefault();
      }
    }

    window.addEventListener('beforeunload', handleUnload);

    return () => window.removeEventListener('beforeunload', handleUnload);
  }, [hasUnsaved]);

  return {
    asking: leave !== undefined,
    ask,
    discard,
    stay,
    hasUnsaved,
    keepUnsaved,
  };
}
