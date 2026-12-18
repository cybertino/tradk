import { useSyncExternalStore } from 'react';

/** Tailwind's `lg`. */
const BREAKPOINT = 1024;

function subscribe(onChange: () => void): () => void {
  window.addEventListener('resize', onChange);

  return () => window.removeEventListener('resize', onChange);
}

/** Whether the screen is too narrow for the menu to be next to the page. */
export function useIsMobile(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.innerWidth < BREAKPOINT,
    () => false,
  );
}
