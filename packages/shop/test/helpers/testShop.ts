import type { DbContext } from '@tradk/db';
import {
  createTradk,
  defineAction,
  type EventHandlers,
  type Tradk,
} from '@tradk/framework';
import { vi } from 'vitest';

import { createTestDb } from '../../../postgres/test/helpers/testDb.js';
import shop, { type Shop } from '../../src/index.js';

export type Actions = Tradk<Shop, {}>['actions'];

export interface TestShop {
  db: DbContext;
  /** Runs actions as a request would. */
  run<T>(fn: (actions: Actions) => Promise<T>): Promise<T>;
  /** Runs the core's internal actions in one transaction, as an action that calls them would. */
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  drop(): Promise<void>;
}

/** A shop without plugins, in a database of its own; `on` handles its events, as an app would. */
export async function createTestShop(
  on: EventHandlers<Shop> = {},
): Promise<TestShop> {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  const testDb = await createTestDb([]);
  const tradk: Tradk<Shop, {}> = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: {},
    on,
  });

  await tradk.start();

  return {
    db: testDb.db,
    run: (fn) => tradk.run(() => fn(tradk.actions)),
    transaction: (fn) => tradk.run(() => defineAction(() => fn())()),
    drop: () => testDb.drop(),
  };
}

export const unknownId = '00000000-0000-4000-8000-000000000099';
