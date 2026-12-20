import { type CSSProperties, type ReactNode, useEffect } from 'react';

import type { NavSection } from '../features/pages/page.types.js';
import { defineSlot } from '../features/slots/utils/slots.js';
import { useAdmin } from '../hooks/useAdmin.js';
import { useLayout } from '../hooks/useLayout.js';
import {
  Sidebar,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from '../primitives/Sidebar.js';
import { cn } from '../utils/cn.js';
import { Header } from './Header.js';
import { NavPanel } from './NavPanel.js';
import { SidePanel } from './SidePanel.js';

export interface LayoutProps {
  /** The shop's name or its logo. */
  title: ReactNode;
  navigation: NavSection[];
  children: ReactNode;
}

/**
 * The menu at the left, and the page at the right: its header, its content, and its side panel next to both. On a
 * narrow screen the menu opens over the page, and the panel is under the content. There's no button for the menu, only
 * Ctrl+B: an app that needs one puts a `<SidebarTrigger>` in its `HeaderActions`.
 */
export function DefaultLayout({ title, navigation, children }: LayoutProps) {
  const { hasRoom } = useLayout();

  return (
    <SidebarProvider
      className="bg-background font-sans text-sm text-foreground"
      style={{ '--header-height': '4.5rem' } as CSSProperties}
    >
      <Menu title={title} navigation={navigation} />

      <div
        className={cn(
          'flex min-w-0 flex-1 max-xl:flex-col',
          hasRoom && 'lg:pr-96',
        )}
      >
        {/* On a narrow screen the header stays above the panel too */}
        <div className="flex min-w-0 flex-1 flex-col max-xl:contents">
          <Header />
          <SidebarInset className="p-4 lg:p-8">{children}</SidebarInset>
        </div>

        <SidePanel />
      </div>
    </SidebarProvider>
  );
}

export const Layout = defineSlot('Layout', DefaultLayout);

function Menu({ title, navigation }: Omit<LayoutProps, 'children'>) {
  const { path } = useAdmin().location;
  const { setOpenMobile } = useSidebar();

  // Going to another page uncovers it
  useEffect(() => setOpenMobile(false), [path, setOpenMobile]);

  return (
    <Sidebar>
      <SidebarHeader className="h-(--header-height) justify-center border-b border-sidebar-border/30 px-8 text-xl font-semibold text-sidebar-accent-foreground">
        <div className="truncate">{title}</div>
      </SidebarHeader>

      <NavPanel navigation={navigation} />
    </Sidebar>
  );
}
