import type {
  AnyTableExtension,
  AppTableClass,
  ExtensionColumns,
  WithPluginColumns,
} from '@tradk/db';

import type { ActionInput, ActionResult, AnyAction } from './action.js';
import type { Core } from './core.js';
import type { ActionExtension, Plugin } from './plugin.js';

/** The app's plugins, by the key it gives them. */
export type Plugins<C extends Core = any> = Record<string, Plugin<C>>;

/** `true` if nothing is in the type: no plugin adds anything there. */
type IsEmpty<T> = [keyof T] extends [never] ? true : false;

/** What the plugin adds to the core's table or action `K`, or `never`. */
type Added<P extends Plugin, TPart extends 'tables' | 'actions', K> =
  ReturnType<P> extends { extend: { [X in TPart]: infer M } }
    ? K extends keyof M
      ? M[K]
      : never
    : never;

// ---------------------------------------------------------------------------
// Tables
// ---------------------------------------------------------------------------

type Columns<E> = E extends AnyTableExtension ? ExtensionColumns<E> : never;

/** `{ delivery: { date } }`: the columns plugins add to the core's table `K`. */
export type PluginColumns<P extends Plugins, K> = {
  [
    X in keyof P as [Added<P[X], 'tables', K>] extends [never] ? never : X
  ]: Columns<Added<P[X], 'tables', K>>;
};

/** The columns of all plugins, by the table's database name, as relations find their target. */
type AllPluginColumns<C extends Core, P extends Plugins> = {
  [
    K in keyof C['tables'] as IsEmpty<PluginColumns<P, K>> extends true
      ? never
      : C['tables'][K]['tableName']
  ]: PluginColumns<P, K>;
};

/** Without plugins' columns, the core's own tables. */
export type AppTables<C extends Core, P extends Plugins> =
  IsEmpty<AllPluginColumns<C, P>> extends true
    ? C['tables']
    : {
        [K in keyof C['tables']]: AppTableClass<
          C['tables'][K],
          AllPluginColumns<C, P>
        >;
      };

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------

type InputOf<E> = [E] extends [never]
  ? never
  : E extends ActionExtension<any, infer I, any, any>
    ? I
    : never;

type ResultOf<E> = [E] extends [never]
  ? never
  : E extends ActionExtension<any, any, any, infer R>
    ? Exclude<R, void | undefined>
    : never;

/** The second argument: each plugin's data by its key, all optional. */
export type PluginInputs<P extends Plugins, K> = {
  [
    X in keyof P as [InputOf<Added<P[X], 'actions', K>>] extends [never]
      ? never
      : X
  ]?: InputOf<Added<P[X], 'actions', K>>;
};

/** What the plugins' `after` return, by key. */
export type PluginResults<P extends Plugins, K> = {
  [
    X in keyof P as [ResultOf<Added<P[X], 'actions', K>>] extends [never]
      ? never
      : X
  ]: ResultOf<Added<P[X], 'actions', K>>;
};

type WithResults<R, TAdded> =
  IsEmpty<TAdded> extends true ? R : [R] extends [void] ? TAdded : R & TAdded;

/**
 * What the app gets from an action: the rows it returns have the plugins'
 * columns (`G`), as the actions read the app's tables.
 */
type AppResult<A extends AnyAction, TResults, G> = WithResults<
  IsEmpty<G> extends true
    ? ActionResult<A>
    : WithPluginColumns<ActionResult<A>, G>,
  TResults
>;

/** An action as the app calls it. One without input takes `undefined` before the plugins' data. */
export type AppAction<A extends AnyAction, TInputs, TResults, G = {}> =
  IsEmpty<TInputs> extends true
    ? (...args: Parameters<A>) => Promise<AppResult<A, TResults, G>>
    : Parameters<A> extends []
      ? (
          input?: undefined,
          data?: TInputs,
        ) => Promise<AppResult<A, TResults, G>>
      : (
          input: ActionInput<A>,
          data?: TInputs,
        ) => Promise<AppResult<A, TResults, G>>;

export type AppActions<C extends Core, P extends Plugins> = {
  [K in keyof C['actions']]: AppAction<
    C['actions'][K],
    PluginInputs<P, K>,
    PluginResults<P, K>,
    AllPluginColumns<C, P>
  >;
};

// ---------------------------------------------------------------------------
// Plugins
// ---------------------------------------------------------------------------

type Part<D, K extends string> = D extends { [X in K]: infer V } ? V : {};

/** The plugins' own tables and actions, by key. */
export type AppPlugins<P extends Plugins> = {
  [X in keyof P]: {
    tables: Part<ReturnType<P[X]>, 'tables'>;
    actions: Part<ReturnType<P[X]>, 'actions'>;
  };
};
