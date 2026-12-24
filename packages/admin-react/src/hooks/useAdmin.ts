import { createContext, useContext } from 'react';

import type { Location } from '../features/pages/hooks/useRouter.js';
import type { NavSection } from '../features/pages/page.types.js';
import type { AdminComponents } from '../features/slots/slot.types.js';

/** A file that the app has, e.g. for a product's image. */
export interface UploadedFile {
  /** The asset's. */
  id: string;
  url: string;
  /** A smaller version, if the app has one. */
  thumbnailUrl?: string;
}

/** Stores a file. What it throws is shown. */
export type UploadFile = (file: File) => Promise<UploadedFile>;

export interface NavigateOptions {
  /** Going back skips the current page. */
  replace?: boolean;
  /** Doesn't ask about unsaved changes, e.g. as they've just been saved. */
  force?: boolean;
  /** Scrolls to where the page was when it was left, e.g. going back to a list. */
  restoreScroll?: boolean;
}

export interface AdminContext {
  /** Where the contract's routes are served, e.g. `/api/admin`. */
  apiUrl: string;
  /** Stores a file, if the app has a place for files. */
  uploadFile?: UploadFile;
  components: AdminComponents;
  location: Location;
  /** The path of the page that the current one is under, if the page says so. */
  parent?: string;
  /** The titles of the pages that were visited, by their paths. */
  titles: Map<string, string>;
  navigation: NavSection[];
  /** The URL of a page's path, which the browser shows. */
  href(path: string): string;
  /** Where a page was last, with its query: `/customers?search=ada`. Its path if it wasn't visited. */
  lastVisitOf(path: string): string;
  /** Goes to a page, by its path with the query: `/customers?search=ada`. */
  navigate(path: string, options?: NavigateOptions): void;
  /** For `useUnsavedChanges()`: there are some until the returned function is called. */
  keepUnsaved(): () => void;
}

export const AdminContext = createContext<AdminContext | null>(null);

export function useAdmin(): AdminContext {
  const context = useContext(AdminContext);

  if (!context) {
    throw new Error('This only works within <Admin>.');
  }

  return context;
}
