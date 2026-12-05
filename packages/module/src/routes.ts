import type { ApiError, Route } from '@tradk/api';
import type { ResponseAs, RouteErrors } from '@tradk/api/internal';
import type { z } from 'zod';

/**
 * Data every route handler receives besides its request, e.g. `db` (added
 * by `@tradk/app`) or the authenticated user. Packages and apps add fields
 * with declaration merging:
 *
 *   declare module '@tradk/module' {
 *     interface AppContext {
 *       user: User | undefined;
 *     }
 *   }
 *
 * The server fills them for each request; a declared field nobody provides
 * is `undefined`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface AppContext {}

/** Request headers; names are lower-case. */
export type RequestHeaders = Record<string, string | string[] | undefined>;

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** Present (parsed) when the route has a schema for it, absent otherwise. */
type Field<K extends string, S> = S extends z.ZodType ? { [_ in K]: z.output<S> } : {};

export type HandlerRequest<R extends Route> = Simplify<
  Field<'params', R['schemas']['params']> &
    Field<'query', R['schemas']['query']> &
    Field<'body', R['schemas']['body']>
>;

/** `details` is required when the error declares a schema for it; the message is optional. */
type ErrorArgs<E> = E extends { details: infer S extends z.ZodType }
  ? [details: z.input<S>, message?: string]
  : [message?: string];

/** Creates one of the route's declared errors, to be thrown: `throw error('USER_EXISTS', { field })`. */
export type RaiseError<R extends Route> = <const C extends keyof RouteErrors<R> & string>(
  code: C,
  ...args: ErrorArgs<RouteErrors<R>[C]>
) => ApiError<C>;

export type HandlerContext<R extends Route> = HandlerRequest<R> &
  AppContext & {
    headers: RequestHeaders;
    error: RaiseError<R>;
  };

/**
 * Returns the response body (or `{ status, body }` when the route declares several
 * success statuses). Bodies are typed with the schemas' input, i.e. before any transform.
 */
export type Handler<R extends Route> = (
  context: HandlerContext<R>,
) => ResponseAs<R, 'input'> | Promise<ResponseAs<R, 'input'>>;

/** A route and the function that handles it, as `handleRoute()` returns it. */
export interface RouteHandler<R extends Route = Route> {
  readonly route: R;
  readonly handler: Handler<R>;
}

/**
 * Handles a route (a contract from `@tradk/api`). The server validates the
 * request against the route's schemas before the handler runs; what the
 * handler returns or throws becomes the response.
 *
 *   export const getProductHandler = handleRoute(getProduct, async ({ params, error }) => {
 *     const product = await findProduct(params.id);
 *     if (!product) throw error('NOT_FOUND');
 *     return product;
 *   });
 */
export function handleRoute<R extends Route>(
  route: R,
  // NoInfer around the whole handler type: otherwise literal statuses in `{ status: 202, ... }` widen to `number`
  handler: NoInfer<Handler<R>>,
): RouteHandler {
  return { route, handler: handler as unknown as Handler<Route> };
}
