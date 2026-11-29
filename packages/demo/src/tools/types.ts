import type { AnyTableClass, DbContext, MigrationList } from '@tradk/db';

export interface FnContext {
  db: DbContext;
  // transaction: PgTransaction<PgQueryResultHKT>;
  /**
   * A module's tables (camelCase) and functions (bound to this context):
   *
   *   const { customers, createCustomer } = use(crm);
   *   await db.query(customers);
   *   await createCustomer(data);
   */
  use<M extends AnyModule>(module: M): UsedModule<M>;
}

export interface Fn<A extends any[] = any[], R = any> {
  (context: FnContext, ...args: A): R;
}

export interface IModule<
  T extends Record<string, AnyTableClass>,
  F extends Record<string, Fn>,
> {
  /**
   * The tables this module provides. `defineModule()` exposes them under
   * camelCase keys: `{ Customers }` → `customers`.
   */
  tables?: T;
  functions?: F;
  /** The module's migrations (`src/migrations/index.ts`). */
  migrations?: MigrationList;
}

export type AnyModule = IModule<
  Record<string, AnyTableClass>,
  Record<string, Fn>
>;

/** `{ Customers: X, OrderItems: Y }` → `{ customers: X, orderItems: Y }`. */
export type CamelCaseKeys<T> = {
  [K in keyof T as K extends string ? Uncapitalize<K> : K]: T[K];
};

type OmitContext<F> = F extends (context: any, ...args: infer A) => infer R
  ? (...args: A) => R
  : never;

type Flatten<T> = { [K in keyof T]: T[K] } & {};

/**
 * What `use(module)` returns: the module's tables (already camelCase) and
 * its functions without the context argument, in one object.
 */
export type UsedModule<M extends AnyModule> = Flatten<
  NonNullable<M['tables']> & {
    [K in keyof NonNullable<M['functions']>]: OmitContext<
      NonNullable<M['functions']>[K]
    >;
  }
>;
