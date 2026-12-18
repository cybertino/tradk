import type { ReactNode } from 'react';

import { SidebarTrigger } from '../primitives/Sidebar.js';
import { HeaderActions } from './HeaderActions.js';
import { SidePanelTrigger } from './SidePanel.js';

/** Above the menu and the page. The title is over the menu, or after its button on a narrow screen. */
export function Header({ title }: { title: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 flex h-(--header-height) shrink-0 items-center gap-3 border-b bg-card pr-4 max-lg:pl-4 lg:gap-6 lg:pr-8">
      <div className="min-w-0 truncate text-lg font-semibold max-lg:order-1 lg:-mb-px lg:flex lg:w-(--sidebar-width) lg:shrink-0 lg:items-center lg:self-stretch lg:border-b lg:border-sidebar-border/30 lg:bg-sidebar lg:px-6 lg:text-xl lg:text-sidebar-accent-foreground">
        {title}
      </div>

      <SidebarTrigger />

      <div className="order-2 ml-auto flex shrink-0 items-center gap-3">
        <HeaderActions />
        <SidePanelTrigger />
      </div>
    </header>
  );
}
