import { AsyncLocalStorage } from 'node:async_hooks';
import type { DbContext } from '@tradk/db';

import type { AnyAction } from './action.js';
import type { Event, EventHandler, PendingEvents } from './event.js';
import type { Job } from './jobs/job.js';
import type { Outbox } from './jobs/outbox.js';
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

/** A handler of an event, with names for the log: the event's, and who handles it. */
export interface InstalledHandler {
  event: string;
  owner: string;
  handler: EventHandler;
}

/** The context, and the plugins of the app it belongs to. */
export interface Execution {
  context: ActionContext;
  extensionsOf(action: AnyAction): InstalledExtension[];
  handlersOf(event: Event): InstalledHandler[];
  /** The job's name in the queue; fails if the app doesn't list it. */
  jobName(job: Job): string;
  /** Where `enqueue()` puts jobs. */
  outbox: Outbox;
  /** Set in an action's transaction: what's emitted there. */
  events?: PendingEvents;
  /** Set in an action's transaction: what to do once it's saved. */
  afterCommit?: (() => Promise<void>)[];
}

const storage = new AsyncLocalStorage<Execution>();

export function runExecution<R>(execution: Execution, fn: () => R): R {
  return storage.run(execution, fn);
}

export function currentExecution(): Execution {
  const execution = storage.getStore();

  if (!execution) {
    throw new Error(
      'An action, `emit()` or `enqueue()` was called outside a context. Register the integration of your framework, ' +
        'or call it within `tradk.run(() => ...)`.',
    );
  }

  return execution;
}
