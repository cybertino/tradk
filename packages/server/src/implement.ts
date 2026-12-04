import { ApiError, UnexpectedError, type Route } from '@tradk/api';
import {
  errorDetailsSchema,
  errorStatus,
  normalizeResponse,
  type ResponseAs,
  type ResponseMap,
  type RouteErrors,
} from '@tradk/api/internal';
import type { z } from 'zod';

import type { AppContext, RequestHeaders } from './context.js';
import {
  errorResponse,
  internalErrorResponse,
  reservedErrorResponse,
  type RawResponse,
} from './responses.js';

/** A request as the framework received it, before validation. */
export interface RawRequest {
  params: Record<string, string>;
  query: Record<string, unknown>;
  body: unknown;
  headers: RequestHeaders;
  /** What the adapter and `server.provide()` computed for this request. */
  context: Partial<AppContext>;
}

export type RawHandler = (request: RawRequest) => Promise<RawResponse>;

/** A route bound to its implementation, ready to be registered on an `HttpServer`. */
export interface RouteHandler {
  readonly route: Route;
  readonly handle: RawHandler;
}

// ---------------------------------------------------------------------------
// Handler typing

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

// ---------------------------------------------------------------------------
// Request

const REQUEST_PARTS = ['params', 'query', 'body'] as const;

type RequestPart = (typeof REQUEST_PARTS)[number];

interface ValidationIssue {
  path: (string | number)[];
  message: string;
}

interface ParsedRequest {
  data: Partial<Record<RequestPart, unknown>>;
  issues: ValidationIssue[];
}

function toIssue(part: RequestPart, issue: z.core.$ZodIssue): ValidationIssue {
  const path = issue.path.map((key) => (typeof key === 'symbol' ? String(key) : key));

  return { path: [part, ...path], message: issue.message };
}

function parseRequest(route: Route, request: RawRequest): ParsedRequest {
  const parsed: ParsedRequest = { data: {}, issues: [] };

  for (const part of REQUEST_PARTS) {
    const schema = route.schemas[part];

    if (schema === undefined) {
      continue;
    }

    const result = schema.safeParse(request[part]);

    if (result.success) {
      parsed.data[part] = result.data;

      continue;
    }

    parsed.issues.push(...result.error.issues.map((issue) => toIssue(part, issue)));
  }

  return parsed;
}

function validationErrorResponse(issues: ValidationIssue[]): RawResponse {
  return reservedErrorResponse(400, 'HTTP_VALIDATION_ERROR', 'Invalid request', { issues });
}

// ---------------------------------------------------------------------------
// Errors raised by handlers

function errorRaiser(route: Route) {
  return (code: string, ...args: unknown[]): ApiError => {
    const def = route.schemas.errors?.[code];

    if (def === undefined) {
      throw new Error(`${route.method.toUpperCase()} ${route.path}: error "${code}" isn't declared`);
    }

    const schema = errorDetailsSchema(def);
    const details = schema === undefined ? undefined : args[0];
    const message = (schema === undefined ? args[0] : args[1]) as string | undefined;

    // Wrong details would make the client treat the error as unexpected, so fail here instead
    schema?.parse(details);

    return new ApiError(errorStatus(def), { code, message: message ?? code, details });
  };
}

function thrownToResponse(error: unknown): RawResponse {
  if (error instanceof ApiError && !(error instanceof UnexpectedError)) {
    return errorResponse(error.status, error.code, error.message, error.details);
  }

  console.error(error);

  return internalErrorResponse();
}

// ---------------------------------------------------------------------------
// Response

function bodyFor(schemas: ResponseMap, status: number, body: unknown): unknown {
  return schemas[status] === null ? undefined : body;
}

function variantResponse(route: Route, schemas: ResponseMap, result: unknown): RawResponse {
  const { status, body } = result as { status: number; body: unknown };

  if (!(status in schemas)) {
    throw new Error(`${route.method.toUpperCase()} ${route.path}: handler returned undeclared status ${status}`);
  }

  return { status, body: bodyFor(schemas, status, body) };
}

function resultToResponse(route: Route, result: unknown): RawResponse {
  const schemas = normalizeResponse(route.schemas.response);
  const statuses = Object.keys(schemas).map(Number);

  if (statuses.length > 1) {
    return variantResponse(route, schemas, result);
  }

  const status = statuses[0]!;

  return { status, body: bodyFor(schemas, status, result) };
}

// ---------------------------------------------------------------------------

async function run(route: Route, handler: Handler<Route>, request: RawRequest): Promise<RawResponse> {
  const parsed = parseRequest(route, request);

  if (parsed.issues.length > 0) {
    return validationErrorResponse(parsed.issues);
  }

  try {
    const context = {
      ...request.context,
      ...parsed.data,
      headers: request.headers,
      error: errorRaiser(route),
    } as HandlerContext<Route>;
    const result = await handler(context);

    return resultToResponse(route, result);
  } catch (error) {
    return thrownToResponse(error);
  }
}

/**
 * Binds a route to its implementation. The request is validated against the route's
 * schemas before the handler runs; what the handler returns or throws becomes the response.
 */
export function implement<R extends Route>(
  route: R,
  // NoInfer around the whole handler type: otherwise literal statuses in `{ status: 202, ... }` widen to `number`
  handler: NoInfer<Handler<R>>,
): RouteHandler {
  return {
    route,
    handle: (request) => run(route, handler as unknown as Handler<Route>, request),
  };
}
