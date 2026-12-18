import type { ReactNode } from 'react';

import type { NavSection } from '../features/pages/page.types.js';
import { defineSlot } from '../features/slots/utils/slots.js';
import { NavPanel } from './NavPanel.js';

export interface LayoutProps {
  navigation: NavSection[];
  children: ReactNode;
}

export function DefaultLayout({ navigation, children }: LayoutProps) {
  return (
    <div className="grid min-h-screen grid-cols-[17rem_minmax(0,1fr)] bg-background font-sans text-sm text-foreground">
      <NavPanel navigation={navigation} />
      <main className="w-full max-w-6xl p-8">{children}</main>
    </div>
  );
}

export const Layout = defineSlot('Layout', DefaultLayout);
