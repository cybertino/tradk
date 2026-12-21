import { useCallback, useRef } from 'react';

import type { Location } from './useRouter.js';

/** Where each page was last, with its query, e.g. a list with its filters: `/products?search=mug&page=2`. */
export function useLastVisits(location: Location | undefined) {
  const visits = useRef(new Map<string, string>());

  if (location) {
    visits.current.set(location.path, pathWithQuery(location));
  }

  return useCallback((path: string) => visits.current.get(path) ?? path, []);
}

function pathWithQuery({ path, query }: Location): string {
  const search = new URLSearchParams(query);

  return search.size > 0 ? `${path}?${search}` : path;
}
