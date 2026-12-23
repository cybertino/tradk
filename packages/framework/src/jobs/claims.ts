import { randomUUID } from 'node:crypto';
import {
  and,
  columnsOf,
  databaseTime,
  eq,
  isNull,
  lt,
  lte,
  or,
  sql,
  type DbContext,
} from '@tradk/db';

import { Jobs } from './jobsTable.js';
import type { QueuedJob } from './queue.js';

/**
 * A job that a process has taken with a lease: `claim` is in `locked_by`
 * while it's its.
 */
export interface ClaimedJob extends QueuedJob {
  attempt: number;
  claim: string;
}

const jobs = columnsOf(Jobs);

/**
 * Takes up to `limit` jobs that can run, each with a lease of `lease` ms. On
 * any database: of processes taking the same job, only one gets it.
 */
export function claimDue(
  db: DbContext,
  limit: number,
  lease: number,
): Promise<ClaimedJob[]> {
  return db.transaction(async (tx) => {
    const candidates = await tx
      .query(Jobs)
      .where(() => canRun())
      .orderBy((j) => j.runAt)
      .limit(limit)
      .forUpdate({ skipLocked: true });

    return claimEach(
      tx,
      candidates.map(({ id }) => id),
      lease,
    );
  });
}

/** Takes the jobs `ids` that no one has and that can run, each with a lease. */
export async function claimEach(
  db: DbContext,
  ids: string[],
  lease: number,
): Promise<ClaimedJob[]> {
  const claimed: ClaimedJob[] = [];

  for (const id of ids) {
    const job = await claim(db, id, lease);

    if (job) {
      claimed.push(job);
    }
  }

  return claimed;
}

/** Takes the job, unless another process took it first. */
async function claim(
  db: DbContext,
  id: string,
  lease: number,
): Promise<ClaimedJob | undefined> {
  const claim = randomUUID();
  const [row] = await db
    .update(Jobs)
    .set({
      lockedBy: claim,
      lockedUntil: databaseTime(lease),
      attempt: sql`${jobs.attempt} + 1`,
    })
    .where((j) => and(eq(j.id, id), canRun()))
    .returning();

  if (!row) {
    return undefined;
  }

  const { name, payload, attempt } = row;

  return { id, name, payload, attempt, claim };
}

/** Not failed, due, and no one has it. */
function canRun() {
  return and(
    eq(jobs.status, 'pending'),
    lte(jobs.runAt, databaseTime()),
    or(isNull(jobs.lockedUntil), lt(jobs.lockedUntil, databaseTime())),
  );
}

/** The job, while it's still the claimant's. */
export function ofClaim(job: ClaimedJob) {
  return and(eq(jobs.id, job.id), eq(jobs.lockedBy, job.claim));
}

/** Extends the claimant's lease. */
export async function extendLease(
  db: DbContext,
  job: ClaimedJob,
  lease: number,
): Promise<void> {
  await db
    .update(Jobs)
    .set({ lockedUntil: databaseTime(lease) })
    .where(ofClaim(job));
}

/** Gives the job up, so that it can be taken again at once. */
export async function releaseClaimed(
  db: DbContext,
  job: ClaimedJob,
): Promise<void> {
  await db
    .update(Jobs)
    .set({ lockedBy: null, lockedUntil: null })
    .where(ofClaim(job));
}

/** Deletes the job, if it's still the claimant's. */
export async function deleteClaimed(
  db: DbContext,
  job: ClaimedJob,
): Promise<void> {
  await db.delete(Jobs).where(ofClaim(job));
}
