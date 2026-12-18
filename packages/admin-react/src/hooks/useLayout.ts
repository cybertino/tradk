import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

/** What the page has outside of it. Without an outlet in the layout, it stays where it is in the page. */
interface LayoutContext {
  titleOutlet: HTMLElement | null;
  setTitleOutlet(outlet: HTMLElement | null): void;
  actionsOutlet: HTMLElement | null;
  setActionsOutlet(outlet: HTMLElement | null): void;
  /** For what opens over the admin: it's within the admin, so it has the theme. */
  dialogOutlet: HTMLElement | null;
  setDialogOutlet(outlet: HTMLElement | null): void;
  sidePanel: SidePanelState;
}

interface SidePanelState {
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

export const LayoutContext = createContext<LayoutContext | null>(null);

/** For `<Admin>`, which has one layout for all its pages. */
export function useLayoutState(): LayoutContext {
  const [titleOutlet, setTitleOutlet] = useState<HTMLElement | null>(null);
  const [actionsOutlet, setActionsOutlet] = useState<HTMLElement | null>(null);
  const [dialogOutlet, setDialogOutlet] = useState<HTMLElement | null>(null);
  const sidePanel = useSidePanelState();

  return useMemo(
    () => ({
      titleOutlet,
      setTitleOutlet,
      actionsOutlet,
      setActionsOutlet,
      dialogOutlet,
      setDialogOutlet,
      sidePanel,
    }),
    [titleOutlet, actionsOutlet, dialogOutlet, sidePanel],
  );
}

function useSidePanelState(): SidePanelState {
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

export function useLayout(): LayoutContext {
  const context = useContext(LayoutContext);

  if (!context) {
    throw new Error('This only works within <Admin>.');
  }

  return context;
}

/** For a group: shows the panel while the group is there. Returns where to render it. */
export function useSidePanelOutlet(): HTMLElement | null {
  const { outlet, addGroup } = useLayout().sidePanel;

  useLayoutEffect(addGroup, [addGroup]);

  return outlet;
}
