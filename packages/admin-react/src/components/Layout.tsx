import { type CSSProperties, type ReactNode, useEffect } from 'react';

import type { NavSection } from '../features/pages/page.types.js';
import { defineSlot } from '../features/slots/utils/slots.js';
import { useAdmin } from '../hooks/useAdmin.js';
import {
  Sidebar,
  SidebarInset,
  SidebarProvider,
  useSidebar,
} from '../primitives/Sidebar.js';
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
 * A header, and under it the menu, the page and its side panel. On a narrow screen the menu opens over the page, and
 * the panel is under it.
 */
export function DefaultLayout({ title, navigation, children }: LayoutProps) {
  return (
    <SidebarProvider
      className="flex-col bg-background font-sans text-sm text-foreground"
      style={{ '--header-height': '4.5rem' } as CSSProperties}
    >
      <Header title={title} />

      <div className="flex flex-1">
        <Menu navigation={navigation} />

        <div className="flex min-w-0 flex-1 max-xl:flex-col">
          <SidebarInset className="p-4 lg:p-8">{children}</SidebarInset>
          <SidePanel />
        </div>
      </div>
    </SidebarProvider>
  );
}

export const Layout = defineSlot('Layout', DefaultLayout);

function Menu({ navigation }: { navigation: NavSection[] }) {
  const { path } = useAdmin().location;
  const { setOpenMobile } = useSidebar();

  // Going to another page uncovers it
  useEffect(() => setOpenMobile(false), [path, setOpenMobile]);

  return (
    <Sidebar className="top-(--header-height) h-[calc(100svh-var(--header-height))]">
      <NavPanel navigation={navigation} />
    </Sidebar>
  );
}
