import type { AnyTableClass } from '@tradk/db';
import { currentContext } from './context.js';
import type { ContextShape } from './routeContext.js';
import type { AnyModule, Fn, FnBody, IModule, UsedModule } from './types.js';

/**
 * Defines a module. `use(module)` returns its tables and functions in one
 * object (`const { Customers, createCustomer } = use(crm)`), so their names
 * must not collide.
 */
export function defineModule<
  T extends Record<string, AnyTableClass> = {},
  F extends Record<string, Fn> = {},
  S extends ContextShape = {},
>(defn: IModule<T, F, S>): IModule<T, F, S> {
  for (const key of Object.keys(defn.tables ?? {})) {
    if (defn.functions && key in defn.functions) {
      throw new Error(
        `defineModule: "${key}" is both a table and a function. use() merges them, so names must be unique.`,
      );
    }
  }

  return defn;
}

/**
 * A module's tables and functions, in one object: how other modules use it.
 * Its migrations and routes are for the app, so they're left out.
 *
 *   const { Products, createProduct } = use(catalog);
 */
export function use<M extends AnyModule>(module: M): UsedModule<M> {
  return { ...module.tables, ...module.functions } as UsedModule<M>;
}

/**
 * Defines a module function. It's called without the context, which comes
 * from the request it runs in:
 *
 *   export const createStore = defineFn(async ({ db }, store: NewStore) => {
 *     await createOwner(store.owner);            // this module's function
 *     const { createProduct } = use(catalog);    // another module's
 *     await createProduct(store.product);
 *   });
 */
export function defineFn<A extends any[], R>(body: FnBody<A, R>): Fn<A, R> {
  const fn = (...args: A) => body(currentContext(), ...args);

  return fn as Fn<A, R>;
}

type FunctionName<M extends AnyModule> = keyof NonNullable<M['functions']> & string;

/** Not implemented yet: the hooks are accepted but never run. */
export function addHookTo<M extends AnyModule>(module: M) {
  return {
    before: (fn: FunctionName<M>, hook: FnBody) => {},
    after: (fn: FunctionName<M>, hook: FnBody) => {},
  };
}
