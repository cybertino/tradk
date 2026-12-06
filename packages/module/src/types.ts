import type { AnyTableClass, DbContext, MigrationList } from '@tradk/db';
import type { ContextShape, ContextValues, RouteContext } from './routeContext.js';
import type { RouteHandler } from './routes.js';

/** What module functions get from the app: one per request (or job). */
export interface FnContext {
  db: DbContext;
}

/** A function's body, as passed to `defineFn()`: the context comes first. */
export interface FnBody<A extends any[] = any[], R = any> {
  (context: FnContext, ...args: A): R;
}

/**
 * A module function, as `defineFn()` returns it: called without the
 * context, which comes from the one the app runs the request in.
 */
export interface Fn<A extends any[] = any[], R = any> {
  (...args: A): R;
  /** @internal Type only: made by `defineFn()`. */
  readonly [fnBrand]: true;
}

declare const fnBrand: unique symbol;

export interface IModule<
  T extends Record<string, AnyTableClass>,
  F extends Record<string, Fn>,
  S extends ContextShape = {},
> {
  /**
   * The module's short name, e.g. `'shop'`: lowercase letters, digits and
   * `_`. Its tables live in that namespace (the `shop` schema on Postgres).
   */
  name: string;
  /** The tables this module provides, by class name: `{ Customers, Orders }`. */
  tables?: T;
  functions?: F;
  /** The module's migrations (`src/migrations/index.ts`), applied by the app on `start()`. */
  migrations?: MigrationList;
  /** The routes it serves (`handleRoute(route, handler)`), by the app's server. */
  routes?: RouteHandler[];
  /** What its routes need from the request (`defineRouteContext({...})`), provided by the app. */
  routeContext?: RouteContext<S>;
}

export type AnyModule = IModule<Record<string, AnyTableClass>, Record<string, Fn>, any>;

/** The route context values a module needs (`{}` without `routeContext`). */
export type ModuleRouteContext<M> = M extends IModule<any, any, infer S> ? ContextValues<S> : {};

type UnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never;

/**
 * What the app's `routeContext` returns for the modules: every key any of
 * them needs (same keys merged), each value possibly `undefined`.
 */
export type RouteContextFor<M extends readonly AnyModule[]> = Provided<
  UnionToIntersection<ModuleRouteContext<M[number]>>
>;

type Provided<C> = { [K in keyof C]-?: C[K] | undefined };

/** A module, as the app takes it (`createApp({ modules: [...] })`). */
export type TradkModule = AnyModule;

type Flatten<T> = { [K in keyof T]: T[K] } & {};

/** What `use(module)` returns: the module's tables and functions, in one object. */
export type UsedModule<M extends AnyModule> = Flatten<
  NonNullable<M['tables']> & NonNullable<M['functions']>
>;
