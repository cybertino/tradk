import { defineMigration, randomUuid, string, Table, uuid } from '@tradk/db';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import {
  createTradk,
  defineAction,
  defineCore,
  defineJob,
  definePlugin,
  enqueue,
  type JobQueue,
  type JobRun,
  type QueuedJob,
  type ReceivedJob,
  type Tradk,
} from '../src/index.js';
import { testMigrations } from './fixtures/migrations.js';

class Mails extends Table('mails') {
  id = uuid().primaryKey().default(randomUuid());
  text = string().notNull();
}

/** What the handlers do, set by the tests. */
const behaviour = { failures: 0, runs: [] as JobRun[] };

const sendMail = defineJob(
  async ({ db }, { text }: { text: string }, run) => {
    behaviour.runs.push(run);

    if (behaviour.failures > 0) {
      behaviour.failures--;

      throw new Error('The mail server is down');
    }

    await db.insert(Mails).values({ text });
  },
  { attempts: 2, backoff: () => 0 },
);

const notListed = defineJob(() => {});

/** Runs longer than the workers' lease in the tests. */
const slowJob = defineJob(async ({ db }, text: string) => {
  await new Promise((resolve) => setTimeout(resolve, 800));
  await db.insert(Mails).values({ text });
});

const placeOrder = defineAction(
  async (_context, order: { customer: string; fail?: boolean }) => {
    await enqueue(sendMail, { text: `order of ${order.customer}` });

    if (order.fail) {
      throw new Error('Payment failed');
    }
  },
);

const enqueueNotListed = defineAction(async () => {
  await enqueue(notListed, undefined);
});

const createTables = defineMigration({
  id: '20261221000000_create_tables',
  version: null,

  up: (ctx) =>
    ctx.createTable('mails', {
      columns: [
        {
          name: 'id',
          type: { kind: 'uuid' },
          notNull: true,
          default: { generate: 'uuid' },
        },
        { name: 'text', type: { kind: 'string' }, notNull: true },
      ],
      primaryKey: { name: 'mails_pkey', columns: ['id'] },
    }),
});

const shop = defineCore({
  name: 'shop',
  tables: { Mails },
  actions: { placeOrder, enqueueNotListed },
  jobs: { sendMail, slowJob },
  migrations: testMigrations('@test/shop', [createTables]),
});

type Shop = typeof shop;

const awardPoints = defineJob(
  async ({ db }, { customer }: { customer: string }) => {
    await db.insert(Mails).values({ text: `points of ${customer}` });
  },
);

const loyalty = definePlugin((_core: Shop) => ({
  name: 'loyalty',
  jobs: { awardPoints },
}));

const sendWelcome = defineJob(async ({ db }, customer: string) => {
  await db.insert(Mails).values({ text: `welcome ${customer}` });
});

const signUp = defineAction(async (_context, customer: string) => {
  await enqueue(sendWelcome, customer);
  await enqueue(awardPoints, { customer });
});

let testDb: TestDb;
let tradk: Tradk<Shop, { loyalty: typeof loyalty }>;
let errors: ReturnType<typeof vi.spyOn>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: shop,
    plugins: { loyalty },
    jobs: { sendWelcome },
  });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  behaviour.failures = 0;
  behaviour.runs = [];
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});

  await testDb.sql('delete from shop.mails; delete from tradk.jobs');
});

async function queued() {
  return await testDb.sql(
    'select name, payload, status, attempt, error from tradk.jobs order by name',
  );
}

async function mails(): Promise<string[]> {
  const rows = await testDb.sql('select text from shop.mails order by text');

  return rows.map((row) => row.text as string);
}

/** Runs workers until `done` holds, then stops them. */
async function workUntil(
  app: Tradk<any, any>,
  done: () => Promise<boolean>,
  { workers = 1, lease }: { workers?: number; lease?: number } = {},
): Promise<void> {
  const controller = new AbortController();
  const running = Array.from({ length: workers }, () =>
    app.work({ signal: controller.signal, pollInterval: 10, lease }),
  );

  try {
    await vi.waitFor(async () => expect(await done()).toBe(true), {
      timeout: 5000,
      interval: 20,
    });
  } finally {
    controller.abort();

    await Promise.all(running);
  }
}

const noJobsLeft = async () => (await queued()).length === 0;

describe('enqueue', () => {
  it("writes the job to the outbox in the action's transaction", async () => {
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));

    expect(await queued()).toEqual([
      {
        name: 'shop.sendMail',
        payload: { text: 'order of Ada' },
        status: 'pending',
        attempt: 0,
        error: null,
      },
    ]);
  });

  it('writes nothing when the action fails', async () => {
    await expect(
      tradk.run(() =>
        tradk.actions.placeOrder({ customer: 'Ada', fail: true }),
      ),
    ).rejects.toThrow('Payment failed');

    expect(await queued()).toEqual([]);
  });

  it("names the jobs of plugins by their key, and the app's by their own name", async () => {
    await tradk.run(() => signUp('Ada'));

    expect((await queued()).map((job) => job.name)).toEqual([
      'loyalty.awardPoints',
      'sendWelcome',
    ]);
  });

  it("fails for a job that the app doesn't list", async () => {
    await expect(
      tradk.run(() => tradk.actions.enqueueNotListed()),
    ).rejects.toThrow("The job isn't listed");
  });

  it('outside an action, queues the job right away', async () => {
    await tradk.run(() => enqueue(sendMail, { text: 'outside' }));

    expect(await queued()).toMatchObject([{ name: 'shop.sendMail' }]);
  });

  it('takes the payload of the job', () => {
    expectTypeOf(enqueue<typeof sendMail>)
      .parameter(1)
      .toEqualTypeOf<{ text: string }>();
  });
});

describe('the worker, with the table', () => {
  it('runs the jobs and deletes them', async () => {
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));
    await tradk.run(() => signUp('Bob'));

    await workUntil(tradk, noJobsLeft);

    expect(await mails()).toEqual([
      'order of Ada',
      'points of Bob',
      'welcome Bob',
    ]);
  });

  it('retries a job that failed', async () => {
    behaviour.failures = 1;

    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));
    await workUntil(tradk, noJobsLeft);

    expect(await mails()).toEqual(['order of Ada']);
    expect(errors).not.toHaveBeenCalled();

    const [first, second] = behaviour.runs;

    expect(first).toEqual({
      id: expect.any(String),
      attempt: 1,
      lastAttempt: false,
    });
    expect(second).toEqual({ id: first!.id, attempt: 2, lastAttempt: true });
  });

  it('fails a job after its last attempt, and keeps it', async () => {
    behaviour.failures = 2;

    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));
    await workUntil(
      tradk,
      async () => (await queued())[0]?.status === 'failed',
    );

    const [job] = await queued();

    expect(job).toMatchObject({ attempt: 2, status: 'failed' });
    expect(job!.error).toContain('The mail server is down');
    expect(errors).toHaveBeenCalledWith(
      'The job "shop.sendMail" failed after 2 attempts.',
      expect.any(Error),
    );
  });

  it('fails a job that has no handler', async () => {
    await testDb.sql(
      `insert into tradk.jobs (name, payload) values ('shop.removed', '{}')`,
    );

    await workUntil(
      tradk,
      async () => (await queued())[0]?.status === 'failed',
    );

    expect((await queued())[0]!.error).toContain(
      `There's no job "shop.removed".`,
    );
  });

  it('runs each job once with several workers', async () => {
    await tradk.run(async () => {
      for (let i = 0; i < 30; i++) {
        await signUp(`customer ${i}`);
      }
    });

    await workUntil(tradk, noJobsLeft, { workers: 3 });

    expect(await mails()).toHaveLength(60);
    expect(new Set(await mails()).size).toBe(60);
  });
});

describe('the worker leases', () => {
  /** A job that a worker has, until `lockedUntil` (in seconds from now). */
  async function lockedJob(lockedUntil: number): Promise<void> {
    await testDb.sql(
      `insert into tradk.jobs (name, payload, locked_by, locked_until)
       values ('shop.sendMail', '{"text":"locked"}', gen_random_uuid(),
               now() + interval '${lockedUntil} seconds')`,
    );
  }

  it("don't run a job that another worker has", async () => {
    await lockedJob(60);
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));

    await workUntil(tradk, async () => (await mails()).length === 1);

    expect(await mails()).toEqual(['order of Ada']);
    expect(await queued()).toMatchObject([{ attempt: 0 }]);
  });

  it('run the job of a worker whose lease has expired', async () => {
    await lockedJob(-1);

    await workUntil(tradk, noJobsLeft);

    expect(await mails()).toEqual(['locked']);
  });

  it('extend the lease while a job runs longer', async () => {
    await tradk.run(() => enqueue(slowJob, 'slow'));

    await workUntil(tradk, noJobsLeft, { workers: 2, lease: 300 });

    expect(await mails()).toEqual(['slow']);
  });

  it("don't let a worker finish a job that's no longer its", async () => {
    await tradk.run(() => enqueue(slowJob, 'slow'));

    // Another worker takes the job while the first one runs it.
    const controller = new AbortController();
    const working = tradk.work({
      signal: controller.signal,
      pollInterval: 10,
    });

    await vi.waitFor(async () => expect((await queued())[0]?.attempt).toBe(1));
    await testDb.sql(
      `update tradk.jobs set locked_by = gen_random_uuid(),
       locked_until = now() + interval '60 seconds', attempt = 2`,
    );

    await vi.waitFor(async () => expect(await mails()).toEqual(['slow']));
    controller.abort();
    await working;

    expect(await queued()).toMatchObject([{ attempt: 2, status: 'pending' }]);
  });
});

describe('a worker that has trouble', () => {
  it("doesn't take jobs that it can't run yet", async () => {
    await tradk.run(async () => {
      for (let i = 0; i < 4; i++) {
        await enqueue(slowJob, `slow ${i}`);
      }
    });

    await workUntil(tradk, noJobsLeft, { workers: 2, lease: 300 });

    expect(await mails()).toEqual(['slow 0', 'slow 1', 'slow 2', 'slow 3']);
  });

  it('stops after the job it is running', async () => {
    await tradk.run(async () => {
      await enqueue(slowJob, 'slow 0');
      await enqueue(slowJob, 'slow 1');
    });

    const controller = new AbortController();
    const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

    await vi.waitFor(async () =>
      expect((await queued()).some(({ attempt }) => attempt === 1)).toBe(true),
    );
    controller.abort();
    await working;

    expect(await mails()).toHaveLength(1);
    expect(await queued()).toMatchObject([{ attempt: 0 }]);
  });

  it('fails a job whose worker died on its last attempt', async () => {
    await testDb.sql(
      `insert into tradk.jobs (name, payload, attempt, locked_by, locked_until)
       values ('shop.sendMail', '{"text":"deadly"}', 2, gen_random_uuid(),
               now() - interval '1 second')`,
    );

    await workUntil(
      tradk,
      async () => (await queued())[0]?.status !== 'pending',
    );

    expect(await mails()).toEqual([]);
    expect(await queued()).toMatchObject([{ status: 'failed' }]);
  });

  it("goes on when the database didn't answer", async () => {
    await tradk.run(() => tradk.actions.placeOrder({ customer: 'Ada' }));
    await testDb.sql('alter table tradk.jobs rename to jobs_away');

    const controller = new AbortController();
    const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

    // Handled here too, so a worker that stops doesn't fail the test run
    working.catch(() => {});

    try {
      await vi.waitFor(() => expect(errors).toHaveBeenCalled());
    } finally {
      await testDb.sql('alter table tradk.jobs_away rename to jobs');
    }

    await vi.waitFor(async () =>
      expect(await mails()).toEqual(['order of Ada']),
    );
    controller.abort();
    await working;
  });
});

/** A queue in memory, as a package for a service would implement it. */
class MemoryQueue implements JobQueue {
  readonly sent: QueuedJob[] = [];
  readonly results: string[] = [];
  /** Sending fails while it's down. */
  down = false;
  /** Jobs can't be marked as done. */
  failDone = false;

  async send(jobs: QueuedJob[]): Promise<void> {
    if (this.down) {
      throw new Error('The queue is down');
    }

    this.sent.push(...jobs);
  }

  async receive(
    onJob: (job: ReceivedJob) => Promise<void>,
    signal: AbortSignal,
  ): Promise<void> {
    while (!signal.aborted) {
      const job = this.sent.shift();

      if (!job) {
        await new Promise((resolve) => setTimeout(resolve, 10));

        continue;
      }

      await onJob(this.received(job));
    }
  }

  private received(job: QueuedJob): ReceivedJob {
    return {
      ...job,
      attempt: 1,
      done: async () => {
        if (this.failDone) {
          throw new Error('The queue is down');
        }

        this.results.push(`done ${job.name}`);
      },
      retry: async () => {
        this.results.push(`retry ${job.name}`);
      },
      fail: async () => {
        this.results.push(`fail ${job.name}`);
      },
    };
  }
}

function withQueue(queue: MemoryQueue) {
  return createTradk({
    db: testDb.driver,
    core: shop,
    plugins: { loyalty },
    jobs: { sendWelcome },
    queue,
  });
}

describe('an external queue', () => {
  it('gets the jobs of an action as soon as it is saved', async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    await app.run(() => app.actions.placeOrder({ customer: 'Ada' }));

    expect(queue.sent).toMatchObject([
      { name: 'shop.sendMail', payload: { text: 'order of Ada' } },
    ]);
    expect(await queued()).toEqual([]);
  });

  it('gets nothing when the action fails', async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    await expect(
      app.run(() => app.actions.placeOrder({ customer: 'Ada', fail: true })),
    ).rejects.toThrow('Payment failed');

    expect(queue.sent).toEqual([]);
    expect(await queued()).toEqual([]);
  });

  it('gets a job enqueued outside an action at once, without the outbox', async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    await app.run(() => enqueue(sendMail, { text: 'outside' }));

    expect(queue.sent).toMatchObject([{ name: 'shop.sendMail' }]);
    expect(await queued()).toEqual([]);
  });

  it("keeps the action when sending fails, and gets the job when it's resent", async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    queue.down = true;

    await app.run(() => app.actions.placeOrder({ customer: 'Ada' }));

    expect(await queued()).toMatchObject([{ name: 'shop.sendMail' }]);
    expect(errors).toHaveBeenCalledWith(
      "Couldn't send the jobs; they will be resent.",
      expect.any(Error),
    );

    queue.down = false;

    expect(await app.resendJobs()).toBe(1);
    expect(queue.sent).toMatchObject([{ name: 'shop.sendMail' }]);
    expect(await queued()).toEqual([]);
  });

  it('gets what a crash left in the outbox when the app connects', async () => {
    await testDb.sql(
      `insert into tradk.jobs (name, payload) values ('sendWelcome', '"Ada"')`,
    );

    const queue = new MemoryQueue();
    const app = withQueue(queue);

    app.connect();

    await vi.waitFor(() =>
      expect(queue.sent).toMatchObject([{ name: 'sendWelcome' }]),
    );
    expect(await queued()).toEqual([]);
  });

  it("isn't sent the same job by two processes resending at once", async () => {
    await testDb.sql(
      `insert into tradk.jobs (name, payload)
       select 'sendWelcome', to_json('customer ' || n) from generate_series(1, 150) n`,
    );

    const queue = new MemoryQueue();
    const sent = await Promise.all([
      withQueue(queue).resendJobs(),
      withQueue(queue).resendJobs(),
      withQueue(queue).resendJobs(),
    ]);

    expect(sent.reduce((a, b) => a + b)).toBe(150);
    expect(new Set(queue.sent.map((job) => job.id)).size).toBe(150);
    expect(queue.sent).toHaveLength(150);
  });
});

describe('the worker, with an external queue', () => {
  it('runs what it receives', async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    behaviour.failures = 1;

    await app.run(() => app.actions.placeOrder({ customer: 'Ada' }));
    await app.run(() => signUp('Bob'));

    await workUntil(app, async () => queue.results.length === 3);

    expect(await queued()).toEqual([]);
    expect(queue.results.sort()).toEqual([
      'done loyalty.awardPoints',
      'done sendWelcome',
      'retry shop.sendMail',
    ]);
    expect(await mails()).toEqual(['points of Bob', 'welcome Bob']);
  });
});

describe('an external queue that has trouble', () => {
  it("doesn't stop the worker when a job can't be finished", async () => {
    const queue = new MemoryQueue();
    const app = withQueue(queue);

    queue.failDone = true;

    await app.run(() => signUp('Ada'));
    await workUntil(app, async () => (await mails()).length === 2);

    expect(errors).toHaveBeenCalledTimes(2);
  });

  it("isn't sent anything before the migrations are applied", async () => {
    const empty = await createTestDb([]);

    try {
      const app = createTradk({
        db: empty.driver,
        core: shop,
        queue: new MemoryQueue(),
      });

      await app.start();
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(errors).not.toHaveBeenCalled();
    } finally {
      await empty.drop();
    }
  });
});

describe('job names', () => {
  it('are unique', () => {
    expect(() =>
      createTradk({
        db: testDb.driver,
        core: shop,
        jobs: { 'shop.sendMail': sendWelcome },
      }),
    ).toThrow('Two jobs are named "shop.sendMail".');
  });
});
