import type { RequestOf, ResponseOf, Route } from '@tradk/api';
import type { ComponentType } from 'react';

/** What's in the page's URL. */
export interface PageLocation {
  /** From its path: `/customers/:id`. */
  params: Record<string, string>;
  query: Record<string, string>;
}

interface PageBase {
  path: string;
  /** Its place in the navigation. Without it the page is only linked to. */
  nav?: { section: string; title: string };
}

type Input<R extends Route> =
  {} extends RequestOf<R>
    ? { input?(location: PageLocation): RequestOf<R> }
    : { input(location: PageLocation): RequestOf<R> };

type SourcePage<R extends Route, P extends object> = PageBase & {
  /** The route that has the page's data. */
  source: R;
  /** The response as the component's props. */
  transform(response: { data: ResponseOf<R> }, location: PageLocation): P;
  component: ComponentType<NoInfer<P>>;
} & Input<R>;

interface StaticPage extends PageBase {
  component: ComponentType;
}

/** A page as `<Admin>` renders it. */
export interface Page extends PageBase {
  source?: Route;
  input?(location: PageLocation): object;
  transform?(response: { data: any }, location: PageLocation): object;
  component: ComponentType<any>;
}

/** By name, so an app can replace them: `{ ...shop.pages, customerList: definePage({ ... }) }`. */
export type Pages = Record<string, Page>;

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
