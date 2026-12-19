import {
  createContext,
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useRef,
  useState,
} from 'react';

interface Drag {
  from: number;
  /** Where it would be dropped. */
  to: number;
  /** How far the dragged item is from its place, in pixels. */
  distance: number;
  /** Its height: the items it has passed make room for it. */
  height: number;
}

export interface Sorting {
  count: number;
  dragged: number | undefined;
  /** How far an item is from its place, in pixels. */
  offsetOf(index: number): number;
  register(index: number, element: HTMLElement | null): void;
  start(index: number, event: ReactPointerEvent): void;
  cancel(): void;
  onMove(from: number, to: number): void;
}

export const SortingContext = createContext<Sorting | null>(null);

/** Follows the pointer from an item's handle until it's released. The order only changes then. */
export function useSorting(
  count: number,
  onMove: (from: number, to: number) => void,
): Sorting {
  const elements = useRef(new Map<number, HTMLElement>());
  const listening = useRef<AbortController>(undefined);
  const [drag, setDrag] = useState<Drag>();

  useEffect(() => () => listening.current?.abort(), []);

  function register(index: number, element: HTMLElement | null): void {
    if (element) {
      elements.current.set(index, element);
    } else {
      elements.current.delete(index);
    }
  }

  function cancel(): void {
    listening.current?.abort();
    setDrag(undefined);
  }

  function start(from: number, event: ReactPointerEvent): void {
    if (event.button !== 0 || !event.isPrimary) {
      return;
    }

    cancel();

    const { pointerId, clientY: startY } = event;
    const places = placesOf(elements.current, count);
    let current = dragTo(places, from, 0);

    const handle = (type: string, listener: (event: PointerEvent) => void) =>
      window.addEventListener(
        type,
        (event) => {
          if ((event as PointerEvent).pointerId === pointerId) {
            listener(event as PointerEvent);
          }
        },
        { signal: listening.current!.signal },
      );

    listening.current = new AbortController();
    setDrag(current);

    handle('pointermove', ({ clientY }) => {
      current = dragTo(places, from, clientY - startY);
      setDrag(current);
    });

    handle('pointerup', () => {
      cancel();

      if (current.to !== from) {
        onMove(from, current.to);
      }
    });

    handle('pointercancel', cancel);
  }

  return {
    count,
    dragged: drag?.from,
    offsetOf: (index) => (drag ? offsetIn(drag, index) : 0),
    register,
    start,
    cancel,
    onMove,
  };
}

interface Place {
  top: number;
  bottom: number;
}

function placesOf(elements: Map<number, HTMLElement>, count: number): Place[] {
  return Array.from({ length: count }, (_, index) =>
    elements.get(index)!.getBoundingClientRect(),
  );
}

/** It stays within the list, and passes another item at its middle. */
function dragTo(places: Place[], from: number, distance: number): Drag {
  const { top, bottom } = places[from]!;
  const within = Math.min(
    Math.max(distance, places[0]!.top - top),
    places.at(-1)!.bottom - bottom,
  );

  const middleOf = (place: Place) => (place.top + place.bottom) / 2;
  const passedUp = places
    .slice(0, from)
    .filter((place) => top + within < middleOf(place));
  const passedDown = places
    .slice(from + 1)
    .filter((place) => bottom + within > middleOf(place));

  return {
    from,
    to: from - passedUp.length + passedDown.length,
    distance: within,
    height: bottom - top,
  };
}

function offsetIn({ from, to, distance, height }: Drag, index: number): number {
  if (index === from) {
    return distance;
  }

  if (index > from && index <= to) {
    return -height;
  }

  return index < from && index >= to ? height : 0;
}
