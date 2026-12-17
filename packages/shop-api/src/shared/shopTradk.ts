import { ActionError, type AnyAction } from '@tradk/framework';
import type { Shop } from '@tradk/shop';

import type { PluginsFields } from './pluginFields.js';

/** An app's `createTradk()` with the shop, and the plugins `P` at least. */
export interface ShopTradk<P extends PluginsFields = {}> {
  tables: object;
  actions: object;
  plugins: { [K in keyof P]: unknown };
}

/**
 * The app's tables and actions, typed for the shop alone. Plugins' columns are
 * there too, and the contract has their types.
 */
export function shopOf(tradk: ShopTradk): Pick<Shop, 'tables' | 'actions'> {
  return tradk as Pick<Shop, 'tables' | 'actions'>;
}

/** Calls an action with a request's body, in which the plugins' data is under their keys. */
export async function runWithPlugins(
  action: AnyAction,
  pluginFields: PluginsFields,
  { id, body }: { id: string; body: object },
): Promise<void> {
  const entries = Object.entries(body);
  const changes = Object.fromEntries(entries.filter(([key]) => !(key in pluginFields)));
  const data = Object.fromEntries(entries.filter(([key, value]) => key in pluginFields && value !== undefined));

  await action({ ...changes, id }, data);
}

/** The row, or the error `NOT_FOUND`. */
export function found<T>(row: T | undefined, entity: string, id: string): T {
  if (row === undefined) {
    throw new ActionError('NOT_FOUND', `"${id}" doesn't exist in "${entity}".`);
  }

  return row;
}
