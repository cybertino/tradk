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
    <div className="tradk-admin">
      <NavPanel navigation={navigation} />
      <main>{children}</main>
    </div>
  );
}

export const Layout = defineSlot('Layout', DefaultLayout);
