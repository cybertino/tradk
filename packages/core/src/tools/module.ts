import { Fn, AnyModule, IModule, FnContext } from './types.js';
import type { AnyTable } from '@tradk/db';

export function defineModule<
  T extends Record<string, AnyTable>,
  F extends Record<string, Fn>,
>(defn: IModule<T, F>) {
  return defn;
}

type FunctionName<M extends AnyModule> = keyof NonNullable<M['functions']> &
  string;

export function addHookTo<M extends AnyModule>(module: M) {
  return {
    before: (fn: FunctionName<M>, hook: Fn) => {},
    after: (fn: FunctionName<M>, hook: Fn) => {},
  };
}
