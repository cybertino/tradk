import type { DbContext } from '@tradk/db';

import type { Job, JobRun } from './job.js';
import type { Outbox } from './outbox.js';
import type { JobQueue, ReceivedJob } from './queue.js';
import { TableQueue } from './tableQueue.js';

export interface WorkOptions {
  /** Stops the worker, once the job it's running is done. */
  signal: AbortSignal;
  /** How long to wait when there's nothing to do (the table queue, and the outbox). 1s by default. */
  pollInterval?: number;
  /**
   * The table queue: how long a job is the worker's after it took it, or
   * last extended it while running. If the worker dies, another takes the
   * job after this. 1 minute by default.
   */
  lease?: number;
}

export interface Worker {
  db: DbContext;
  /** The app's queue, if it isn't the table. */
  queue?: JobQueue;
  outbox: Outbox;
  jobs: ReadonlyMap<string, Job>;
  /** Runs the job's handler in a context, as `tradk.run` does. */
  runJob(job: Job, payload: unknown, run: JobRun): Promise<void>;
}

/** Takes jobs from the queue and runs them, until the signal aborts. */
export async function work(
  worker: Worker,
  { signal, pollInterval = 1000, lease = 60_000 }: WorkOptions,
): Promise<void> {
  const onJob = (job: ReceivedJob) => runLogged(worker, job);

  if (!worker.queue) {
    const queue = new TableQueue(worker.db, { pollInterval, lease });

    await queue.receive(onJob, signal);

    return;
  }

  const { queue } = worker;

  await Promise.all([
    worker.outbox.resendUntil(signal, pollInterval),
    queue.receive(onJob, signal),
  ]);
}

/**
 * Never throws, so the worker goes on if the queue can't be told how the job
 * went. The queue hands the job out again then.
 */
async function runLogged(worker: Worker, received: ReceivedJob): Promise<void> {
  try {
    await runReceived(worker, received);
  } catch (error) {
    console.error(
      `Couldn't tell the queue how the job "${received.name}" went.`,
      error,
    );
  }
}

/** Runs a job, then tells the queue to forget it, retry it or fail it. */
async function runReceived(
  worker: Worker,
  received: ReceivedJob,
): Promise<void> {
  const job = worker.jobs.get(received.name);

  if (!job) {
    await received.fail(new Error(`There's no job "${received.name}".`));

    return;
  }

  // Its last attempt didn't end: the job may be what kills the worker
  if (received.attempt > job.options.attempts) {
    await received.fail(new Error('The worker died on the last attempt.'));

    return;
  }

  try {
    const { id, attempt } = received;

    const lastAttempt = attempt >= job.options.attempts;

    await worker.runJob(job, received.payload, { id, attempt, lastAttempt });
  } catch (error) {
    await failed(job, received, error);

    return;
  }

  await received.done();
}

async function failed(
  job: Job,
  received: ReceivedJob,
  error: unknown,
): Promise<void> {
  const { attempts, backoff } = job.options;

  if (received.attempt < attempts) {
    console.warn(
      `The job "${received.name}" failed (attempt ${received.attempt} of ${attempts}), and will be tried again.`,
      error,
    );

    await received.retry(backoff(received.attempt));

    return;
  }

  console.error(
    `The job "${received.name}" failed after ${received.attempt} attempts.`,
    error,
  );

  await received.fail(error);
}
