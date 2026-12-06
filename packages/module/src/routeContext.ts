import { ApiError, type Route } from '@tradk/api';
import type { z } from 'zod';
import type { Handler, RouteHandler } from './routes.js';
import type { FnContext } from './types.js';

/** What a module's routes need from the request, as schemas: `{ user: z.object({ id: z.string() }) }`. */
export type ContextShape = Record<string, z.ZodType>;

/** The values of a context shape: what the app has to be able to provide. */
export type ContextValues<S extends ContextShape> = { [K in keyof S]: z.output<S[K]> };

/**
 * The values as a handler sees them: each may be `undefined`, since the app
 * can't always provide it (no logged-in user). Rules narrow them.
 */
export type OptionalValues<S extends ContextShape> = {
  [K in keyof S]: z.output<S[K]> | undefined;
};

/** What a rule receives: the app's context (`db`) and the route context's values. */
export type RuleContext<S extends ContextShape> = FnContext & OptionalValues<S>;

/**
 * A check on the route context, made by `routeContext.rule()`: returns the
 * values it guarantees, or an error to respond with. It can be used with the
 * context it was made for, or any context extending it.
 */
export interface ContextRule<S extends ContextShape, N> {
  /** @internal */
  readonly run: (context: RuleContext<S>) => unknown;
  /** @internal Type only: what it guarantees, and the shapes it accepts (contravariant). */
  readonly __types?: { narrows: N; accepts: (shape: S) => void };
}

/** Handlers that receive the route context values `V`. */
export interface RouteContextHandlers<V> {
  /** Like `handleRoute()`, with the route context's values in the handler's context. */
  handleRoute<R extends Route>(
    route: R,
    // NoInfer around the whole handler type: otherwise literal statuses in `{ status: 202, ... }` widen to `number`
    handler: NoInfer<Handler<R, V>>,
  ): RouteHandler;
}

/** A module's route context, from `defineRouteContext()`. */
export interface RouteContext<S extends ContextShape = ContextShape>
  extends RouteContextHandlers<OptionalValues<S>> {
  readonly shape: S;

  /**
   * A reusable check, for `check()`. It returns the values it guarantees
   * (their types narrow the context), or an error to respond with:
   *
   *   export const authenticated = routeContext.rule(({ user }) =>
   *     user ? { user } : new ContextRequiredError('user'),
   *   );
   */
  rule<Ret>(check: (context: RuleContext<S>) => Ret | Promise<Ret>): ContextRule<S, Exclude<Ret, ApiError>>;

  /**
   * Handlers that run only when the rules pass, in order; the first error
   * is the response:
   *
   *   routeContext.check(authenticated).handleRoute(createProduct, ({ user }) => ...);   // user is defined
   */
  check<const Rules extends ContextRule<S, object>[]>(
    ...rules: Rules
  ): RouteContextHandlers<Simplify<OptionalValues<S> & Narrowed<Rules>>>;

  /**
   * This context plus more keys, e.g. a module building on its dependency's
   * context. Rules of this context work with the extended one:
   *
   *   export const routeContext = auth.routeContext.extend({ tenant: z.string() });
   */
  extend<More extends ContextShape>(shape: More): RouteContext<Simplify<S & More>>;
}

type Simplify<T> = { [K in keyof T]: T[K] } & {};

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never;

/** What the rules guarantee together. */
type Narrowed<Rules extends ContextRule<any, object>[]> = UnionToIntersection<
  NonNullable<Rules[number]['__types']>['narrows']
>;

type AnyHandler = (context: Record<string, unknown>) => unknown;

type AnyRule = ContextRule<ContextShape, object>;

/** Keys the handler's context already has; a route context can't use them. */
const RESERVED_KEYS = ['db', 'params', 'query', 'body', 'headers', 'error'];

/**
 * Declares what the module's routes need from the request, before its
 * handlers (they're typed from it). The app provides it
 * (`createApp({ routeContext })`), but a value may be `undefined` for a
 * request, so handlers see each as optional; rules require them.
 *
 *   export const routeContext = defineRouteContext({
 *     user: z.object({ id: z.string() }),
 *   });
 *
 * Only route handlers see it: functions get what they need as arguments.
 * A key the app doesn't provide at all answers 501, and a value that
 * doesn't match its schema 500 (both are the app's bugs).
 */
export function defineRouteContext<S extends ContextShape>(shape: S): RouteContext<S> {
  checkKeys(shape);

  return {
    shape,
    ...handlers(shape, []),
    rule: (check) => ({ run: check as AnyRule['run'] }),
    check: (...rules) => handlers(shape, rules as AnyRule[]) as never,
    extend: (more) => defineRouteContext({ ...shape, ...more }) as never,
  } as RouteContext<S>;
}

function checkKeys(shape: ContextShape): void {
  for (const key of RESERVED_KEYS) {
    if (key in shape) {
      throw new Error(`defineRouteContext: "${key}" is already in every handler's context; use another name.`);
    }
  }
}

function handlers(shape: ContextShape, rules: AnyRule[]): RouteContextHandlers<object> {
  return {
    handleRoute: (route, handler) => {
      const run = handler as unknown as AnyHandler;

      return {
        route,
        handler: (context: Record<string, unknown>) => then(withContext(shape, rules, context), run),
      } as unknown as RouteHandler;
    },
  };
}

/** The context with the shape's values read and the rules applied; a promise only if there are rules. */
function withContext(
  shape: ContextShape,
  rules: AnyRule[],
  context: Record<string, unknown>,
): Record<string, unknown> | Promise<Record<string, unknown>> {
  const values = { ...context, ...readContext(shape, context) };

  return rules.length === 0 ? values : applyRules(rules, values);
}

async function applyRules(rules: AnyRule[], values: Record<string, unknown>): Promise<Record<string, unknown>> {
  for (const rule of rules) {
    const result = await rule.run(values as never);

    if (result instanceof ApiError) throw result;

    Object.assign(values, result);
  }

  return values;
}

/** `next(value)`, after `value` resolves if it's a promise (so handlers without rules stay synchronous). */
function then<T, R>(value: T | Promise<T>, next: (value: T) => R): R | Promise<R> {
  return value instanceof Promise ? value.then(next) : next(value);
}

/** The shape's values from the context, validated; `undefined` where there's none. */
function readContext(shape: ContextShape, context: Record<string, unknown>): Record<string, unknown> {
  const values: Record<string, unknown> = {};

  for (const [key, schema] of Object.entries(shape)) {
    values[key] = readValue(key, schema, context);
  }

  return values;
}

function readValue(key: string, schema: z.ZodType, context: Record<string, unknown>): unknown {
  if (!(key in context)) throw notProvided(key);

  const value = context[key];

  if (value == null) return undefined;

  const result = schema.safeParse(value);

  if (result.success) return result.data;

  throw new Error(`The route context value "${key}" doesn't match what a module expects: ${result.error.message}`);
}

/** A key the app doesn't provide at all: 501, logged for the app's developers. */
function notProvided(key: string): ApiError {
  console.error(`A module needs "${key}" in the route context, but the app doesn't provide it.`);

  return new ApiError(501, { code: 'HTTP_NOT_IMPLEMENTED', message: 'Not implemented' });
}
