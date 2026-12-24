# Jobs

Work that runs in another process than the request that asked for it: sending
emails, calling slow services, anything that can be retried. Not to be mixed up
with events (`emit` / `on`), which run in the app's process: in the
transaction of the action that emitted them, or at once outside actions.

## Defining and enqueueing

A job is defined with `defineJob()` and listed by the core (`defineCore({ jobs })`),
a plugin (`jobs` in `definePlugin`) or the app (`createTradk({ jobs })`):

```ts
export const sendOrderConfirmation = defineJob(
  async ({ db }, { orderId }: { orderId: string }) => {
    ...
  },
  { attempts: 5 },
);
```

Its name in the queue comes from where it's listed: `shop.sendOrderConfirmation`
for the core's, `loyalty.awardPoints` for the plugin with the key `loyalty`,
just `sendWelcome` for the app's. `createTradk()` fails if two jobs get the same
name. Renaming a job's key renames it in the queue: jobs queued under the old
name won't find their handler.

A job is enqueued anywhere in a context (`tradk.run`, or a request that an
integration opened one for):

```ts
await enqueue(sendOrderConfirmation, { orderId: order.id });
```

`enqueue` writes the job to the outbox, the table `tradk.jobs`. In an action
(or an event's handler) that's in the action's transaction: if the action
fails, the job is never sent; if it's saved, the job is too. Anywhere else,
it's written right away.

The handler gets a context like an action's, outside a transaction (the
actions it calls open their own). It can run more than once (see Retries), so
it has to be idempotent. Its third argument has the job's `id`, which is the
same on each attempt, for a service that ignores repeated requests.

## Queues

How jobs get from the outbox to a worker is up to the queue, which the app
gives `createTradk()`, as it gives `db`:

```ts
createTradk({ db: usePostgres({ ... }), queue: useSqs({ queueUrl }), core: shop });
```

Each queue is a package of its own, which anyone can write: it implements
`JobQueue` from `@tradk/framework`.

```ts
export interface JobQueue {
  /** Takes jobs: from the outbox after commit, or at once outside actions. */
  send(jobs: QueuedJob[]): Promise<void>;
  /** Hands jobs to the worker until `signal` stops it. */
  receive(
    onJob: (job: ReceivedJob) => Promise<void>,
    signal: AbortSignal,
  ): Promise<void>;
}

interface QueuedJob {
  id: string;
  name: string;
  payload: unknown;
}

interface ReceivedJob extends QueuedJob {
  /** 1 the first time. */
  attempt: number;
  done(): Promise<void>;
  retry(delayMs: number): Promise<void>;
  fail(error: unknown): Promise<void>;
}
```

With an external queue, `tradk.jobs` is only the outbox, and there may be no
worker of ours at all (e.g. SQS + Lambda). So the app that enqueues sends:

- **After the commit.** An action's jobs are sent as soon as it's saved,
  from the same process: it takes their rows with a lease (as workers take
  jobs, see below), calls `send`, and deletes them. If sending fails, the
  action stays saved, the error is logged, and the rows are given up for
  resending.
- **Outside an action**, there's no transaction to wait for: `enqueue`
  calls `send` at once, and the outbox isn't used. If it fails, the caller
  gets the error.
- **Resending** what a crash or a failed send left in the outbox: the app
  does it in the background when it connects (`connect()` / `start()`), and
  in passing, at most once a minute, after it sends jobs. A worker of ours,
  if there is one, resends all along. `tradk.resendJobs()` does it once, for
  a schedule (cron), if the app may be idle long and jobs must not wait for
  its next request. Several processes can resend at once: each row is taken
  by one.

If the process dies after `send` but before deleting the rows, they're sent
again: delivery is at least once. A job's `id` is the same each time, so the
queue (SQS FIFO's deduplication id) or the handler can tell.

A queue maps `retry` and `fail` onto what its service has (SQS: visibility
timeout, redrive to a dead-letter queue).

## The default: the table

Without `queue`, the outbox is the queue: the workers take jobs from
`tradk.jobs` directly, and nothing is sent anywhere. It needs nothing but the
database, and several workers can run at once, on any database.

- A job can run when its `status` is `pending`, `run_at` has passed, and no
  worker has it: `locked_until` is empty or has passed.
- A worker takes one job at a time, with a lease, by an update that only one worker can
  make: it sets `locked_by` to a new claim, `locked_until` a lease ahead, and
  adds one to `attempt`, `where` the job can still run. If the update changed
  nothing, another worker took it first. Where the database has
  `SKIP LOCKED`, workers also skip each other's candidates, which only saves
  them the collisions.
- While the job runs, the worker extends the lease (every third of it). If
  the worker dies, the lease runs out and another takes the job, so how long
  a job may run doesn't have to be known. The lease is `tradk.work({ lease })`,
  1 minute by default.
- `done` deletes the row. `retry` releases it with a later `run_at`. `fail`
  sets `status` to `failed` with the error, and the row stays to be looked at
  and run again. Each is done only `where locked_by` is still the worker's
  claim: a worker that lost its lease (e.g. it stalled) changes nothing.
- Times are the database's (`databaseTime()`), not the machines', whose
  clocks may differ.

## The worker

The app runs as a worker with `tradk.work()`, in a process of its own (or the
same one, for a small app). It stops when the signal it's given aborts, after
the jobs it's running finish.

For each job, it finds the handler by name and runs it in a context
(`tradk.run`). If the handler throws, the job is retried while it has
attempts left (`run.lastAttempt` tells the handler), waiting longer each time (`10s × 2^(attempt-1)` by default),
and fails after the last one. A job whose name has no handler fails at once.
An attempt counts when the job is taken, so a job that kills its worker each
time fails too, when it's taken once more after its last attempt.

If the database or the queue fails meanwhile, the worker logs it and goes on;
a job whose end couldn't be saved runs again.

## The table's migrations

`tradk.jobs` belongs to `@tradk/framework`, not to the core or a plugin, so
its migrations are a third kind of package in `tradk.migrations()`: a system
package, in the namespace `tradk`. Its migrations run before the core's and
don't depend on it, and the checks for plugins skip it.

## Later

- `tradk resend` in the CLI, for a schedule without code.
- Shared tests for queue packages (`testJobQueue(useSqs(...))`).
- `LISTEN` / `NOTIFY` on Postgres instead of polling the table.
- A schema in `defineJob` to check the payload, which may come from an older
  version of the app.
- Running several jobs at a time in one worker.
- Retrying failed jobs from the CLI or the admin.
