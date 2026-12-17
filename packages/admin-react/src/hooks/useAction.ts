import {
  callRoute,
  type RequestOf,
  type ResponseOf,
  type Result,
  type Route,
} from '@tradk/api';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useRef, useState } from 'react';

import { useAdmin } from './useAdmin.js';

export interface UseActionOptions<R extends Route> {
  /** Runs before pages get their data again, e.g. to leave the page of what was deleted. */
  onSuccess?(data: ResponseOf<R>): void;
}

/**
 * Calls a route that changes something, after which pages get their data again:
 *
 *   const { run, running } = useAction(routes.updateCustomer);
 *   const [, error] = await run({ params: { id }, body: { name } });
 */
export function useAction<R extends Route>(
  route: R,
  { onSuccess }: UseActionOptions<R> = {},
) {
  const { apiUrl } = useAdmin();
  const queryClient = useQueryClient();
  const [running, setRunning] = useState(false);
  const latest = useRef(onSuccess);

  latest.current = onSuccess;

  const run = useCallback(
    async (request: RequestOf<R>): Promise<Result<R>> => {
      setRunning(true);

      try {
        const result = await callRoute(apiUrl, route, request);

        if (!result[1]) {
          latest.current?.(result[0] as ResponseOf<R>);

          await queryClient.invalidateQueries();
        }

        return result;
      } finally {
        setRunning(false);
      }
    },
    [apiUrl, route, queryClient],
  );

  return { run, running };
}
