import type {
  AnyTableClass,
  AnyTableExtension,
  MigrationList,
} from '@tradk/db';

import type { ActionInput, ActionResult, AnyAction } from './action.js';
import type { ActionContext } from './context.js';
import type { Core } from './core.js';
import type { EventHandler } from './event.js';
import type { Job } from './jobs/job.js';
import type { Schema } from './schema.js';

/** What a plugin adds to one of the core's actions. */
export interface ActionExtension<
  A extends AnyAction = any,
  TInput = any,
  TData = any,
  TAdded = any,
> {
  /** The data the app can give the plugin, by the plugin's key, in the second argument. */
  input?: Schema<TInput, TData>;
  /**
   * Runs before the action, in its transaction: e.g. to refuse it by
   * throwing, which undoes everything. It can't change the action's input.
   * `data` is missing when the app gave none, and always when another action
   * called this one.
   */
  before?(
    context: ActionContext,
    args: { input: ActionInput<A>; data: TData | undefined },
  ): Promise<void> | void;
  /**
   * Runs after the action, in its transaction. What it returns is added to
   * the action's result under the plugin's key. `data` is as for `before`.
   */
  after?(
    context: ActionContext,
    args: {
      input: ActionInput<A>;
      result: ActionResult<A>;
      data: TData | undefined;
    },
  ): Promise<TAdded> | TAdded;
}

/** Describes what a plugin adds to `action`, which gives `before` and `after` their types. */
export function extendAction<
  A extends AnyAction,
  TInput = never,
  TData = never,
  TAdded = void,
>(
  _action: A,
  extension: ActionExtension<A, TInput, TData, TAdded>,
): ActionExtension<A, TInput, TData, TAdded> {
  return extension;
}

/** What `definePlugin()`'s function returns. */
export interface PluginDefinition<C extends Core = any> {
  /** The plugin's own name. The app may give it another key. */
  name: string;
  /** The plugin's own tables. */
  tables?: Record<string, AnyTableClass>;
  /** The plugin's own actions: `tradk.plugins.<key>.actions`. */
  actions?: Record<string, AnyAction>;
  /** Its jobs: `<key>.<name>` in the queue. */
  jobs?: Record<string, Job>;
  migrations?: MigrationList;
  /** What it adds to the core. */
  extend?: {
    /** Columns, as `TableExtension()` classes of the core's tables. */
    tables?: {
      [K in keyof C['tables']]?: AnyTableExtension & {
        readonly extendedTable: C['tables'][K];
      };
    };
    actions?: { [K in keyof C['actions']]?: ActionExtension<C['actions'][K]> };
  };
  /** Handlers of the core's events. */
  on?: EventHandlers<C>;
}

/** Handlers of a core's events, by the event's name in `defineCore({ events })`. */
export type EventHandlers<C extends Core> = {
  [K in keyof NonNullable<C['events']>]?: EventHandler<
    NonNullable<C['events']>[K]
  >;
};

/** A plugin, as the app takes it: it's given the core when the app is created. */
export type Plugin<
  C extends Core = any,
  D extends PluginDefinition<C> = PluginDefinition<C>,
> = (core: C) => D;

/**
 * Defines a plugin for a core:
 *
 *   export default definePlugin((core: Shop) => ({
 *     name: 'delivery',
 *     tables: { Shipments },
 *     migrations,
 *
 *     extend: {
 *       tables: { Orders: OrderDelivery },
 *       actions: {
 *         createOrder: extendAction(core.actions.createOrder, { input: DeliveryInput, before: ..., after: ... }),
 *       },
 *     },
 *
 *     on: {
 *       orderPlaced: async ({ db }, { orderId }) => { ... },
 *     },
 *   }));
 *
 * The function only describes the plugin. It also runs without an app (to
 * generate migrations), so it must not use the database.
 */
export function definePlugin<C extends Core, D extends PluginDefinition<C>>(
  define: (core: C) => D,
): (core: C) => D {
  return define;
}
