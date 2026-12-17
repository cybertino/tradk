import type { z } from 'zod';

import type { ErrorMap, Route } from './route.js';

/** The single error envelope every route responds with on failure. */
export interface ErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

type ErrorDetails<E> = E extends { details: infer S extends z.ZodType }
  ? z.output<S>
  : undefined;

/** One handler per declared code plus `HTTP_UNEXPECTED`; every key is required. */
export type ErrorHandlers<M extends ErrorMap, T> = {
  [C in keyof M & string]: (error: ApiError<C, ErrorDetails<M[C]>, M>) => T;
} & {
  HTTP_UNEXPECTED: (error: UnexpectedError<M>) => T;
};

/** Rejects handler keys that aren't codes of the route. */
type NoExtraHandlers<H, M extends ErrorMap> = {
  [K in Exclude<keyof H, keyof ErrorHandlers<M, unknown>>]: never;
};

/** Union of what the handlers return, so each may return a different type. */
type HandlersResult<H> = {
  [K in keyof H]: H[K] extends (...args: never[]) => infer R ? R : never;
}[keyof H];

/**
 * An error response. `M` is the route's whole error map, so `handle()` on any of
 * its errors requires a handler for every code the route can return.
 */
export class ApiError<
  C extends string = string,
  D = unknown,
  M extends ErrorMap = ErrorMap,
> extends Error {
  readonly status: number;
  readonly code: C;
  readonly details: D;

  constructor(status: number, body: ErrorBody) {
    super(body.message);

    this.name = 'ApiError';
    this.status = status;
    this.code = body.code as C;
    this.details = body.details as D;
  }

  /** Calls the handler for this error's code; the compiler checks every code has one. */
  handle<H extends ErrorHandlers<M, unknown>>(
    handlers: H & NoInfer<NoExtraHandlers<H, M>>,
  ): HandlersResult<H> {
    const handler = (
      handlers as unknown as Record<string, (error: this) => HandlersResult<H>>
    )[this.code];

    return handler(this);
  }
}

/** Every code the library itself sends or uses starts with this; routes can't declare such codes. */
export const RESERVED_PREFIX = 'HTTP_';

export const UNEXPECTED = 'HTTP_UNEXPECTED';

/** The codes the library currently sends or uses (all start with `RESERVED_PREFIX`). */
export const RESERVED_CODES = [
  UNEXPECTED,
  'HTTP_ERROR',
  'HTTP_BAD_REQUEST',
  'HTTP_VALIDATION_ERROR',
  'HTTP_ROUTE_NOT_FOUND',
  'HTTP_INTERNAL_ERROR',
  'HTTP_NOT_IMPLEMENTED',
  'HTTP_UNAUTHORIZED',
  'HTTP_FORBIDDEN',
] as const;

export type ReservedCode = (typeof RESERVED_CODES)[number];

/**
 * An error the route doesn't declare (500, unknown code, details not matching the schema).
 * Its code is always `'HTTP_UNEXPECTED'`, so checking `code` still narrows declared errors;
 * what the server actually sent is kept on `original`.
 */
export class UnexpectedError<M extends ErrorMap = ErrorMap> extends ApiError<
  typeof UNEXPECTED,
  undefined,
  M
> {
  readonly original: ErrorBody;

  constructor(status: number, original: ErrorBody) {
    super(status, { code: UNEXPECTED, message: original.message });

    this.name = 'UnexpectedError';
    this.original = original;
  }
}

/** The route's error map; empty when it declares no errors. */
export type RouteErrors<R extends Route> = R['schemas']['errors'] extends infer E extends ErrorMap
  ? E
  : {};

/** Union of the errors a route declares; `never` when it declares none. */
export type ErrorOf<R extends Route> = {
  [C in keyof RouteErrors<R> & string]: ApiError<
    C,
    ErrorDetails<RouteErrors<R>[C]>,
    RouteErrors<R>
  >;
}[keyof RouteErrors<R> & string];
