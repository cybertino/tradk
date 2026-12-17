import { z } from 'zod';

import {
  ApiError,
  UnexpectedError,
  type ErrorBody,
  type ErrorOf,
  type RouteErrors,
} from './errors.js';
import {
  errorDetailsSchema,
  errorStatus,
  type RequestOf,
  type ResponseOf,
  type Route,
} from './route.js';

/**
 * What a client call resolves to: `[data, undefined]` on success, `[undefined, error]` for any error
 * response — one the route declares, or an `UnexpectedError`.
 */
export type Result<R extends Route> =
  | [data: ResponseOf<R>, error: undefined]
  | [data: undefined, error: ErrorOf<R> | UnexpectedError<RouteErrors<R>>];

/** The request argument may be omitted when nothing in it is required. */
type Args<R extends Route> =
  {} extends RequestOf<R> ? [request?: RequestOf<R>] : [request: RequestOf<R>];

export type Client<T extends Record<string, Route>> = {
  [K in keyof T]: (...args: Args<T[K]>) => Promise<Result<T[K]>>;
};

interface RequestInput {
  params?: unknown;
  query?: unknown;
  body?: unknown;
}

const errorBodySchema = z.object({
  code: z.string(),
  message: z.string(),
  details: z.unknown().optional(),
});

function buildPath(path: string, params: unknown): string {
  const values = (params ?? {}) as Record<string, unknown>;

  return path.replace(/:(\w+)/g, (_, name: string) => {
    const value = values[name];

    if (value === undefined) {
      throw new Error(`Missing path param "${name}" for ${path}`);
    }

    return encodeURIComponent(String(value));
  });
}

function appendQueryValue(
  search: URLSearchParams,
  key: string,
  value: unknown,
): void {
  if (value === undefined || value === null) {
    return;
  }

  if (Array.isArray(value)) {
    for (const item of value) {
      appendQueryValue(search, key, item);
    }

    return;
  }

  search.append(
    key,
    value instanceof Date ? value.toISOString() : String(value),
  );
}

function buildQuery(query: unknown): string {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(
    (query ?? {}) as Record<string, unknown>,
  )) {
    appendQueryValue(search, key, value);
  }

  const queryString = search.toString();

  return queryString ? `?${queryString}` : '';
}

function buildInit(route: Route, request: RequestInput): RequestInit {
  const method = route.method.toUpperCase();

  if (request.body === undefined) {
    return { method };
  }

  return {
    method,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(request.body),
  };
}

/** Falls back to a generic error when the body isn't the standard envelope (e.g. a proxy's HTML page). */
async function readErrorBody(res: Response): Promise<ErrorBody> {
  const json: unknown = await res.json().catch(() => undefined);
  const parsed = errorBodySchema.safeParse(json);

  if (parsed.success) {
    return parsed.data;
  }

  return { code: 'HTTP_ERROR', message: `${res.status} ${res.statusText}` };
}

/** The body with typed details if it matches a declared error (code, status and details schema). */
function matchDeclaredError(
  route: Route,
  status: number,
  body: ErrorBody,
): ErrorBody | undefined {
  const def = route.schemas.errors?.[body.code];

  if (def === undefined || errorStatus(def) !== status) {
    return undefined;
  }

  const schema = errorDetailsSchema(def);

  if (schema === undefined) {
    return { ...body, details: undefined };
  }

  const parsed = schema.safeParse(body.details);

  return parsed.success ? { ...body, details: parsed.data } : undefined;
}

async function resolveError<R extends Route>(
  route: R,
  res: Response,
): Promise<Result<R>> {
  const body = await readErrorBody(res);
  const declared = matchDeclaredError(route, res.status, body);

  if (declared === undefined) {
    return [undefined, new UnexpectedError(res.status, body)];
  }

  return [undefined, new ApiError(res.status, declared)] as Result<R>;
}

async function resolveData<R extends Route>(
  route: R,
  res: Response,
): Promise<ResponseOf<R>> {
  const schemas = route.schemas.response;
  const schema = schemas[res.status];

  if (schema === undefined) {
    throw new Error(
      `${route.method.toUpperCase()} ${route.path}: undeclared status ${res.status}`,
    );
  }

  const body = schema === null ? undefined : schema.parse(await res.json());

  if (Object.keys(schemas).length > 1) {
    return { status: res.status, body } as ResponseOf<R>;
  }

  return body as ResponseOf<R>;
}

/** Calls one route, e.g. `callRoute('/api/admin', listCustomers, { query })`. */
export async function callRoute<R extends Route>(
  baseUrl: string,
  route: R,
  request: RequestInput = {},
): Promise<Result<R>> {
  const url =
    baseUrl.replace(/\/+$/, '') +
    buildPath(route.path, request.params) +
    buildQuery(request.query);
  const res = await fetch(url, buildInit(route, request));

  if (!res.ok) {
    return resolveError(route, res);
  }

  return [await resolveData(route, res), undefined] as Result<R>;
}

export function createClient<T extends Record<string, Route>>(
  routes: T,
  baseUrl: string,
): Client<T> {
  const entries = Object.entries(routes).map(([name, r]) => [
    name,
    (request?: RequestInput) => callRoute(baseUrl, r, request),
  ]);

  return Object.fromEntries(entries) as Client<T>;
}
