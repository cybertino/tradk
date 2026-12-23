import { randomUUID } from 'node:crypto';
import type { DbContext } from '@tradk/db';

import type { Execution } from '../context.js';
import {
  claimDue,
  claimEach,
  deleteClaimed,
  releaseClaimed,
  type ClaimedJob,
} from './claims.js';
import { Jobs } from './jobsTable.js';
import type { JobQueue } from './queue.js';
import { sleep } from './sleep.js';

/** How long a process has the jobs it sends: sending takes far less. */
const LEASE = 60_000;

/** How many jobs are resent at a time. */
const BATCH = 100;

/** How often a process resends what's left, in passing. */
const RESEND_EVERY = 60_000;

/**
 * Where `enqueue()` puts jobs: the table `tradk.jobs`. With an external queue,
 * the table is only the outbox: jobs are sent as soon as their action is
 * saved, and what a crash left there is resent later.
 */
export class Outbox {
  private lastResent = 0;

  constructor(
    private readonly db: () => DbContext,
    private readonly queue: JobQueue | undefined,
  ) {}

  /**
   * In an action, writes the job in its transaction (and sends it after the
   * commit). Anywhere else, sends it at once, or writes it to the table.
   */
  async enqueue(
    execution: Execution,
    name: string,
    payload: unknown,
  ): Promise<void> {
    if (!execution.afterCommit) {
      await this.enqueueNow(execution.context.db, name, payload);

      return;
    }

    const [row] = await execution.context.db
      .insert(Jobs)
      .values({ name, payload })
      .returning((j) => ({ id: j.id }));

    if (this.queue) {
      execution.afterCommit.push(() => this.sendSaved([row!.id]));
    }
  }

  private async enqueueNow(
    db: DbContext,
    name: string,
    payload: unknown,
  ): Promise<void> {
    if (this.queue) {
      await this.queue.send([{ id: randomUUID(), name, payload }]);

      return;
    }

    await db.insert(Jobs).values({ name, payload });
  }

  /**
   * Sends jobs that a committed action wrote. If it fails, they stay in the
   * outbox for `resend()`; the action is saved anyway.
   */
  private async sendSaved(ids: string[]): Promise<void> {
    try {
      await this.send(await claimEach(this.db(), ids, LEASE));
    } catch (error) {
      console.error("Couldn't send the jobs; they will be resent.", error);
    }

    await this.resendInPassing();
  }

  /**
   * Sends what's left in the outbox: jobs whose process crashed, or whose
   * sending failed. Returns how many were sent. Nothing to do without an
   * external queue: there, the table is the queue.
   */
  async resend(): Promise<number> {
    if (!this.queue) {
      return 0;
    }

    let sent = 0;

    for (;;) {
      const claimed = await claimDue(this.db(), BATCH, LEASE);

      await this.send(claimed);
      sent += claimed.length;

      if (claimed.length < BATCH) {
        return sent;
      }
    }
  }

  /** Resends until `signal` aborts, waiting `pollInterval` when there's nothing. */
  async resendUntil(signal: AbortSignal, pollInterval: number): Promise<void> {
    while (!signal.aborted) {
      if ((await this.resendLogged()) === 0) {
        await sleep(pollInterval, signal);
      }
    }
  }

  /** Resends now and then, as the process sends jobs anyway. */
  async resendInPassing(): Promise<void> {
    if (Date.now() - this.lastResent < RESEND_EVERY) {
      return;
    }

    this.lastResent = Date.now();

    await this.resendLogged();
  }

  private async resendLogged(): Promise<number> {
    try {
      return await this.resend();
    } catch (error) {
      console.error("Couldn't resend the jobs in the outbox.", error);

      return 0;
    }
  }

  /**
   * Sends the jobs, then deletes them from the outbox. If sending fails,
   * they're given up to be resent; if deleting fails, they're sent again.
   */
  private async send(claimed: ClaimedJob[]): Promise<void> {
    if (claimed.length === 0) {
      return;
    }

    try {
      await this.queue!.send(
        claimed.map(({ id, name, payload }) => ({ id, name, payload })),
      );
    } catch (error) {
      await this.release(claimed);

      throw error;
    }

    for (const job of claimed) {
      await deleteClaimed(this.db(), job);
    }
  }

  private async release(claimed: ClaimedJob[]): Promise<void> {
    for (const job of claimed) {
      await releaseClaimed(this.db(), job);
    }
  }
}
