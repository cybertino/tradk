import type { ActionContext } from '../context.js';
import { currentExecution } from '../context.js';

/** The job in the queue that a handler runs for. */
export interface JobRun {
  /**
   * The same on each attempt, e.g. for a service that ignores a request it
   * already had.
   */
  id: string;
  /** 1 the first time. */
  attempt: number;
  /** If it fails now, it won't be run again by itself. */
  lastAttempt: boolean;
}

/** Runs a job in the worker, outside a transaction. It can run more than once. */
export type JobHandler<TPayload = any> = (
  context: ActionContext,
  payload: TPayload,
  run: JobRun,
) => Promise<void> | void;

export interface JobOptions {
  /** How many times it's run before it fails. 5 by default. */
  attempts?: number;
  /** How long to wait before the next attempt, after attempt `attempt` failed. */
  backoff?: (attempt: number) => number;
}

/** Work for the worker, which a core, a plugin or the app lists in `jobs`. */
export interface Job<TPayload = any> {
  readonly handler: JobHandler<TPayload>;
  readonly options: Required<JobOptions>;
}

export type JobPayload<J> = J extends Job<infer P> ? P : never;

const defaults: Required<JobOptions> = {
  attempts: 5,
  backoff: (attempt) => 10_000 * 2 ** (attempt - 1),
};

/**
 *   export const sendOrderConfirmation = defineJob(async ({ db }, { orderId }: { orderId: string }) => { ... });
 *
 * Its name in the queue is where it's listed: `shop.sendOrderConfirmation` in
 * the core's `jobs`, `<key>.<name>` in a plugin's, `<name>` in the app's.
 */
export function defineJob<TPayload>(
  handler: JobHandler<TPayload>,
  options: JobOptions = {},
): Job<TPayload> {
  return { handler, options: { ...defaults, ...options } };
}

/**
 * Queues a job. In an action (or an event's handler), it's written in the
 * action's transaction, so it's queued only if the action is saved, and sent
 * to an external queue right after. Anywhere else in a context, it's queued
 * right away.
 *
 *   await enqueue(sendOrderConfirmation, { orderId: order.id });
 */
export async function enqueue<J extends Job>(
  job: J,
  payload: JobPayload<J>,
): Promise<void> {
  const execution = currentExecution();

  await execution.outbox.enqueue(execution, execution.jobName(job), payload);
}
