import { type RefObject, useLayoutEffect, useRef, useState } from 'react';

/** In pixels. A table with a few inputs or columns needs more. */
const NARROW = 512;

/** Whether there's too little room for a table in the element, as on a phone. It's not about the screen, as the panels take some of it. */
export function useIsNarrow(): [RefObject<HTMLDivElement | null>, boolean] {
  const element = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);

  useLayoutEffect(() => {
    const measure = () => {
      const width = element.current?.clientWidth ?? 0;

      // It has no width while it's hidden, and in tests
      if (width > 0) {
        setNarrow(width < NARROW);
      }
    };

    measure();

    if (typeof ResizeObserver === 'undefined') {
      return undefined;
    }

    const observer = new ResizeObserver(measure);

    observer.observe(element.current!);

    return () => observer.disconnect();
  }, []);

  return [element, narrow];
}
