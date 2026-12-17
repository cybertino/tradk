import { createClient } from '@tradk/api';

import { shopRoutes } from '../../contract/shop';

export const shopClient = createClient(shopRoutes, '/api/shop');

/** A call's data, or throws its error: what TanStack Query expects. */
export async function dataOf<R extends readonly [unknown, unknown]>(
  call: Promise<R>,
): Promise<Exclude<R[0], undefined>> {
  const [data, error] = await call;

  if (error) {
    throw error;
  }

  return data as Exclude<R[0], undefined>;
}
