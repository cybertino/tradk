import {
  createContext,
  type RefObject,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from 'react';

/** For what's in a view of the side panel: where its sub-views go, and whether one covers it. */
export interface SubViews {
  outlet: HTMLElement | null;
  setOutlet(outlet: HTMLElement | null): void;
  covered: boolean;
  /** Pushes the view out until the returned function is called. */
  cover(): () => void;
}

/** `null` outside of the side panel's views. */
export const SubViewsContext = createContext<SubViews | null>(null);

export function useSubViews(): SubViews {
  const [outlet, setOutlet] = useState<HTMLElement | null>(null);
  const [count, setCount] = useState(0);
  const covered = count > 0;

  const cover = useCallback(() => {
    setCount((before) => before + 1);

    return () => setCount((before) => before - 1);
  }, []);

  return useMemo(
    () => ({ outlet, setOutlet, covered, cover }),
    [outlet, covered, cover],
  );
}

/** Whether to render what's open, or still sliding out. */
export function usePresence(
  open: boolean,
  element: RefObject<HTMLElement | null>,
): boolean {
  const [present, setPresent] = useState(open);

  if (open && !present) {
    setPresent(true);
  }

  useEffect(() => {
    if (open || !present) {
      return;
    }

    const animations = element.current?.getAnimations?.() ?? [];

    if (animations.length === 0) {
      setPresent(false);
      return;
    }

    let reopened = false;

    void Promise.allSettled(animations.map(({ finished }) => finished)).then(
      () => {
        if (!reopened) {
          setPresent(false);
        }
      },
    );

    return () => {
      reopened = true;
    };
  }, [open, present, element]);

  return present;
}
