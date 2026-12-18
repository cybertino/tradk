import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

interface SidePanelContext {
  /** Where the groups are rendered. Without one they stay where they are in the page. */
  outlet: HTMLElement | null;
  setOutlet(outlet: HTMLElement | null): void;
  /** Whether the page has something in it. */
  used: boolean;
  /** Counts a group until the returned function is called. */
  addGroup(): () => void;
  /** Whether it's folded away, on a wide screen. */
  folded: boolean;
  setFolded(folded: boolean): void;
}

export const SidePanelContext = createContext<SidePanelContext | null>(null);

/** For `<Admin>`, which has one panel for all its pages. */
export function useSidePanelState(): SidePanelContext {
  const [outlet, setOutlet] = useState<HTMLElement | null>(null);
  const [groups, setGroups] = useState(0);
  const [folded, setFolded] = useState(false);
  const used = groups > 0;

  const addGroup = useCallback(() => {
    setGroups((count) => count + 1);

    return () => setGroups((count) => count - 1);
  }, []);

  return useMemo(
    () => ({ outlet, setOutlet, used, addGroup, folded, setFolded }),
    [outlet, used, addGroup, folded],
  );
}

export function useSidePanel(): SidePanelContext {
  const context = useContext(SidePanelContext);

  if (!context) {
    throw new Error('This only works within <Admin>.');
  }

  return context;
}

/** For a group: shows the panel while the group is there. Returns where to render it. */
export function useSidePanelOutlet(): HTMLElement | null {
  const { outlet, addGroup } = useSidePanel();

  useLayoutEffect(addGroup, [addGroup]);

  return outlet;
}
