import type { AnyTable, DbContext } from '@tradk/db';

export interface FnContext {
  db: DbContext;
  // transaction: PgTransaction<PgQueryResultHKT>;
  use<M extends AnyModule>(module: M): IUsedModule<M>;
}

export interface Fn<A extends any[] = any[], R = any> {
  (context: FnContext, ...args: A): R;
}

export interface IModule<
  T extends Record<string, AnyTable>,
  F extends Record<string, Fn>,
> {
  tables?: T;
  functions?: F;
}

export type AnyModule = IModule<
  Record<string, AnyTable>,
  Record<string, Fn>
>;

type OmitContext<F> = F extends (context: any, ...args: infer A) => infer R
  ? (...args: A) => R
  : never;

type Flatten<T> = { [K in keyof T]: T[K] } & {};

export type IUsedModule<M extends AnyModule> = Flatten<
  NonNullable<M['tables']> & {
    [K in keyof NonNullable<M['functions']>]: OmitContext<
      NonNullable<M['functions']>[K]
    >;
  }
>;
