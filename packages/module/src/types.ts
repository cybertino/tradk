import type { AnyTableClass, DbContext, MigrationList } from '@tradk/db';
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
}

export type AnyModule = IModule<Record<string, AnyTableClass>, Record<string, Fn>>;

/** A module, as the app takes it (`createApp({ modules: [...] })`). */
export type TradkModule = AnyModule;

type Flatten<T> = { [K in keyof T]: T[K] } & {};

/** What `use(module)` returns: the module's tables and functions, in one object. */
export type UsedModule<M extends AnyModule> = Flatten<
  NonNullable<M['tables']> & NonNullable<M['functions']>
>;
