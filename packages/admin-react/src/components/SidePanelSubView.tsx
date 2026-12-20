import { ArrowLeftIcon, ChevronRightIcon } from 'lucide-react';
import {
  createContext,
  type ReactNode,
  type Ref,
  type RefObject,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';

import {
  type SubViews,
  SubViewsContext,
  usePresence,
  useSubViews,
} from '../hooks/useSubViews.js';
import { Button } from '../primitives/Button.js';
import { cn } from '../utils/cn.js';

/** What's hidden stays visible while it slides out, and what's shown is visible at once, so it can have the focus. */
const SCREEN =
  '[grid-area:1/1] flex min-h-0 min-w-0 flex-col duration-250 ease-out motion-reduce:transition-none';
const SHOWN = 'transition-[translate]';
const HIDDEN = 'invisible transition-[translate,visibility]';

/** Where the buttons at the bottom of a view are. */
const FooterContext = createContext<HTMLElement | null>(null);

interface ViewStackProps {
  subViews: SubViews;
  className?: string;
  /** The element the groups are in. */
  bodyRef?: Ref<HTMLDivElement>;
  header?: ReactNode;
  footer?: ReactNode;
  children?: ReactNode;
}

/** A view with its groups and footer. A sub-view that opens pushes it out to the left. */
export function ViewStack({
  subViews,
  className,
  bodyRef,
  header,
  footer,
  children,
}: ViewStackProps) {
  const { covered, setOutlet } = subViews;
  const [footerOutlet, setFooterOutlet] = useState<HTMLElement | null>(null);

  return (
    <div
      className={cn(
        'grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] overflow-clip',
        className,
      )}
    >
      <div
        inert={covered}
        className={cn(SCREEN, covered ? `${HIDDEN} -translate-x-full` : SHOWN)}
      >
        {header}

        <div
          ref={bodyRef}
          className="grid flex-1 content-start gap-6 px-4 py-6 lg:px-8 xl:overflow-y-auto xl:px-4"
        >
          <SubViewsContext value={subViews}>
            <FooterContext value={footerOutlet}>{children}</FooterContext>
          </SubViewsContext>
        </div>

        <div
          ref={setFooterOutlet}
          className="empty:hidden flex shrink-0 flex-col gap-3 border-t bg-card px-4 py-4 lg:px-8 xl:px-4"
        >
          {footer}
        </div>
      </div>

      <div ref={setOutlet} className="contents" />
    </div>
  );
}

/**
 * The view's `footer`, from within its content, e.g. by a form that's only there once its data has loaded:
 *
 *   <SidePanelFooter>
 *     <Button intent="primary" submit form={id}>Save</Button>
 *   </SidePanelFooter>
 */
export function SidePanelFooter({ children }: { children: ReactNode }) {
  const outlet = useContext(FooterContext);

  return outlet && createPortal(children, outlet);
}

export interface SidePanelSubViewProps {
  /** On the row, and over the sub-view. */
  title: string;
  /** On the row, under the title: what there is, e.g. the value that's changed in the sub-view. */
  summary?: ReactNode;
  /** At the right of the row, instead of the arrow, e.g. a button that removes what it's about. */
  aside?: ReactNode;
  /** In `<SidePanelActions>`: a button with this opens it, instead of a row. */
  button?: ReactNode;
  /** Buttons that stay at the bottom, as a `<SidePanelView>`'s. */
  footer?: ReactNode;
  /** With `onOpenChange`, for a page that opens it on its own. */
  open?: boolean;
  onOpenChange?(open: boolean): void;
  /** Its `<SidePanelGroup>`s. They're only mounted while it's open. */
  children: ReactNode;
}

/**
 * A row of a `<SidePanelGroup>` that opens a view of its own: it slides in from the right and pushes out the one it's
 * in, until going back. It can have sub-views too:
 *
 *   <SidePanelGroup title="Options">
 *     <SidePanelSubView title="Size" summary="S, M, L">
 *       <SidePanelGroup title="Values">…</SidePanelGroup>
 *     </SidePanelSubView>
 *   </SidePanelGroup>
 */
export function SidePanelSubView({
  title,
  summary,
  aside,
  button,
  footer,
  open: openFromOutside,
  onOpenChange,
  children,
}: SidePanelSubViewProps) {
  const parent = useContext(SubViewsContext);
  const [openHere, setOpenHere] = useState(false);
  const open = openFromOutside ?? openHere;
  const screen = useRef<HTMLDivElement>(null);
  const present = usePresence(open, screen);
  const row = useReturningFocus(open, parent?.covered ?? false);
  const cover = parent?.cover;

  useLayoutEffect(() => (open ? cover?.() : undefined), [open, cover]);

  function change(next: boolean): void {
    setOpenHere(next);
    onOpenChange?.(next);
  }

  return (
    <>
      {button === undefined ? (
        <Row
          ref={row}
          title={title}
          summary={summary}
          aside={aside}
          open={open}
          onOpen={() => change(true)}
        />
      ) : (
        <Button
          ref={row}
          type="button"
          variant="outline"
          aria-expanded={open}
          onClick={() => change(true)}
        >
          {button}
        </Button>
      )}

      {present &&
        parent?.outlet &&
        createPortal(
          <Screen
            screen={screen}
            open={open}
            title={title}
            footer={footer}
            onBack={() => change(false)}
          >
            {children}
          </Screen>,
          parent.outlet,
        )}
    </>
  );
}

interface RowProps extends Pick<
  SidePanelSubViewProps,
  'title' | 'summary' | 'aside'
> {
  ref: Ref<HTMLButtonElement>;
  open: boolean;
  onOpen(): void;
}

function Row({ ref, title, summary, aside, open, onOpen }: RowProps) {
  return (
    <div data-slot="row" className="flex items-center p-0!">
      <button
        ref={ref}
        type="button"
        aria-expanded={open}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3 text-left outline-none hover:bg-foreground/4 focus-visible:ring-2 focus-visible:ring-ring/60 focus-visible:ring-inset"
        onClick={onOpen}
      >
        <span className="grid min-w-0 flex-1 gap-1">
          <span className="truncate font-medium">{title}</span>
          {summary && (
            <span className="truncate text-xs text-muted-foreground">
              {summary}
            </span>
          )}
        </span>

        {!aside && (
          <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
        )}
      </button>

      {aside && <div className="shrink-0 px-1.5">{aside}</div>}
    </div>
  );
}

interface ScreenProps {
  screen: RefObject<HTMLDivElement | null>;
  open: boolean;
  title: string;
  footer: ReactNode;
  onBack(): void;
  children: ReactNode;
}

function Screen({
  screen,
  open,
  title,
  footer,
  onBack,
  children,
}: ScreenProps) {
  const subViews = useSubViews();
  const back = useRef<HTMLButtonElement>(null);

  // Unless something in it took the focus. Scrolling to it would break the sliding
  useEffect(() => {
    if (open && !screen.current?.contains(document.activeElement)) {
      back.current?.focus({ preventScroll: true });
    }
  }, [open, screen]);

  return (
    <div
      ref={screen}
      role="group"
      aria-label={title}
      inert={!open}
      className={cn(
        SCREEN,
        'starting:translate-x-full',
        open ? SHOWN : `${HIDDEN} translate-x-full`,
      )}
    >
      <ViewStack
        subViews={subViews}
        footer={footer}
        header={
          <div className="flex shrink-0 items-center gap-2 border-b bg-card px-2 py-1.5 lg:px-6 xl:px-2">
            <Button
              ref={back}
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Back"
              onClick={onBack}
            >
              <ArrowLeftIcon />
            </Button>
            <h3 className="truncate text-sm font-semibold">{title}</h3>
          </div>
        }
      >
        {children}
      </ViewStack>
    </div>
  );
}

/** For the row: it has the focus again after the sub-view was closed, once it's not covered. */
function useReturningFocus(
  open: boolean,
  covered: boolean,
): RefObject<HTMLButtonElement | null> {
  const row = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpen.current = true;
    } else if (wasOpen.current && !covered) {
      wasOpen.current = false;
      row.current?.focus({ preventScroll: true });
    }
  }, [open, covered]);

  return row;
}
