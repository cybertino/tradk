import { z } from 'zod';

import { RESERVED_PREFIX } from './errors.js';

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Success statuses (2xx) mapped to their body schema; `null` means no body. */
export type ResponseMap = { [status: number]: z.ZodType | null };

/** A single schema means `200`; a map declares one or more explicit 2xx statuses. */
export type ResponseDef = z.ZodType | ResponseMap;

/** An error's status (4xx/5xx), optionally with a schema for its `details`. */
export type ErrorDef = number | { status: number; details?: z.ZodType };

/** Errors a route can raise, keyed by error code. */
export type ErrorMap = { [code: string]: ErrorDef };

export interface RouteSchemas {
  params?: z.ZodType;
  query?: z.ZodType;
  body?: z.ZodType;
  response: ResponseDef;
  errors?: ErrorMap;
}

export interface Route<
  M extends Method = Method,
  P extends string = string,
  S extends RouteSchemas = RouteSchemas,
> {
  method: M;
  path: P;
  schemas: S;
}

export function isResponseMap(def: ResponseDef): def is ResponseMap {
  return !(def instanceof z.ZodType);
}

/** The response as a status map; a single schema becomes `{ 200: schema }`. */
export function normalizeResponse(def: ResponseDef): ResponseMap {
  return isResponseMap(def) ? def : { 200: def };
}

function assertSuccessStatuses(map: ResponseMap): void {
  const statuses = Object.keys(map).map(Number);

  if (statuses.length === 0) {
    throw new Error('Response map must declare at least one status');
  }

  for (const status of statuses) {
    if (!Number.isInteger(status) || status < 200 || status > 299) {
      throw new Error(
        `Response map may only declare 2xx statuses, got ${status}; errors are thrown as ApiError`,
      );
    }
  }
}

export function errorStatus(def: ErrorDef): number {
  return typeof def === 'number' ? def : def.status;
}

export function errorDetailsSchema(def: ErrorDef): z.ZodType | undefined {
  return typeof def === 'number' ? undefined : def.details;
}

const ERROR_CODE_PATTERN = /^[A-Z][A-Z0-9]*(_[A-Z0-9]+)*$/;

function assertErrorCode(code: string): void {
  if (code.startsWith(RESERVED_PREFIX)) {
    throw new Error(
      `Error code "${code}" is reserved: codes starting with ${RESERVED_PREFIX} are the library's`,
    );
  }

  if (!ERROR_CODE_PATTERN.test(code)) {
    throw new Error(`Error code "${code}" must be UPPER_SNAKE_CASE`);
  }
}

function assertErrorStatus(code: string, def: ErrorDef): void {
  const status = errorStatus(def);

  if (!Number.isInteger(status) || status < 400 || status > 599) {
    throw new Error(
      `Error "${code}" must use a 4xx or 5xx status, got ${status}`,
    );
  }
}

function assertErrors(errors: ErrorMap): void {
  for (const [code, def] of Object.entries(errors)) {
    assertErrorCode(code);
    assertErrorStatus(code, def);
  }
}

/**
 * The compiler reports a mismatch with this at the offending key. It's an object (not a string)
 * so that intersecting it with a literal status doesn't reduce the whole `errors` map to `never`.
 */
type CodeError<Message extends string> = { error: Message };

/** Flags, at the offending key, error codes that are reserved or not UPPER_SNAKE_CASE. */
type CheckErrorCodes<S> = S extends { errors: infer E }
  ? {
      errors: {
        [K in keyof E]: K extends `${typeof RESERVED_PREFIX}${string}`
          ? CodeError<`Error code "${K}" is reserved: codes starting with ${typeof RESERVED_PREFIX} are the library's`>
          : K extends Uppercase<K & string>
            ? E[K]
            : CodeError<`Error code "${K & string}" must be UPPER_SNAKE_CASE`>;
      };
    }
  : unknown;

/** A route as written in `defineRoute()`: its method, path and schemas together. */
export interface RouteDefinition extends RouteSchemas {
  method: Method;
  path: string;
}

/** The schemas part of a definition (everything but method and path). */
type SchemasOf<D extends RouteDefinition> = {
  [K in Exclude<keyof D, 'method' | 'path'>]: D[K];
};

/**
 * Declares a route's contract: shared by the server (`handleRoute()`) and
 * the client.
 *
 *   export const createProduct = defineRoute({
 *     method: 'post',
 *     path: '/products',
 *     body: z.object({ name: z.string() }),
 *     response: z.object({ id: z.string() }),
 *   });
 */
export function defineRoute<const D extends RouteDefinition>(
  definition: D & NoInfer<CheckErrorCodes<D>>,
): Route<D['method'], D['path'], SchemasOf<D>> {
  const { method, path, ...schemas } = definition;

  checkSchemas(schemas);

  return { method, path, schemas } as Route<D['method'], D['path'], SchemasOf<D>>;
}

function checkSchemas(schemas: RouteSchemas): void {
  if (isResponseMap(schemas.response)) {
    assertSuccessStatuses(schemas.response);
  }

  if (schemas.errors !== undefined) {
    assertErrors(schemas.errors);
  }
}

// ---------------------------------------------------------------------------
// Request typing

type Simplify<T> = { [K in keyof T]: T[K] } & {};

/** Absent when there's no schema, optional when the schema accepts `{}`, required otherwise. */
type Field<K extends string, S> = S extends z.ZodType
  ? {} extends z.input<S>
    ? { [_ in K]?: z.input<S> }
    : { [_ in K]: z.input<S> }
  : {};

export type RequestOf<R extends Route> = Simplify<
  Field<'params', R['schemas']['params']> &
    Field<'query', R['schemas']['query']> &
    Field<'body', R['schemas']['body']>
>;

// ---------------------------------------------------------------------------
// Response typing

/** Which side of a schema to type with: what a handler returns, or what the client gets after parsing. */
export type SchemaSide = 'input' | 'output';

export type Infer<S, Side extends SchemaSide> = S extends z.ZodType
  ? Side extends 'input'
    ? z.input<S>
    : z.output<S>
  : undefined;

type IsUnion<T, U = T> = T extends unknown
  ? [U] extends [T]
    ? false
    : true
  : never;

type Statuses<M extends ResponseMap> = keyof M & number;

type Variants<M extends ResponseMap, Side extends SchemaSide> = {
  [S in Statuses<M>]: { status: S; body: Infer<M[S], Side> };
}[Statuses<M>];

/** One status gives the body itself; several give a `{ status, body }` union. */
type MapResponse<M extends ResponseMap, Side extends SchemaSide> =
  true extends IsUnion<Statuses<M>>
    ? Variants<M, Side>
    : Infer<M[Statuses<M>], Side>;

export type ResponseAs<R extends Route, Side extends SchemaSide> =
  R['schemas']['response'] extends infer D
    ? D extends z.ZodType
      ? Infer<D, Side>
      : D extends ResponseMap
        ? MapResponse<D, Side>
        : never
    : never;

/** What the client gets for a successful call (bodies after parsing). */
export type ResponseOf<R extends Route> = ResponseAs<R, 'output'>;
