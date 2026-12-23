/** A job as the queue sends it. */
export interface QueuedJob {
  id: string;
  name: string;
  payload: unknown;
}

/** A job as the queue hands it to the worker, which says how it went. */
export interface ReceivedJob extends QueuedJob {
  /** 1 the first time. */
  attempt: number;
  done(): Promise<void>;
  /** Runs it again in `delayMs`. */
  retry(delayMs: number): Promise<void>;
  /** It won't run again by itself. */
  fail(error: unknown): Promise<void>;
}

/** Where the worker takes jobs from. */
export interface JobReceiver {
  /** Hands jobs to the worker, one at a time, until `signal` stops it. */
  receive(
    onJob: (job: ReceivedJob) => Promise<void>,
    signal: AbortSignal,
  ): Promise<void>;
}

/**
 * Takes jobs from the outbox to the workers, through a service (SQS, Azure
 * Queue, ...). The app gives one to `createTradk({ queue })`; without one,
 * the workers take jobs from the table.
 */
export interface JobQueue extends JobReceiver {
  /** Takes jobs from the outbox. They may come more than once. */
  send(jobs: QueuedJob[]): Promise<void>;
}
