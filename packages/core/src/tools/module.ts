import type { AnyTableClass } from '@tradk/db';
import type { AnyModule, CamelCaseKeys, Fn, IModule } from './types.js';

/**
 * Defines a module. Table keys are converted to camelCase, so
 * `tables: { Customers }` is used as `const { customers } = use(module)`.
 * Tables and functions share that one namespace, so their names must not
 * collide.
 */
export function defineModule<
  T extends Record<string, AnyTableClass> = {},
  F extends Record<string, Fn> = {},
>(defn: IModule<T, F>): IModule<CamelCaseKeys<T>, F> {
  const tables = defn.tables && camelCaseKeys(defn.tables);
  for (const key of Object.keys(tables ?? {})) {
    if (defn.functions && key in defn.functions) {
      throw new Error(
        `defineModule: "${key}" is both a table and a function. use() merges them, so names must be unique.`,
      );
    }
  }
  return { ...defn, tables } as IModule<CamelCaseKeys<T>, F>;
}

function camelCaseKeys<T extends Record<string, unknown>>(
  record: T,
): CamelCaseKeys<T> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    const camel = key.charAt(0).toLowerCase() + key.slice(1);
    if (camel in out) {
      throw new Error(
        `defineModule: tables "${key}" and another key both become "${camel}".`,
      );
    }
    out[camel] = value;
  }
  return out as CamelCaseKeys<T>;
}

type FunctionName<M extends AnyModule> = keyof NonNullable<M['functions']> &
  string;

export function addHookTo<M extends AnyModule>(module: M) {
  return {
    before: (fn: FunctionName<M>, hook: Fn) => {},
    after: (fn: FunctionName<M>, hook: Fn) => {},
  };
}
