import { Fn, AnyModule, IModule, FnContext } from './types.js';
import type { AnyModelClass } from '@tradk/db';

export function defineModule<
  M extends Record<string, AnyModelClass>,
  F extends Record<string, Fn>,
>(defn: IModule<M, F>) {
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
