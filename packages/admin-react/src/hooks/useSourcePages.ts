import {
  callRoute,
  type RequestOf,
  type ResponseOf,
  type Route,
} from '@tradk/api';
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';

import type { MoreRows } from '../features/pages/page.types.js';
import { useAdmin } from './useAdmin.js';

/** A page of a list's response: its rows, and whether there are more. */
type ListResponse = { hasMore: boolean } & Record<string, unknown>;

/**
 * The pages of a list that are loaded, as one response: the rows of all of them under `rows`, the rest from the last.
 * The list's route takes `query.page`. They're loaded again after a `useAction()`, and kept while the page is left,
 * so going back to it shows as many as before.
 */
export function useSourcePages<R extends Route>(
  route: R,
  request: RequestOf<R>,
  rows: string,
) {
  const { apiUrl } = useAdmin();

  const { data, error, fetchNextPage, isFetchingNextPage } = useInfiniteQuery({
    queryKey: ['route', route.method, route.path, request, 'pages'],
    initialPageParam: 1,
    getNextPageParam: (last: ListResponse, all) =>
      last.hasMore ? all.length + 1 : undefined,
    // While another search loads, the current one stays
    placeholderData: keepPreviousData,

    queryFn: async ({ pageParam }) => {
      const [body, refused] = await callRoute(
        apiUrl,
        route,
        withPage(request, pageParam),
      );

      if (refused) {
        throw refused;
      }

      return body as ListResponse;
    },
  });

  const more: MoreRows = {
    load: () => void fetchNextPage(),
    loading: isFetchingNextPage,
  };

  return {
    data: data && (joined(data.pages, rows) as ResponseOf<R>),
    loaded: data !== undefined,
    error,
    more,
  };
}

function withPage<R extends Route>(
  request: RequestOf<R>,
  page: number,
): RequestOf<R> {
  const { query } = request as { query?: object };

  return { ...request, query: { ...query, page } };
}

function joined(pages: ListResponse[], rows: string): ListResponse {
  return {
    ...pages.at(-1)!,
    [rows]: pages.flatMap((page) => page[rows] as unknown[]),
  };
}
