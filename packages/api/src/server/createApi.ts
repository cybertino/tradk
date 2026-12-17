import { z } from 'zod';

import type { ErrorBody } from '../errors.js';
import {
  errorDetailsSchema,
  errorStatus,
  type ResponseOf,
  type Route,
} from '../route.js';
import type { ReservedCode } from '../errors.js';
import { matchRoute, sortedRoutes, type NamedRoute } from './matchRoute.js';

/** A request as an integration passes it on, before validation. */
export interface RawRequest {
  method: string;
  /** Without the prefix the API is served under, and without the query. */
  path: string;
  query: Record<string, unknown>;
  headers: Record<string, string | string[] | undefined>;
  /** Parsed JSON, if there's a body. */
  body?: unknown;
}

/** `body` is sent as JSON; `undefined` means there's none. */
export interface RawResponse {
  status: number;
  body?: unknown;
}

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** Present, and checked, when the route has a schema for it. */
type Field<K extends string, S> = S extends z.ZodType
  ? { [_ in K]: z.output<S> }
  : {};

export type HandlerRequest<R extends Route> = Simplify<
  Field<'params', R['schemas']['params']> &
    Field<'query', R['schemas']['query']> &
    Field<'body', R['schemas']['body']> & { headers: RawRequest['headers'] }
>;

/**
 * Returns what the client gets, e.g. with a `Date` where the contract has
 * `dateTime()`. An error it throws with a `code` that the route declares
 * (such as an `ActionError`) is sent to the client.
 */
export type Handler<R extends Route> = (
  request: HandlerRequest<R>,
) => Promise<ResponseOf<R>>;

/** One for each route: a missing one doesn't compile. */
export type Handlers<T extends Record<string, Route>> = {
  [K in keyof T]: Handler<T[K]>;
};

export interface ApiOptions {
  /** Whether a request may call a route, by the route's name. Runs before anything else. */
  authorize(request: RawRequest, route: string): boolean | Promise<boolean>;
}

/** Routes with their handlers. An integration (Fastify, Next.js, ...) gives it requests. */
export interface Api {
  handle(request: RawRequest): Promise<RawResponse>;
}

type AnyHandler = (request: Record<string, unknown>) => Promise<unknown>;

/**
 * Implements a contract, all of its routes:
 *
 *   export const adminApi = createApi(routes, { ...shopHandlers, listCustomers }, { authorize });
 *
 * Requests and responses are checked against the routes' schemas.
 */
export function createApi<T extends Record<string, Route>>(
  routes: T,
  handlers: NoInfer<Handlers<T>>,
  { authorize }: ApiOptions,
): Api {
  const sorted = sortedRoutes(routes);

  checkHandlers(sorted, handlers);

  return {
    async handle(request) {
      const match = matchRoute(sorted, request.method, request.path);

      if (!match) {
        return reservedError(404, 'HTTP_ROUTE_NOT_FOUND', 'Route not found');
      }

      const { name, route, params } = match;

      try {
        if (!(await authorize(request, name))) {
          return reservedError(401, 'HTTP_UNAUTHORIZED', 'Not allowed');
        }

        return await runHandler(
          route,
          handlers[name] as unknown as AnyHandler,
          { ...request, params },
        );
      } catch (error) {
        return thrownResponse(route, error);
      }
    },
  };
}

/** For an integration whose framework couldn't read the request, e.g. its JSON. */
export function badRequest(message: string): RawResponse {
  return reservedError(400, 'HTTP_BAD_REQUEST', message);
}

/** For handlers that weren't type checked. */
function checkHandlers(routes: NamedRoute[], handlers: object): void {
  const missing = routes
    .filter(({ name }) => !(name in handlers))
    .map(({ name }) => name);

  if (missing.length > 0) {
    throw new Error(`These routes aren't implemented: ${missing.join(', ')}.`);
  }
}

async function runHandler(
  route: Route,
  handler: AnyHandler,
  request: RawRequest & { params: unknown },
): Promise<RawResponse> {
  const { data, issues } = parseRequest(route, request);

  if (issues.length > 0) {
    return reservedError(400, 'HTTP_VALIDATION_ERROR', 'Invalid request', {
      issues,
    });
  }

  return successResponse(
    route,
    await handler({ ...data, headers: request.headers }),
  );
}

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

const REQUEST_PARTS = ['params', 'query', 'body'] as const;

interface ValidationIssue {
  path: string[];
  message: string;
}

function parseRequest(
  route: Route,
  request: Partial<Record<(typeof REQUEST_PARTS)[number], unknown>>,
): { data: Record<string, unknown>; issues: ValidationIssue[] } {
  const data: Record<string, unknown> = {};
  const issues: ValidationIssue[] = [];

  for (const part of REQUEST_PARTS) {
    const result = route.schemas[part]?.safeParse(request[part]);

    if (result?.success) {
      data[part] = result.data;
    } else if (result) {
      issues.push(
        ...result.error.issues.map(({ path, message }) => ({
          path: [part, ...path.map(String)],
          message,
        })),
      );
    }
  }

  return { data, issues };
}

// ---------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------

function successResponse(route: Route, result: unknown): RawResponse {
  const statuses = Object.keys(route.schemas.response).map(Number);

  if (statuses.length === 1) {
    return encodedResponse(route, statuses[0]!, result);
  }

  const { status, body } = result as { status: number; body: unknown };

  return encodedResponse(route, status, body);
}

/** The body as JSON has it. Fields that aren't in the schema are left out, so nothing is sent by accident. */
function encodedResponse(
  route: Route,
  status: number,
  body: unknown,
): RawResponse {
  const schema = route.schemas.response[status];

  if (schema === undefined) {
    throw new Error(
      `${route.method.toUpperCase()} ${route.path}: undeclared status ${status}.`,
    );
  }

  return schema === null
    ? { status }
    : { status, body: z.encode(schema, body) };
}

function reservedError(
  status: number,
  code: ReservedCode,
  message: string,
  details?: unknown,
): RawResponse {
  return { status, body: { code, message, details } satisfies ErrorBody };
}

function thrownResponse(route: Route, error: unknown): RawResponse {
  const { code, message, details } = error as Partial<ErrorBody>;
  const declared =
    typeof code === 'string' ? route.schemas.errors?.[code] : undefined;

  if (declared !== undefined) {
    const body = {
      code,
      message,
      details: errorDetailsSchema(declared) && details,
    };

    return { status: errorStatus(declared), body };
  }

  console.error(error);

  return reservedError(500, 'HTTP_INTERNAL_ERROR', 'Internal server error');
}
