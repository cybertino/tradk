import type { ReactNode } from 'react';

import type { NavItem, NavSection } from '../features/pages/page.types.js';
import { currentPlace } from '../features/pages/utils/navigation.js';
import { useAdmin } from './useAdmin.js';

export interface PagePlace {
  section: NavSection;
  /** The menu's page that it's under, or is. */
  item: NavItem;
  /** It's a page of its own under the menu's, e.g. an order under Orders. */
  isUnderItem: boolean;
}

/** Where the page with this title is in the menu. */
export function usePagePlace(title: ReactNode): PagePlace | undefined {
  const { location, navigation } = useAdmin();
  const place = currentPlace(navigation);

  if (!place) {
    return undefined;
  }

  // With an item in the side panel the URL is another, but the page is the same
  const isUnderItem =
    place.item.path !== location.path && title !== place.item.title;

  return { ...place, isUnderItem };
}
