import {
  callRoute,
  type RequestOf,
  type ResponseOf,
  type Route,
} from '@tradk/api';
import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAdmin } from './useAdmin.js';

/**
 * The data of a route, which is loaded again after a `useAction()`. Pages have theirs with `source`, so it's for what's
 * opened on a page:
 *
 *   const { data, error } = useSource(routes.getFacet, { params: { id } });
 */
export function useSource<R extends Route>(
  route: R,
  request: RequestOf<R>,
  /** If not `enabled`, it keeps what it has, e.g. while it slides out. */
  { enabled = true }: { enabled?: boolean } = {},
) {
  const { apiUrl } = useAdmin();

  const { data, error } = useQuery({
    queryKey: ['route', route.method, route.path, request],
    enabled,
    // While the next page or search loads, the current one stays
    placeholderData: keepPreviousData,

    queryFn: async () => {
      const [body, refused] = await callRoute(apiUrl, route, request);

      if (refused) {
        throw refused;
      }

      return { body: body as ResponseOf<R> };
    },
  });

  return { data: data?.body, loaded: data !== undefined, error };
}
