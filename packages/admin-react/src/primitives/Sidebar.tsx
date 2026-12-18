import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva } from 'class-variance-authority';
import { PanelLeftIcon } from 'lucide-react';
import {
  type ComponentProps,
  createContext,
  type CSSProperties,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useIsMobile } from '../hooks/useIsMobile.js';
import { cn } from '../utils/cn.js';
import { Button } from './Button.js';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from './Sheet.js';

const WIDTH = '18rem';
const KEYBOARD_SHORTCUT = 'b';

interface SidebarContext {
  /** Next to the page, on a wide screen. */
  open: boolean;
  setOpen(open: boolean): void;
  /** Over the page, on a narrow one. */
  openMobile: boolean;
  setOpenMobile(open: boolean): void;
  isMobile: boolean;
  toggleSidebar(): void;
  /** The sheet is rendered in it, so that it has the theme. */
  wrapper: RefObject<HTMLDivElement | null>;
}

const SidebarContext = createContext<SidebarContext | null>(null);

export function useSidebar(): SidebarContext {
  const context = useContext(SidebarContext);

  if (!context) {
    throw new Error('This only works within <SidebarProvider>.');
  }

  return context;
}

export function SidebarProvider({
  className,
  style,
  ...props
}: ComponentProps<'div'>) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(true);
  const [openMobile, setOpenMobile] = useState(false);
  const wrapper = useRef<HTMLDivElement>(null);

  const toggleSidebar = useCallback(() => {
    const toggle = isMobile ? setOpenMobile : setOpen;

    toggle((current) => !current);
  }, [isMobile]);

  useShortcut(toggleSidebar);

  const context = useMemo(
    () => ({
      open,
      setOpen,
      openMobile,
      setOpenMobile,
      isMobile,
      toggleSidebar,
      wrapper,
    }),
    [open, openMobile, isMobile, toggleSidebar],
  );

  return (
    <SidebarContext.Provider value={context}>
      <div
        ref={wrapper}
        data-slot="sidebar-wrapper"
        style={{ '--sidebar-width': WIDTH, ...style } as CSSProperties}
        className={cn('flex min-h-svh w-full', className)}
        {...props}
      />
    </SidebarContext.Provider>
  );
}

/** Ctrl+B or Cmd+B. */
function useShortcut(toggleSidebar: () => void): void {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    }

    window.addEventListener('keydown', onKeyDown);

    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggleSidebar]);
}

export function Sidebar(props: ComponentProps<'div'>) {
  const { isMobile } = useSidebar();

  return isMobile ? (
    <MobileSidebar>{props.children}</MobileSidebar>
  ) : (
    <DesktopSidebar {...props} />
  );
}

function MobileSidebar({ children }: ComponentProps<'div'>) {
  const { openMobile, setOpenMobile, wrapper } = useSidebar();

  return (
    <Sheet open={openMobile} onOpenChange={setOpenMobile}>
      <SheetContent
        container={wrapper}
        data-slot="sidebar"
        className="w-(--sidebar-width) bg-sidebar p-0 text-sidebar-foreground"
        side="left"
      >
        <SheetHeader className="sr-only">
          <SheetTitle>Menu</SheetTitle>
        </SheetHeader>
        <div className="flex h-full w-full flex-col">{children}</div>
      </SheetContent>
    </Sheet>
  );
}

function DesktopSidebar({
  className,
  children,
  ...props
}: ComponentProps<'div'>) {
  const { open } = useSidebar();

  return (
    <div
      className="group text-sidebar-foreground"
      data-state={open ? 'expanded' : 'collapsed'}
      data-slot="sidebar"
    >
      {/* Keeps the place of the one below, which doesn't scroll with the page */}
      <div className="w-(--sidebar-width) transition-[width] duration-200 ease-linear group-data-[state=collapsed]:w-0" />

      {/* Invisible when folded, so that Tab doesn't go into it */}
      <div
        data-slot="sidebar-container"
        className={cn(
          'fixed inset-y-0 left-0 z-10 flex h-svh w-(--sidebar-width) flex-col border-r bg-sidebar transition-[left,visibility] duration-200 ease-linear group-data-[state=collapsed]:invisible group-data-[state=collapsed]:left-[calc(var(--sidebar-width)*-1)]',
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </div>
  );
}

export function SidebarTrigger({
  className,
  ...props
}: Omit<ComponentProps<typeof Button>, 'onClick'>) {
  const { isMobile, open, openMobile, toggleSidebar } = useSidebar();

  return (
    <Button
      data-slot="sidebar-trigger"
      variant="ghost"
      size="icon"
      aria-label="Toggle the menu"
      aria-expanded={isMobile ? openMobile : open}
      className={cn('text-muted-foreground', className)}
      {...props}
      onClick={toggleSidebar}
    >
      <PanelLeftIcon className="size-5" />
    </Button>
  );
}

export function SidebarInset({ className, ...props }: ComponentProps<'main'>) {
  return (
    <main
      data-slot="sidebar-inset"
      className={cn(
        'relative flex w-full min-w-0 flex-1 flex-col bg-background',
        className,
      )}
      {...props}
    />
  );
}

export function SidebarHeader({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-header"
      className={cn('flex shrink-0 flex-col gap-2 p-2', className)}
      {...props}
    />
  );
}

export function SidebarContent({ className, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="sidebar-content"
      className={cn(
        'flex min-h-0 flex-1 flex-col gap-2 overflow-auto p-2',
        className,
      )}
      {...props}
    />
  );
}

export function SidebarMenu({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu"
      className={cn('flex w-full min-w-0 flex-col gap-1', className)}
      {...props}
    />
  );
}

export function SidebarMenuItem({ className, ...props }: ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-item"
      className={cn('relative', className)}
      {...props}
    />
  );
}

/** For what is a button or a link of its own, e.g. an accordion's trigger. */
export const sidebarMenuButtonVariants = cva(
  'flex h-10 w-full items-center gap-3 overflow-hidden rounded-md px-3 text-left text-sm font-medium text-sidebar-foreground ring-sidebar-ring outline-hidden transition-colors hover:text-sidebar-accent-foreground focus-visible:ring-2 data-panel-open:text-sidebar-accent-foreground [&>svg]:size-4.5 [&>svg]:shrink-0',
);

/** Its line goes under the menu item's icon, and behind the current page. */
export function SidebarMenuSub({ className, ...props }: ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="sidebar-menu-sub"
      className={cn(
        'relative flex min-w-0 flex-col gap-1 before:absolute before:inset-y-0 before:left-[21px] before:border-l before:border-dashed before:border-sidebar-border',
        className,
      )}
      {...props}
    />
  );
}

export function SidebarMenuSubItem({
  className,
  ...props
}: ComponentProps<'li'>) {
  return (
    <li
      data-slot="sidebar-menu-sub-item"
      className={cn('relative', className)}
      {...props}
    />
  );
}

export function SidebarMenuSubButton({
  render,
  isActive = false,
  className,
  ...props
}: useRender.ComponentProps<'a'> & { isActive?: boolean }) {
  return useRender({
    defaultTagName: 'a',
    props: mergeProps<'a'>(
      {
        className: cn(
          'relative flex h-9 min-w-0 items-center rounded-md pr-3 pl-[42px] text-sm font-normal text-sidebar-foreground ring-sidebar-ring outline-hidden hover:text-sidebar-accent-foreground hover:no-underline focus-visible:ring-2 data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground data-active:before:absolute data-active:before:left-[18px] data-active:before:size-[7px] data-active:before:rounded-full data-active:before:bg-current',
          className,
        ),
      },
      props,
    ),
    render,
    state: { slot: 'sidebar-menu-sub-button', active: isActive },
  });
}
