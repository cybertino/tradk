import { databaseTime, type DbContext } from '@tradk/db';

import {
  claimDue,
  deleteClaimed,
  extendLease,
  ofClaim,
  type ClaimedJob,
} from './claims.js';
import { Jobs } from './jobsTable.js';
import type { JobReceiver, ReceivedJob } from './queue.js';
import { sleep } from './sleep.js';

export interface TableQueueOptions {
  /** How long to wait when there's nothing to do. */
  pollInterval: number;
  /**
   * How long a taken job is the worker's. It's extended while the job runs,
   * so it only matters when the worker dies: then another takes the job.
   */
  lease: number;
}

/**
 * The default queue: the workers take jobs from the outbox. Several workers
 * can run, on any database: a worker takes a job with a lease, by an update
 * that only one of them can make, and extends it while the job runs.
 */
export class TableQueue implements JobReceiver {
  constructor(
    private readonly db: DbContext,
    private readonly options: TableQueueOptions,
  ) {}

  async receive(
    onJob: (job: ReceivedJob) => Promise<void>,
    signal: AbortSignal,
  ): Promise<void> {
    while (!signal.aborted) {
      const job = await this.take();

      if (!job) {
        await sleep(this.options.pollInterval, signal);

        continue;
      }

      await this.run(job, onJob);
    }
  }

  /**
   * Takes a job that can run, if there is one. Only one: the lease of others
   * could run out while they wait for it. If the database fails, the worker
   * tries again later.
   */
  private async take(): Promise<ClaimedJob | undefined> {
    try {
      const [job] = await claimDue(this.db, 1, this.options.lease);

      return job;
    } catch (error) {
      console.error("Couldn't take a job.", error);

      return undefined;
    }
  }

  /** Runs the job, extending its lease meanwhile. */
  private async run(
    job: ClaimedJob,
    onJob: (job: ReceivedJob) => Promise<void>,
  ): Promise<void> {
    const timer = setInterval(
      () => void this.extend(job),
      this.options.lease / 3,
    );

    try {
      await onJob(this.received(job));
    } finally {
      clearInterval(timer);
    }
  }

  private async extend(job: ClaimedJob): Promise<void> {
    try {
      await extendLease(this.db, job, this.options.lease);
    } catch (error) {
      console.error(
        `Couldn't extend the lease of the job "${job.name}".`,
        error,
      );
    }
  }

  /** What the worker does with the job: each only if the job is still its. */
  private received(job: ClaimedJob): ReceivedJob {
    const { db } = this;
    const { claim: _claim, ...queued } = job;

    return {
      ...queued,
      done: () => deleteClaimed(db, job),
      retry: async (delayMs) => {
        await db
          .update(Jobs)
          .set({ ...released, runAt: databaseTime(delayMs) })
          .where(ofClaim(job));
      },
      fail: async (error) => {
        await db
          .update(Jobs)
          .set({ ...released, status: 'failed', error: describe(error) })
          .where(ofClaim(job));
      },
    };
  }
}

const released = { lockedBy: null, lockedUntil: null };

function describe(error: unknown): string {
  return error instanceof Error
    ? (error.stack ?? error.message)
    : String(error);
}
