/**
 * Scrolling within the element never scrolls the page behind it: neither at the end of what's scrolled, nor where
 * there's nothing to scroll, which `overscroll-behavior` alone doesn't cover. Returns how to stop it.
 */
export function keepScroll(element: HTMLElement): () => void {
  function handleWheel(event: WheelEvent): void {
    // With Ctrl it zooms
    if (event.ctrlKey || event.deltaY === 0) {
      return;
    }

    if (!canScroll(event.target, element, event.deltaY)) {
      event.preventDefault();
    }
  }

  function handleTouch(event: TouchEvent): void {
    // Two fingers zoom
    if (event.touches.length > 1 || !event.cancelable) {
      return;
    }

    if (!canScroll(event.target, element)) {
      event.preventDefault();
    }
  }

  // React's own listeners can't prevent it
  element.addEventListener('wheel', handleWheel, { passive: false });
  element.addEventListener('touchmove', handleTouch, { passive: false });

  return () => {
    element.removeEventListener('wheel', handleWheel);
    element.removeEventListener('touchmove', handleTouch);
  };
}

/** Whether there's something to scroll, from the target up to the element. With `by`: further in that direction. */
function canScroll(
  target: EventTarget | null,
  element: HTMLElement,
  by?: number,
): boolean {
  let current = target instanceof Element ? target : null;

  while (current && element.contains(current)) {
    if (isScrollable(current) && (by === undefined || hasMore(current, by))) {
      return true;
    }

    current = current.parentElement;
  }

  return false;
}

function isScrollable(element: Element): boolean {
  return (
    element.scrollHeight > element.clientHeight &&
    /auto|scroll/.test(getComputedStyle(element).overflowY)
  );
}

/** Its position can be a fraction, so the end is a pixel early. */
function hasMore(
  { scrollTop, scrollHeight, clientHeight }: Element,
  by: number,
): boolean {
  return by < 0 ? scrollTop > 0 : scrollTop + clientHeight < scrollHeight - 1;
}
