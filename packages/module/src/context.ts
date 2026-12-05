import { AsyncLocalStorage } from 'node:async_hooks';
import type { FnContext } from './types.js';

const storage = new AsyncLocalStorage<FnContext>();

/**
 * Runs `fn` with a context for module functions: anything it calls (and
 * awaits) sees it. The app does this for each request.
 */
export function runInContext<R>(context: FnContext, fn: () => R): R {
  return storage.run(context, fn);
}

/** The current context; fails outside `runInContext()`. */
export function currentContext(): FnContext {
  const context = storage.getStore();

  if (!context) {
    throw new Error(
      'A module function was called outside a context. Module functions run within ' +
        "the app's requests; calling them from scripts or jobs isn't supported yet.",
    );
  }

  return context;
}
