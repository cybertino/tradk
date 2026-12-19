import { type RefObject, useEffect, useRef } from 'react';

/** For an element that's shown to be typed in: its first input has the focus once it's there, if it's `wanted`. */
export function useFirstInputFocus(
  wanted = true,
): RefObject<HTMLDivElement | null> {
  const element = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (wanted) {
      // Scrolling to it would break the sliding of the side panel's views
      element.current?.querySelector('input')?.focus({ preventScroll: true });
    }
    // Not when that changes later
  }, []);

  return element;
}
