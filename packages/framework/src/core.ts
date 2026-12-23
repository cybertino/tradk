import type { AnyTableClass, MigrationList } from '@tradk/db';

import type { AnyAction } from './action.js';
import type { Event } from './event.js';
import type { Job } from './jobs/job.js';

/** The main part of an app, which plugins extend: a shop, a marketplace, ... */
export interface Core {
  /** Its tables live in this namespace (the `shop` schema on Postgres). */
  name: string;
  tables: Record<string, AnyTableClass>;
  actions: Record<string, AnyAction>;
  /** What happens in it, for plugins and the app to react to: its actions `emit()` them. */
  events?: Record<string, Event>;
  /** Work for the worker, which its actions `enqueue()`: `<core>.<name>` in the queue. */
  jobs?: Record<string, Job>;
  migrations?: MigrationList;
}

/**
 *   const shop = defineCore({ name: 'shop', tables: { Orders }, actions: { createOrder }, events: { orderPlaced }, migrations });
 *
 *   export type Shop = typeof shop;   // for plugins
 *   export default shop;
 */
export function defineCore<C extends Core>(core: C): C {
  return core;
}
