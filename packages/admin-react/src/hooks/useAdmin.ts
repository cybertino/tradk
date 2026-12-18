import { createContext, useContext } from 'react';

import type { Location } from '../features/pages/hooks/useRouter.js';
import type { NavSection } from '../features/pages/page.types.js';
import type { AdminComponents } from '../features/slots/slot.types.js';

export interface AdminContext {
  /** Where the contract's routes are served, e.g. `/api/admin`. */
  apiUrl: string;
  components: AdminComponents;
  location: Location;
  navigation: NavSection[];
  /** The URL of a page's path, which the browser shows. */
  href(path: string): string;
  /** Goes to a page, by its path with the query: `/customers?search=ada`. */
  navigate(path: string, options?: { replace?: boolean }): void;
}

export const AdminContext = createContext<AdminContext | null>(null);

export function useAdmin(): AdminContext {
  const context = useContext(AdminContext);

  if (!context) {
    throw new Error('This only works within <Admin>.');
  }

  return context;
}
