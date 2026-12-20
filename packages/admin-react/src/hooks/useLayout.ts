import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';

import { type SubViews, useSubViews } from './useSubViews.js';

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
  /** Whether the page leaves room at the right for a `<SidePanelItem>` or `<SidePanelFilters>`. */
  hasRoom: boolean;
  /** Leaves it until the returned function is called. */
  makeRoom(): () => void;
}

interface SidePanelState {
  /** For the groups that aren't in a view of their own. */
  detailsOutlet: HTMLElement | null;
  setDetailsOutlet(outlet: HTMLElement | null): void;
  /** The sub-views of those groups. */
  detailsSubViews: SubViews;
  viewsOutlet: HTMLElement | null;
  setViewsOutlet(outlet: HTMLElement | null): void;
  /** For the views' buttons. */
  navOutlet: HTMLElement | null;
  setNavOutlet(outlet: HTMLElement | null): void;
  /** The titles of the views the page has. Without any there's no panel. */
  views: string[];
  /** Has the view until the returned function is called. */
  addView(title: string): () => void;
  /** The view that's shown. */
  view: string | undefined;
  /** Stays chosen on other pages that have a view with this title. */
  setView(title: string): void;
  /** Whether it's over the page, on a narrow screen. On a wide one it's always next to it. */
  opened: boolean;
  setOpened(opened: boolean): void;
}

/** The view of the groups that aren't in any other. */
export const DETAILS = 'Details';

export const LayoutContext = createContext<LayoutContext | null>(null);

/** For `<Admin>`, which has one layout for all its pages. */
export function useLayoutState(): LayoutContext {
  const [titleOutlet, setTitleOutlet] = useState<HTMLElement | null>(null);
  const [actionsOutlet, setActionsOutlet] = useState<HTMLElement | null>(null);
  const [dialogOutlet, setDialogOutlet] = useState<HTMLElement | null>(null);
  const sidePanel = useSidePanelState();
  const [panels, setPanels] = useState(0);
  const hasRoom = panels > 0;

  const makeRoom = useCallback(() => {
    setPanels((count) => count + 1);

    return () => setPanels((count) => count - 1);
  }, []);

  return useMemo(
    () => ({
      titleOutlet,
      setTitleOutlet,
      actionsOutlet,
      setActionsOutlet,
      dialogOutlet,
      setDialogOutlet,
      sidePanel,
      hasRoom,
      makeRoom,
    }),
    [titleOutlet, actionsOutlet, dialogOutlet, sidePanel, hasRoom, makeRoom],
  );
}

function useSidePanelState(): SidePanelState {
  const [detailsOutlet, setDetailsOutlet] = useState<HTMLElement | null>(null);
  const detailsSubViews = useSubViews();
  const [viewsOutlet, setViewsOutlet] = useState<HTMLElement | null>(null);
  const [navOutlet, setNavOutlet] = useState<HTMLElement | null>(null);
  const [views, setViews] = useState<string[]>([]);
  const [chosen, setView] = useState(DETAILS);
  const [opened, setOpened] = useState(false);
  const view = shownView(views, chosen);

  const addView = useCallback((title: string) => {
    setViews((titles) => [...titles, title]);

    return () => setViews((titles) => withoutOne(titles, title));
  }, []);

  return useMemo(
    () => ({
      detailsOutlet,
      setDetailsOutlet,
      detailsSubViews,
      viewsOutlet,
      setViewsOutlet,
      navOutlet,
      setNavOutlet,
      views,
      addView,
      view,
      setView,
      opened,
      setOpened,
    }),
    [
      detailsOutlet,
      detailsSubViews,
      viewsOutlet,
      navOutlet,
      views,
      addView,
      view,
      opened,
    ],
  );
}

function shownView(views: string[], chosen: string): string | undefined {
  return [chosen, DETAILS].find((title) => views.includes(title)) ?? views[0];
}

/** Each group in the details adds their title, so there can be more of the same. */
function withoutOne(titles: string[], title: string): string[] {
  const index = titles.indexOf(title);

  return titles.filter((_, i) => i !== index);
}

export function useLayout(): LayoutContext {
  const context = useContext(LayoutContext);

  if (!context) {
    throw new Error('This only works within <Admin>.');
  }

  return context;
}

/** Shows the panel, with this view in it, for as long as the component is there. */
export function useSidePanelView(title: string): SidePanelState {
  const { sidePanel } = useLayout();
  const { addView } = sidePanel;

  useLayoutEffect(() => addView(title), [addView, title]);

  return sidePanel;
}

/** For a page: `open()` shows one of its views in the side panel, or the details, also if the panel has to slide in first. */
export function useSidePanel(): { open(view?: string): void } {
  const { setView, setOpened } = useLayout().sidePanel;

  const open = useCallback(
    (view = DETAILS) => {
      setView(view);
      setOpened(true);
    },
    [setView, setOpened],
  );

  return { open };
}
