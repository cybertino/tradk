import { type RefObject, useEffect, useRef } from 'react';

import { keepScroll } from '../utils/keepScroll.js';

/**
 * For a panel that's next to the page, and over it on a narrow screen: it gets the focus when it's opened there, and
 * Escape closes it. Scrolling in it doesn't scroll the page. The element needs a `tabIndex`.
 */
export function useOverlay(
  open: boolean,
  onClose: () => void,
): RefObject<HTMLElement | null> {
  const panel = useRef<HTMLElement>(null);

  useEffect(() => (panel.current ? keepScroll(panel.current) : undefined), []);

  useEffect(() => {
    const element = panel.current;

    if (!open || !element) {
      return;
    }

    // What's in it can be rendered by the page, whose React events don't come through here
    function handleKey(event: KeyboardEvent): void {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    element.focus({ preventScroll: true });
    element.addEventListener('keydown', handleKey);

    return () => element.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  return panel;
}
