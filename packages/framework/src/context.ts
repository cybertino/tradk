import { AsyncLocalStorage } from 'node:async_hooks';
import type { DbContext } from '@tradk/db';

import type { AnyAction } from './action.js';
import type { ActionExtension } from './plugin.js';

/** What actions and plugins get: one per request (or job), or per transaction in it. */
export interface ActionContext {
  db: DbContext;
}

/** An extension of an action, with the key the app gave its plugin. */
export interface InstalledExtension {
  key: string;
  extension: ActionExtension;
}

/** The context, and the plugins of the app it belongs to. */
export interface Execution {
  context: ActionContext;
  extensionsOf(action: AnyAction): InstalledExtension[];
}

const storage = new AsyncLocalStorage<Execution>();

export function runExecution<R>(execution: Execution, fn: () => R): R {
  return storage.run(execution, fn);
}

export function currentExecution(): Execution {
  const execution = storage.getStore();

  if (!execution) {
    throw new Error(
      'An action was called outside a context. Register the integration of your framework, ' +
        'or call it within `tradk.run(() => ...)`.',
    );
  }

  return execution;
}
