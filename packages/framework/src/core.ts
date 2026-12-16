import type { AnyTableClass, MigrationList } from '@tradk/db';

import type { AnyAction } from './action.js';

/** The main part of an app, which plugins extend: a shop, a marketplace, ... */
export interface Core {
  /** Its tables live in this namespace (the `shop` schema on Postgres). */
  name: string;
  tables: Record<string, AnyTableClass>;
  actions: Record<string, AnyAction>;
  migrations?: MigrationList;
}

/**
 *   const shop = defineCore({ name: 'shop', tables: { Orders }, actions: { createOrder }, migrations });
 *
 *   export type Shop = typeof shop;   // for plugins
 *   export default shop;
 */
export function defineCore<C extends Core>(core: C): C {
  return core;
}
