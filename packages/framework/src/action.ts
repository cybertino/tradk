import { withConstraintErrors } from './constraintErrors.js';
import {
  currentExecution,
  runExecution,
  type ActionContext,
  type Execution,
  type InstalledExtension,
} from './context.js';
import { parseWith } from './schema.js';

/**
 * An action as its core or plugin calls it: one input at most. The app's
 * `tradk.actions` also take the plugins' data, as a second argument.
 */
export type Action<TArgs extends ActionArgs = ActionArgs, TResult = any> = (
  ...args: TArgs
) => Promise<TResult>;

export type ActionArgs = [] | [input: any];

export type AnyAction = (...args: any) => Promise<any>;

export type ActionInput<A extends AnyAction> = Parameters<A>[0];

export type ActionResult<A extends AnyAction> = Awaited<ReturnType<A>>;

/** What the app passes for the plugins, by key. */
type PluginData = Record<string, unknown>;

/**
 * Defines an action. The context comes from the request it runs in, so it's
 * called without one, also by other actions:
 *
 *   export const createOrder = defineAction(async ({ db }, order: NewOrder) => { ... });
 *
 * It runs in a transaction, together with the actions it calls and what
 * plugins do after it: all of it is saved, or nothing. A change that breaks a
 * constraint of the database fails with an `ActionError`, e.g. `ALREADY_EXISTS`.
 */
export function defineAction<TArgs extends ActionArgs, TResult>(
  body: (context: ActionContext, ...args: TArgs) => Promise<TResult>,
): Action<TArgs, TResult> {
  const action = async (
    input?: unknown,
    data?: PluginData,
  ): Promise<unknown> => {
    const execution = currentExecution();
    const extensions = execution.extensionsOf(action);
    const parsed = await parseData(extensions, data);

    return withConstraintErrors(() =>
      inTransaction(execution, async (context) => {
        await runBefore(extensions, context, { input, parsed });

        const result = await (
          body as (context: ActionContext, input: unknown) => Promise<TResult>
        )(context, input);
        const added = await runAfter(extensions, context, {
          input,
          result,
          parsed,
        });

        return withPluginResults(result, added);
      }),
    );
  };

  return action as Action<TArgs, TResult>;
}

/** Checks the plugins' data before anything runs. */
async function parseData(
  extensions: InstalledExtension[],
  data: PluginData = {},
): Promise<Record<string, unknown>> {
  const parsed: Record<string, unknown> = {};

  for (const key of Object.keys(data)) {
    if (
      !extensions.some(
        (installed) => installed.key === key && installed.extension.input,
      )
    ) {
      throw new Error(`No plugin "${key}" takes data for this action.`);
    }
  }

  for (const { key, extension } of extensions) {
    if (extension.input && data[key] !== undefined) {
      parsed[key] = await parseWith(extension.input, data[key], key);
    }
  }

  return parsed;
}

/** A nested action joins the transaction of the one that called it. */
function inTransaction<R>(
  execution: Execution,
  fn: (context: ActionContext) => Promise<R>,
): Promise<R> {
  return execution.context.db.transaction((db) => {
    const context = { ...execution.context, db };

    return runExecution({ ...execution, context }, () => fn(context));
  });
}

/** Runs the plugins' `before`, in the order of the app's `plugins`. */
async function runBefore(
  extensions: InstalledExtension[],
  context: ActionContext,
  { input, parsed }: { input: unknown; parsed: Record<string, unknown> },
): Promise<void> {
  for (const { key, extension } of extensions) {
    await extension.before?.(context, { input, data: parsed[key] });
  }
}

/** Runs the plugins' `after`, in the order of the app's `plugins`; returns what each one added. */
async function runAfter(
  extensions: InstalledExtension[],
  context: ActionContext,
  {
    input,
    result,
    parsed,
  }: { input: unknown; result: unknown; parsed: Record<string, unknown> },
): Promise<Record<string, unknown>> {
  const added: Record<string, unknown> = {};

  for (const { key, extension } of extensions) {
    if (!extension.after) {
      continue;
    }

    const value = await extension.after(context, {
      input,
      result,
      data: parsed[key],
    });

    if (value !== undefined) {
      added[key] = value;
    }
  }

  return added;
}

/** The action's result with what plugins added, each under its key. */
function withPluginResults(
  result: unknown,
  added: Record<string, unknown>,
): unknown {
  if (Object.keys(added).length === 0) {
    return result;
  }

  if (
    result !== undefined &&
    (typeof result !== 'object' || result === null || Array.isArray(result))
  ) {
    throw new Error(
      'Plugins can only add data to an action that returns an object (or nothing).',
    );
  }

  for (const key of Object.keys(added)) {
    if (result && key in result) {
      throw new Error(
        `"${key}" can't be a plugin's key: the action's result has a field with that name.`,
      );
    }
  }

  return { ...result, ...added };
}
