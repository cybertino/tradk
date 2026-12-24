import { createMailer, defineEmail } from '@tradk/email';
import { createTradk, defineCore, enqueue } from '@tradk/framework';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import { emailLog, type ListSentEmailsQuery } from '../src/index.js';

/** Who the email goes to, and what fails: each attempt takes the next. */
let address: string | null = 'ada@example.com';
const loadErrors: Error[] = [];
const sendErrors: Error[] = [];
const sent: { to: string; id: string }[] = [];

const emailOf = (keepContent?: false) =>
  defineEmail({
    load: async (_context, { userId }: { userId: number }) => {
      const error = loadErrors.shift();

      if (error) {
        throw error;
      }

      return { userId };
    },
    to: () => address,
    subject: () => 'Welcome',
    template: async () => ({ default: () => 'Hello' }),
    reference: ({ userId }) => `user:${userId}`,
    keepContent,
    job: { attempts: 2, backoff: () => 0 },
  });

const log = emailLog();
const mailer = createMailer({
  from: 'club@example.com',
  transport: {
    name: 'test',

    async send({ to, id }) {
      const error = sendErrors.shift();

      if (error) {
        throw error;
      }

      sent.push({ to, id });
    },
  },
  emails: { welcome: emailOf(), secret: emailOf(false) },
  log,
});

function createApp(testDb: TestDb) {
  return createTradk({
    db: testDb.driver,
    core: defineCore({ name: 'club', tables: {}, actions: {} }),
    plugins: { emailLog: log },
    jobs: { ...mailer.jobs },
  });
}

let testDb: TestDb;
let tradk: ReturnType<typeof createApp>;

beforeAll(async () => {
  for (const method of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }

  testDb = await createTestDb([]);
  tradk = createApp(testDb);

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  address = 'ada@example.com';
  loadErrors.length = 0;
  sendErrors.length = 0;
  sent.length = 0;

  await testDb.sql('delete from email_log.emails');
  await testDb.sql('delete from tradk.jobs');
});

/** Runs a worker until no job is left to run. */
async function work(): Promise<void> {
  const controller = new AbortController();
  const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

  try {
    await vi.waitFor(async () =>
      expect(
        await testDb.sql("select id from tradk.jobs where status = 'pending'"),
      ).toEqual([]),
    );
  } finally {
    controller.abort();

    await working;
  }
}

async function send(name: 'welcome' | 'secret' = 'welcome'): Promise<void> {
  await tradk.run(() => enqueue(mailer.jobs[name], { userId: 7 }));
  await work();
}

const list = async (query?: ListSentEmailsQuery) => {
  const { actions } = tradk.plugins.emailLog;
  const { emails } = await tradk.run(() => actions.listSentEmails(query));

  return emails;
};

const retry = (id: string) => tradk.run(() => mailer.retry(id));

const down = () =>
  Object.assign(new Error('Connection refused'), { code: 'ECONNREFUSED' });

function rejected(): Error {
  const error = new Error('Email address is not verified.');

  error.name = 'MessageRejected';

  return error;
}

describe('an email that fails', () => {
  it('has each attempt in the log, with its error', async () => {
    sendErrors.push(down(), rejected());

    await send();

    const failure = {
      failedAt: expect.any(Date),
      transport: 'test',
      stage: 'sending',
      stack: expect.stringContaining('failures.test'),
    };

    expect(await list()).toMatchObject([
      {
        name: 'welcome',
        status: 'failed',
        attempts: 2,
        recipient: 'ada@example.com',
        subject: 'Welcome',
        reference: 'user:7',
        failures: [
          {
            ...failure,
            attempt: 1,
            code: 'ECONNREFUSED',
            message: 'Connection refused',
          },
          {
            ...failure,
            attempt: 2,
            code: 'MessageRejected',
            message: 'Email address is not verified.',
          },
        ],
      },
    ]);
  });

  it('keeps the failures once it is sent, in the same entry', async () => {
    sendErrors.push(down());

    await send();

    const [email, ...others] = await list();

    expect(others).toEqual([]);
    expect(email).toMatchObject({
      status: 'sent',
      attempts: 2,
      failures: [{ attempt: 1, code: 'ECONNREFUSED' }],
    });

    const { actions } = tradk.plugins.emailLog;

    expect(
      await tradk.run(() => actions.getSentEmail(email!.id)),
    ).toMatchObject({
      content: { payload: { userId: 7 }, text: 'Hello' },
      failures: [{ attempt: 1 }],
    });
  });

  it('has no recipient if it failed before that', async () => {
    loadErrors.push(new Error('A bug'), new Error('A bug'));

    await send();

    expect(await list({ reference: 'user:7' })).toMatchObject([
      {
        status: 'failed',
        recipient: null,
        subject: null,
        failures: [
          { stage: 'preparing', code: null },
          { stage: 'preparing', message: 'A bug' },
        ],
      },
    ]);
  });

  it('says less if its content is not kept, and is not tried again', async () => {
    sendErrors.push(down(), rejected());

    await send('secret');

    const [email] = await list();

    expect(email).toMatchObject({
      status: 'failed',
      missingReason: 'not_kept',
      failures: [
        { code: 'ECONNREFUSED', message: null, stack: null },
        { code: 'MessageRejected', message: null, stack: null },
      ],
    });
    expect(await testDb.sql('select * from email_log.email_contents')).toEqual(
      [],
    );
    await expect(retry(email!.id)).rejects.toMatchObject({
      code: 'EMAIL_NOT_FAILED',
    });
  });

  it('is found by its status', async () => {
    await send();
    sendErrors.push(down(), down());
    await send();

    const statuses = async (query: ListSentEmailsQuery) =>
      (await list(query)).map(({ status }) => status);

    expect(await statuses({ status: 'unsent' })).toEqual(['failed']);
    expect(await statuses({ status: 'sent' })).toEqual(['sent']);
  });

  it('goes from the log as others do', async () => {
    sendErrors.push(down(), down());
    await send();
    await testDb.sql(
      "update email_log.email_contents set expires_at = now() - interval '1 day'",
    );
    await send();

    const [email] = await list({ status: 'unsent' });

    expect(email).toMatchObject({ missingReason: 'expired' });
    await expect(retry(email!.id)).rejects.toMatchObject({
      code: 'EMAIL_NOT_FAILED',
    });

    await testDb.sql(
      "update email_log.emails set sent_at = now() - interval '2 years'",
    );
    await send();

    expect(await list({ status: 'unsent' })).toEqual([]);
    expect(await testDb.sql('select * from email_log.email_failures')).toEqual(
      [],
    );
  });
});

describe('retry()', () => {
  async function fail(): Promise<string> {
    sendErrors.push(rejected(), rejected());
    await send();

    return (await list())[0]!.id;
  }

  it('sends it to an address that was corrected, in the same entry', async () => {
    const id = await fail();

    address = 'ada@example.org';
    await retry(id);

    expect(await list()).toMatchObject([{ status: 'retrying', attempts: 2 }]);

    await work();

    expect(sent).toEqual([{ to: 'ada@example.org', id }]);
    expect(await list()).toMatchObject([
      {
        id,
        status: 'sent',
        attempts: 3,
        recipient: 'ada@example.org',
        failures: [{ attempt: 1 }, { attempt: 2 }],
      },
    ]);
  });

  it('sends it once, if it is asked to several times', async () => {
    const id = await fail();
    const results = await Promise.allSettled([retry(id), retry(id)]);

    await work();

    expect(results.map(({ status }) => status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    expect(sent).toHaveLength(1);
    await expect(retry(id)).rejects.toMatchObject({
      code: 'EMAIL_NOT_FAILED',
    });
  });

  it("says why it wasn't sent, if there's no address anymore", async () => {
    const id = await fail();

    address = null;
    await retry(id);
    await work();

    const [email] = await list();

    expect(sent).toEqual([]);
    expect(email).toMatchObject({ status: 'failed', attempts: 3 });
    expect(email!.failures.at(-1)).toMatchObject({ code: 'NO_ADDRESS' });
  });

  it('sends one that was sent again to where that was going', async () => {
    await send();

    const [{ id } = { id: '' }] = await list();
    const failures = Array.from({ length: 5 }, rejected);

    // Its job is tried 5 times
    sendErrors.push(...failures);
    await tradk.run(() =>
      mailer.resend({ emailId: id, to: 'bob@example.com' }),
    );

    // Without waiting between its attempts
    await vi.waitFor(async () => {
      await testDb.sql('update tradk.jobs set run_at = now()');
      await workOnce();

      expect(await list({ status: 'unsent' })).toMatchObject([
        { status: 'failed' },
      ]);
    });

    const [again] = await list({ status: 'unsent' });

    expect(again).toMatchObject({ name: 'welcome', attempts: 5 });

    await retry(again!.id);
    await work();

    expect(sent.map(({ to }) => to)).toEqual([
      'ada@example.com',
      'bob@example.com',
    ]);
  });
});

it("isn't in the log if there was no address to begin with", async () => {
  address = null;

  await send();

  expect(await list()).toEqual([]);
});

/** Runs a worker for a moment. */
async function workOnce(): Promise<void> {
  const controller = new AbortController();
  const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

  await new Promise((resolve) => setTimeout(resolve, 60));
  controller.abort();

  await working;
}
