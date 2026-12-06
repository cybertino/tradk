import type { ApiError, Route } from '@tradk/api';
import type { ResponseAs, RouteErrors } from '@tradk/api/internal';
import type { z } from 'zod';
import type { FnContext } from './types.js';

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

/**
 * What a handler receives: the parsed request, the app's context (`db`),
 * `headers`, `error`, and its module's route context values `X`
 * (see `defineRouteContext()`).
 */
export type HandlerContext<R extends Route, X = {}> = HandlerRequest<R> &
  FnContext &
  X & {
    headers: RequestHeaders;
    error: RaiseError<R>;
  };

/**
 * Returns the response body (or `{ status, body }` when the route declares several
 * success statuses). Bodies are typed with the schemas' input, i.e. before any transform.
 */
export type Handler<R extends Route, X = {}> = (
  context: HandlerContext<R, X>,
) => ResponseAs<R, 'input'> | Promise<ResponseAs<R, 'input'>>;

/**
 * A route and the function that handles it, as `handleRoute()` returns it.
 * `X` is what the handler needs from the server besides the request; only a
 * server that provides it accepts the handler.
 */
export interface RouteHandler<X = {}> {
  readonly route: Route;
  readonly handler: Handler<Route, X>;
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
 *
 * For values from the request (the logged-in user, ...), see
 * `defineRouteContext()`.
 */
export function handleRoute<R extends Route>(
  route: R,
  // NoInfer around the whole handler type: otherwise literal statuses in `{ status: 202, ... }` widen to `number`
  handler: NoInfer<Handler<R>>,
): RouteHandler {
  return { route, handler: handler as unknown as Handler<Route> };
}
