import {
  runExecution,
  type ActionContext,
  type Execution,
  type InstalledHandler,
} from './context.js';
import type { Event } from './event.js';

/**
 * A nested action joins the transaction of the one that called it. The events
 * emitted in it are handled when the first action is done, and what waits
 * for the commit (sending jobs) runs after it.
 */
export async function inTransaction<R>(
  execution: Execution,
  fn: (context: ActionContext) => Promise<R>,
): Promise<R> {
  if (execution.events) {
    return fn(execution.context);
  }

  const afterCommit: (() => Promise<void>)[] = [];
  const result = await execution.context.db.transaction(async (db) => {
    const context = { ...execution.context, db };
    const inner = { ...execution, context, events: [], afterCommit };
    const value = await runExecution(inner, () => fn(context));

    await handleEvents(inner);

    return value;
  });

  for (const callback of afterCommit) {
    await callback();
  }

  return result;
}

/**
 * Handles an event that no action emitted. Each handler runs in a transaction
 * of its own, with the events it emits: if it fails, what it changed is undone
 * and logged, and the other handlers go on.
 */
export async function handleNow(
  execution: Execution,
  event: Event,
  payload: unknown,
): Promise<void> {
  for (const installed of execution.handlersOf(event)) {
    try {
      await inTransaction(execution, async (context) =>
        installed.handler(context, payload),
      );
    } catch (error) {
      logFailure(installed, error);
    }
  }
}

/**
 * Runs the handlers of the events emitted so far, and of those they emit, in
 * order. Each handler runs in a savepoint: if it fails, what it changed (and
 * the events it emitted) is undone and logged, and the action and the other
 * handlers go on.
 */
async function handleEvents(execution: Execution): Promise<void> {
  const events = execution.events!;

  for (let pending = events.shift(); pending; pending = events.shift()) {
    for (const installed of execution.handlersOf(pending.event)) {
      await runInSavepoint(execution, installed, pending.payload);
    }
  }
}

async function runInSavepoint(
  execution: Execution,
  installed: InstalledHandler,
  payload: unknown,
): Promise<void> {
  const events = execution.events!;
  const emitted = events.length;

  try {
    await execution.context.db.savepoint((db) => {
      const context = { ...execution.context, db };

      return runExecution({ ...execution, context }, async () =>
        installed.handler(context, payload),
      );
    });
  } catch (error) {
    events.length = emitted;

    logFailure(installed, error);
  }
}

function logFailure({ event, owner }: InstalledHandler, error: unknown): void {
  console.error(
    `${owner} failed to handle "${event}"; what it changed is undone.`,
    error,
  );
}
