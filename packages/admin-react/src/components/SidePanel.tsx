import { InfoIcon, PanelRightIcon, XIcon } from 'lucide-react';
import {
  Children,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useId,
} from 'react';
import { createPortal } from 'react-dom';

import { useAdmin } from '../hooks/useAdmin.js';
import {
  DETAILS,
  useLayout,
  useSidePanelView,
  ViewContext,
} from '../hooks/useLayout.js';
import { useOverlay } from '../hooks/useOverlay.js';
import { SubViewsContext, useSubViews } from '../hooks/useSubViews.js';
import { HeaderButton } from '../primitives/HeaderButton.js';
import { cn } from '../utils/cn.js';
import { ViewStack } from './SidePanelSubView.js';

/**
 * For a layout: what the page has in `<SidePanelGroup>`s and `<SidePanelView>`s, one view at a time, with buttons at
 * the right to switch between them. It's pinned to the right edge. If the screen is too narrow
 * for both, it's closed until `<SidePanelTrigger>` slides it in over the page. A page without any of them has no panel.
 */
export function SidePanel() {
  const {
    views,
    view,
    setDetailsOutlet,
    detailsSubViews,
    setViewsOutlet,
    opened,
    setOpened,
  } = useLayout().sidePanel;
  const { path } = useAdmin().location;
  const close = useCallback(() => setOpened(false), [setOpened]);
  const panel = useOverlay(opened, close);

  // Going to another page uncovers it
  useEffect(close, [path, close]);

  return (
    <aside
      ref={panel}
      aria-label="Details"
      tabIndex={-1}
      className={cn(
        'flex w-96 max-w-full shrink-0 flex-col border-l bg-background outline-none xl:sticky xl:top-0 xl:h-svh',
        'max-xl:fixed max-xl:inset-y-0 max-xl:right-0 max-xl:z-30 max-xl:shadow-lg max-xl:transition-[translate,visibility] max-xl:duration-250 max-xl:ease-out motion-reduce:transition-none',
        views.length === 0 && 'hidden',
        !opened && 'max-xl:invisible max-xl:translate-x-full',
      )}
    >
      <SidePanelHeader />

      <div className="flex min-h-0 flex-1">
        <div ref={setViewsOutlet} className="flex min-w-0 flex-1 flex-col">
          <ViewStack
            subViews={detailsSubViews}
            className={view !== DETAILS ? 'hidden' : undefined}
            bodyRef={setDetailsOutlet}
          />
        </div>

        <SidePanelNav />
      </div>
    </aside>
  );
}

function SidePanelHeader() {
  const { view, setOpened } = useLayout().sidePanel;

  return (
    <div className="flex h-(--header-height) shrink-0 items-center justify-between border-b bg-card pl-5">
      <h2 className="truncate text-base font-semibold">{view}</h2>

      <HeaderButton
        className="xl:hidden"
        aria-label="Close the details"
        onClick={() => setOpened(false)}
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
      className="flex w-18 shrink-0 flex-col max-sm:w-12 overflow-y-auto overscroll-contain border-l bg-card"
    >
      {views.includes(DETAILS) && (
        <ViewButton title={DETAILS} icon={<InfoIcon />} />
      )}
      <div ref={setNavOutlet} className="contents" />
    </nav>
  );
}

function ViewButton({
  title,
  icon,
}: Pick<SidePanelViewProps, 'title' | 'icon'>) {
  const { view, setView, alerts } = useLayout().sidePanel;
  const shown = view === title;
  const alert = alerts.find((item) => item.view === title)?.text;

  return (
    <HeaderButton
      className={cn(
        'h-auto min-h-18 w-full min-w-0 px-1 whitespace-normal has-[>svg]:px-1 max-sm:h-12 max-sm:min-h-12',
        shown ? 'bg-foreground/6' : 'text-muted-foreground',
      )}
      aria-current={shown}
      title={alert}
      onClick={() => setView(title)}
    >
      <AlertIcon alert={alert}>{icon}</AlertIcon>
      {title}
    </HeaderButton>
  );
}

/** With a red dot, if there's an alert. */
function AlertIcon({
  alert,
  children,
}: {
  alert: string | undefined;
  children: ReactNode;
}) {
  return (
    <span className="relative">
      {children}
      {alert !== undefined && (
        <span
          data-slot="alert"
          className="absolute -top-0.5 -right-1 size-2 rounded-full bg-destructive ring-2 ring-card"
        />
      )}
    </span>
  );
}

/** For a header: opens the panel over the page, on a narrow screen. */
export function SidePanelTrigger() {
  const { views, alerts, opened, setOpened } = useLayout().sidePanel;
  const alert = alerts[0]?.text;

  if (views.length === 0) {
    return null;
  }

  return (
    <HeaderButton
      className="xl:hidden"
      aria-label="Show the details"
      aria-expanded={opened}
      title={alert}
      onClick={() => setOpened(true)}
    >
      <AlertIcon alert={alert}>
        <PanelRightIcon />
      </AlertIcon>
      Details
    </HeaderButton>
  );
}

export interface SidePanelViewProps {
  /** Short, as it's on the view's button too. No other view of the page can have the same. */
  title: string;
  icon: ReactNode;
  /** Buttons for the whole view. They stay at the bottom of the panel while the groups scroll. */
  footer?: ReactNode;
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
export function SidePanelView({
  title,
  icon,
  footer,
  children,
}: SidePanelViewProps) {
  const { view, viewsOutlet, navOutlet } = useSidePanelView(title);
  const subViews = useSubViews();

  if (!viewsOutlet) {
    return (
      <ViewContext value={title}>
        <SubViewsContext value={subViews}>
          {children}
          {footer}
        </SubViewsContext>
      </ViewContext>
    );
  }

  return (
    <ViewContext value={title}>
      {createPortal(
        <ViewStack
          subViews={subViews}
          className={view !== title ? 'hidden' : undefined}
          footer={footer}
        >
          {children}
        </ViewStack>,
        viewsOutlet,
      )}
      {navOutlet &&
        createPortal(<ViewButton title={title} icon={icon} />, navOutlet)}
    </ViewContext>
  );
}

export interface SidePanelGroupProps {
  /** Not needed if its inputs say enough. */
  title?: string;
  children: ReactNode;
}

/**
 * A part of the page that's shown in the panel at the right: in the `<SidePanelView>` it's in, otherwise in the
 * panel's details. Any component of a page can have one, a plugin's too. Each child is a row, and an input fills its
 * row:
 *
 *   <SidePanelGroup title="Loyalty">
 *     <TextInput label="Points" value={points} onChange={setPoints} />
 *     <SidePanelActions>
 *       <Button onPress={clear}>Clear</Button>
 *     </SidePanelActions>
 *   </SidePanelGroup>
 */
export function SidePanelGroup(props: SidePanelGroupProps) {
  const inView = useContext(SubViewsContext) !== null;

  return inView ? <Group {...props} /> : <DetailsGroup {...props} />;
}

function DetailsGroup(props: SidePanelGroupProps) {
  const { detailsOutlet, detailsSubViews } = useSidePanelView(DETAILS);
  const group = (
    <SubViewsContext value={detailsSubViews}>
      <Group {...props} />
    </SubViewsContext>
  );

  return detailsOutlet ? createPortal(group, detailsOutlet) : group;
}

/** The rows are the frame, so inputs have none of their own: a small label, and the value under it. */
const ROW_CLASSES = [
  '*:px-4 *:py-3',
  '[&>[data-slot=field]]:gap-1 [&>[data-slot=field]]:focus-within:ring-2 [&>[data-slot=field]]:focus-within:ring-ring/60 [&>[data-slot=field]]:focus-within:ring-inset',
  '[&>[data-slot=field]>[data-slot=label]]:text-xs [&>[data-slot=field]>[data-slot=label]]:font-normal [&>[data-slot=field]>[data-slot=label]]:text-muted-foreground',
  '[&_:is(input,textarea,select)]:rounded-none! [&_:is(input,textarea,select)]:border-0! [&_:is(input,textarea,select)]:bg-transparent! [&_:is(input,textarea,select)]:px-0! [&_:is(input,textarea,select)]:shadow-none! [&_:is(input,textarea,select)]:ring-0!',
  '[&_:is(input,select)]:h-7! [&_select+svg]:right-0',
];

function Group({ title, children }: SidePanelGroupProps) {
  const titleId = useId();

  return (
    <section aria-labelledby={title && titleId} className="min-w-0 space-y-2">
      {title && (
        <h3
          id={titleId}
          className="px-1 text-[0.625rem] font-medium tracking-wider text-muted-foreground uppercase"
        >
          {title}
        </h3>
      )}

      <div
        className={cn(
          'divide-y overflow-hidden rounded-lg border bg-card text-sm shadow-panel',
          ROW_CLASSES,
        )}
      >
        {isText(children) ? <div>{children}</div> : children}
      </div>
    </section>
  );
}

/** Text has no element to be a row. */
function isText(children: ReactNode): boolean {
  return Children.toArray(children).every(
    (child) => typeof child === 'string' || typeof child === 'number',
  );
}

export interface SidePanelActionsProps {
  /** One under the other, for longer labels. */
  stacked?: boolean;
  children: ReactNode;
}

const SIDE_BY_SIDE =
  '[&_[data-slot=button]]:flex-1 [&_[data-slot=button]]:border-y-0 [&_[data-slot=button]]:border-l-0 [&_[data-slot=button]:last-child]:border-r-0';
const STACKED =
  'flex-col [&_[data-slot=button]]:border-x-0 [&_[data-slot=button]]:border-t-0 [&_[data-slot=button]:last-child]:border-b-0';

/** The last row of a `<SidePanelGroup>`: its buttons, side by side, without frames. */
export function SidePanelActions({ stacked, children }: SidePanelActionsProps) {
  return (
    <div
      className={cn(
        'flex p-0!',
        '[&_[data-slot=button]]:h-11 [&_[data-slot=button]]:min-w-0 [&_[data-slot=button]]:rounded-none [&_[data-slot=button]]:bg-transparent! [&_[data-slot=button]]:px-2 [&_[data-slot=button]]:focus-visible:ring-inset',
        '[&_[data-slot=button]:hover]:bg-foreground/8!',
        '[&_[data-variant=default]]:text-primary! dark:[&_[data-variant=default]]:text-[color-mix(in_oklab,var(--primary),white_35%)]!',
        stacked ? STACKED : SIDE_BY_SIDE,
      )}
    >
      {children}
    </div>
  );
}
