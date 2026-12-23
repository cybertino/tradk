import { useState } from 'react';

/** The titles of the pages that were visited, by their paths, for the breadcrumbs of the pages under them. */
export function usePageTitles() {
  const [titles] = useState(() => new Map<string, string>());

  return titles;
}
