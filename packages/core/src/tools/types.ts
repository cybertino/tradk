import type { AnyModelClass, DbContext } from '@tradk/db';

export interface FnContext {
  db: DbContext;
  // transaction: PgTransaction<PgQueryResultHKT>;
  /** The models a module provides: `const { Customer } = useModels(crm)`. */
  useModels<M extends AnyModule>(module: M): UsedModels<M>;
  /** A module's functions, bound to this context: `const { createCustomer } = useFunctions(crm)`. */
  useFunctions<M extends AnyModule>(module: M): UsedFunctions<M>;
}

export interface Fn<A extends any[] = any[], R = any> {
  (context: FnContext, ...args: A): R;
}

export interface IModule<
  M extends Record<string, AnyModelClass>,
  F extends Record<string, Fn>,
> {
  /** The models this module provides (exposed by `useModels(module)`). */
  models?: M;
  functions?: F;
}

export type AnyModule = IModule<
  Record<string, AnyModelClass>,
  Record<string, Fn>
>;

type OmitContext<F> = F extends (context: any, ...args: infer A) => infer R
  ? (...args: A) => R
  : never;

/** What `useModels(module)` returns: the module's models as they are. */
export type UsedModels<M extends AnyModule> = NonNullable<M['models']>;

/** What `useFunctions(module)` returns: its functions, without the context argument. */
export type UsedFunctions<M extends AnyModule> = {
  [K in keyof NonNullable<M['functions']>]: OmitContext<
    NonNullable<M['functions']>[K]
  >;
};
