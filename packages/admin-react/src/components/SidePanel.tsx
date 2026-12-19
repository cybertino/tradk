import { InfoIcon, PanelRightIcon, XIcon } from 'lucide-react';
import { createContext, type ReactNode, useContext, useId } from 'react';
import { createPortal } from 'react-dom';

import { DETAILS, useLayout, useSidePanelView } from '../hooks/useLayout.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { cn } from '../utils/cn.js';

const VIEW_CLASSES = 'grid gap-8 px-4 pt-8 pb-6 lg:px-8 xl:px-5';

const InView = createContext(false);

/**
 * For a layout: what the page has in `<SidePanelGroup>`s and `<SidePanelView>`s, one view at a time, with buttons at
 * the right to switch between them. It's pinned to the right edge, and under the page if the screen is too narrow for
 * both. A page without any of them has no panel.
 */
export function SidePanel() {
  const { views, view, setDetailsOutlet, setViewsOutlet, folded } =
    useLayout().sidePanel;

  return (
    <aside
      aria-label="Details"
      className={cn(
        'flex shrink-0 flex-col bg-card max-xl:border-t xl:sticky xl:top-0 xl:h-svh xl:w-96 xl:border-l',
        views.length === 0 && 'hidden',
        folded && 'xl:hidden',
      )}
    >
      <SidePanelHeader />

      <div className="flex min-h-0 flex-1">
        <div ref={setViewsOutlet} className="min-w-0 flex-1 xl:overflow-y-auto">
          <div
            ref={setDetailsOutlet}
            className={cn(VIEW_CLASSES, view !== DETAILS && 'hidden')}
          />
        </div>

        <SidePanelNav />
      </div>
    </aside>
  );
}

function SidePanelHeader() {
  const { view, setFolded } = useLayout().sidePanel;

  return (
    <div className="flex h-14 shrink-0 items-center justify-between border-b px-4 lg:px-8 xl:h-(--header-height) xl:pr-0 xl:pl-5">
      <h2 className="truncate text-base font-semibold">{view}</h2>

      <HeaderButton
        className="hidden xl:inline-flex"
        aria-label="Close the details"
        onClick={() => setFolded(true)}
      >
        <XIcon />
        Close
      </HeaderButton>
    </div>
  );
}

/** The views render their buttons in it, after the one of the details. */
function SidePanelNav() {
  const { views, setNavOutlet } = useLayout().sidePanel;

  return (
    <nav
      aria-label="Views"
      className="flex w-18 shrink-0 flex-col border-l xl:overflow-y-auto"
    >
      {views.includes(DETAILS) && (
        <ViewButton title={DETAILS} icon={<InfoIcon />} />
      )}
      <div ref={setNavOutlet} className="contents" />
    </nav>
  );
}

function ViewButton({ title, icon }: Omit<SidePanelViewProps, 'children'>) {
  const { view, setView } = useLayout().sidePanel;
  const shown = view === title;

  return (
    <HeaderButton
      className={cn(
        'h-auto min-h-18 w-full min-w-0 px-1 whitespace-normal has-[>svg]:px-1',
        shown ? 'bg-foreground/6' : 'text-muted-foreground',
      )}
      aria-current={shown}
      onClick={() => setView(title)}
    >
      {icon}
      {title}
    </HeaderButton>
  );
}

/** For a header: brings back the panel that was closed. On a narrow screen it can't be. */
export function SidePanelTrigger() {
  const { views, folded, setFolded } = useLayout().sidePanel;

  if (views.length === 0 || !folded) {
    return null;
  }

  return (
    <HeaderButton
      className="hidden xl:inline-flex"
      aria-label="Show the details"
      onClick={() => setFolded(false)}
    >
      <PanelRightIcon />
      Details
    </HeaderButton>
  );
}

export interface SidePanelViewProps {
  /** Short, as it's on the view's button too. No other view of the page can have the same. */
  title: string;
  icon: ReactNode;
  children: ReactNode;
}

/**
 * A view of its own in the panel at the right, with a button that switches to it. Any component of a page can have
 * one, a plugin's too. What's in it stays mounted while another view is shown:
 *
 *   <SidePanelView title="Loyalty" icon={<StarIcon />}>
 *     <SidePanelGroup title="Points">{points}</SidePanelGroup>
 *   </SidePanelView>
 */
export function SidePanelView({ title, icon, children }: SidePanelViewProps) {
  const { view, viewsOutlet, navOutlet } = useSidePanelView(title);
  const content = <InView value={true}>{children}</InView>;

  if (!viewsOutlet) {
    return content;
  }

  return (
    <>
      {createPortal(
        <div className={cn(VIEW_CLASSES, view !== title && 'hidden')}>
          {content}
        </div>,
        viewsOutlet,
      )}
      {navOutlet &&
        createPortal(<ViewButton title={title} icon={icon} />, navOutlet)}
    </>
  );
}

export interface SidePanelGroupProps {
  title: string;
  children: ReactNode;
}

/**
 * A part of the page that's shown in the panel at the right: in the `<SidePanelView>` it's in, otherwise in the
 * panel's details. Any component of a page can have one, a plugin's too:
 *
 *   <SidePanelGroup title="Loyalty">{points} points</SidePanelGroup>
 */
export function SidePanelGroup(props: SidePanelGroupProps) {
  const inView = useContext(InView);

  return inView ? <Group {...props} /> : <DetailsGroup {...props} />;
}

function DetailsGroup(props: SidePanelGroupProps) {
  const { detailsOutlet } = useSidePanelView(DETAILS);
  const group = <Group {...props} />;

  return detailsOutlet ? createPortal(group, detailsOutlet) : group;
}

function Group({ title, children }: SidePanelGroupProps) {
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="relative min-w-0 space-y-3 rounded-lg border border-dashed border-input px-4 pt-6 pb-4"
    >
      <h3
        id={titleId}
        className="absolute -top-3 right-3 rounded bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground"
      >
        {title}
      </h3>
      {children}
    </section>
  );
}
