import type { Route } from '@tradk/api';

import type { Page, SourcePage, StaticPage } from '../page.types.js';

/**
 *   definePage({
 *     path: '/customers/:id',
 *     source: routes.getCustomer,
 *     input: ({ params }) => ({ params: { id: params.id! } }),
 *     transform: ({ data }) => ({ customer: data }),
 *     component: CustomerDetail,
 *   });
 */
export function definePage<R extends Route, P extends object>(
  page: SourcePage<R, P>,
): Page;
export function definePage(page: StaticPage): Page;
export function definePage(page: unknown): Page {
  return page as Page;
}
