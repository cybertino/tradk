import { string, Table, uuid, defineMigration, eq } from '@tradk/db';
import {
  createTradk,
  defineCore,
  enqueue,
  type Job,
  type Tradk,
} from '@tradk/framework';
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

import { testMigrations } from '../../framework/test/fixtures/migrations.js';
import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import {
  createMailer,
  defineEmail,
  logEmails,
  type EmailLog,
  type EmailMessage,
  type FailedEmail,
  type SentEmail,
} from '../src/index.js';

class Users extends Table('users') {
  id = uuid().primaryKey();
  name = string().notNull();
  email = string();
}

const createTables = defineMigration({
  id: '20261223000000_create_tables',
  version: null,

  up: (ctx) =>
    ctx.createTable('users', {
      columns: [
        { name: 'id', type: { kind: 'uuid' }, notNull: true },
        { name: 'name', type: { kind: 'string' }, notNull: true },
        { name: 'email', type: { kind: 'string' } },
      ],
      primaryKey: { name: 'users_pkey', columns: ['id'] },
    }),
});

const club = defineCore({
  name: 'club',
  tables: { Users },
  actions: {},
  migrations: testMigrations('@test/club', [createTables]),
});

const welcome = defineEmail({
  load: async ({ db }, { userId }: { userId: string }) =>
    db
      .query(Users)
      .where((u) => eq(u.id, userId))
      .first(),
  to: (user) => user.email,
  subject: (user) => `Welcome, ${user.name}`,
  template: () => import('./fixtures/Welcome.js'),
  reference: ({ userId }) => `user:${userId}`,
  keepContent: false,
  job: { attempts: 2, backoff: () => 0 },
});

/** What was sent, and how often sending fails before that. */
const sent: EmailMessage[] = [];
const tried: string[] = [];
let failures = 0;

/** What the log has, and whether it works. */
const saved: SentEmail[] = [];
let logFails = false;

/** What the log has of the attempts that failed. */
const failed: FailedEmail[] = [];

const log: EmailLog = {
  async wasSent(id) {
    checkLog();

    return saved.some((email) => email.id === id);
  },

  async save(email) {
    checkLog();
    saved.push(email);
  },

  async saveFailure(email) {
    checkLog();
    failed.push(email);
  },

  startRetry: async (id) => failed.some((email) => email.id === id),
  loadJob: async (id) => failed.find((email) => email.id === id)?.job,

  async load(id) {
    const email = saved.find((item) => item.id === id);

    if (!email || email.keepContent === false) {
      return undefined;
    }

    const { name, payload, reference, message } = email;
    const { to, subject, html, text } = message;

    return { name, payload, reference, to, subject, html, text };
  },
};

function checkLog(): void {
  if (logFails) {
    throw new Error('The log is down');
  }
}

const mailer = createMailer({
  log,
  from: 'Club <club@example.com>',
  transport: {
    name: 'test',

    async send(message) {
      tried.push(message.id);

      if (failures > 0) {
        failures--;

        throw new Error('The mail server is down');
      }

      sent.push(message);

      return { providerId: `test-${sent.length}` };
    },
  },
  emails: { welcome },
});

const ADA = '00000000-0000-4000-8000-000000000001';
const GUEST = '00000000-0000-4000-8000-000000000002';
const UNKNOWN = '00000000-0000-4000-8000-000000000003';

let testDb: TestDb;
let tradk: Tradk<typeof club, {}>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({
    db: testDb.driver,
    core: club,
    jobs: { ...mailer.jobs },
  });

  await tradk.start();
  await testDb.db.insert(Users).values([
    { id: ADA, name: 'Ada', email: 'ada@example.com' },
    { id: GUEST, name: 'Guest' },
  ]);
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(() => {
  sent.length = 0;
  tried.length = 0;
  failures = 0;
  saved.length = 0;
  failed.length = 0;
  logFails = false;
});

/** Runs a worker until no job is left. */
async function work(app: Pick<typeof tradk, 'work'> = tradk): Promise<void> {
  const controller = new AbortController();
  const working = app.work({ signal: controller.signal, pollInterval: 10 });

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

const send = (userId: string) =>
  tradk.run(() => enqueue(mailer.jobs.welcome, { userId }));

describe('an email', () => {
  it('is loaded, rendered and sent by the worker', async () => {
    await send(ADA);
    await work();

    expect(sent).toEqual([
      {
        id: expect.any(String),
        from: 'Club <club@example.com>',
        to: 'ada@example.com',
        subject: 'Welcome, Ada',
        html: expect.stringContaining('<!DOCTYPE html'),
        text: expect.stringContaining('Hello Ada!'),
      },
    ]);
    expect(sent[0]!.text).toContain('https://example.com/start');
  });

  it('has the same id when it is sent again', async () => {
    failures = 1;

    await send(ADA);
    await work();

    expect(sent).toHaveLength(1);
    expect(tried).toEqual([sent[0]!.id, sent[0]!.id]);
  });

  it("isn't sent without an address, or data", async () => {
    await send(GUEST);
    await send(UNKNOWN);
    await work();

    expect(tried).toEqual([]);
  });

  it('is saved in the log once it was sent', async () => {
    failures = 1;

    await send(ADA);
    await work();

    expect(saved).toEqual([
      {
        id: sent[0]!.id,
        name: 'welcome',
        payload: { userId: ADA },
        message: sent[0],
        providerId: 'test-1',
        reference: `user:${ADA}`,
        keepContent: false,
      },
    ]);
  });

  it("isn't sent if the log has it", async () => {
    await send(ADA);

    const [job] = await testDb.sql('select id from tradk.jobs');

    saved.push({ id: job!.id } as SentEmail);
    await work();

    expect(tried).toEqual([]);
  });

  it('is saved in the log each time it fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    failures = 2;

    await send(ADA);
    await work();

    const failure = {
      id: tried[0],
      name: 'welcome',
      job: { name: 'welcome', payload: { userId: ADA } },
      to: 'ada@example.com',
      subject: 'Welcome, Ada',
      reference: `user:${ADA}`,
      transport: 'test',
      stage: 'sending',
      error: new Error('The mail server is down'),
      skipped: false,
      keepContent: false,
    };

    expect(failed).toEqual([
      { ...failure, willRetry: true },
      { ...failure, willRetry: false },
    ]);
    expect(saved).toEqual([]);
  });

  it('is sent once when the log fails', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});

    logFails = true;

    await send(ADA);
    await work();

    expect(tried).toHaveLength(1);
    expect(errors).toHaveBeenCalledTimes(2);

    errors.mockRestore();
  });

  it('takes the payload of its load()', () => {
    expectTypeOf(mailer.jobs.welcome).toEqualTypeOf<Job<{ userId: string }>>();
  });
});

describe('resend()', () => {
  const old: SentEmail = {
    id: 'old',
    name: 'welcome',
    payload: { userId: ADA },
    providerId: undefined,
    reference: `user:${ADA}`,
    keepContent: undefined,
    message: {
      id: 'old',
      from: 'old@example.com',
      to: 'typo@example.com',
      subject: 'As it was',
      html: '<p>Old</p>',
      text: 'Old',
    },
  };

  const resend = (emailId: string, to?: string) =>
    tradk.run(() => mailer.resend({ emailId, to }));

  it('sends what the log has, and saves that too', async () => {
    saved.push(old);

    await resend('old', 'ada@example.com');
    await work();

    expect(sent).toEqual([
      {
        id: expect.not.stringMatching('old'),
        from: 'Club <club@example.com>',
        to: 'ada@example.com',
        subject: 'As it was',
        html: '<p>Old</p>',
        text: 'Old',
      },
    ]);
    expect(saved[1]).toMatchObject({
      id: sent[0]!.id,
      name: 'welcome',
      payload: { userId: ADA },
      reference: `user:${ADA}`,
    });
  });

  it('goes to the same address by default', async () => {
    saved.push(old);

    await resend('old');
    await work();

    expect(sent).toMatchObject([{ to: 'typo@example.com' }]);
  });

  it("refuses if the log doesn't have what it said", async () => {
    saved.push({ ...old, keepContent: false });

    await expect(resend('old')).rejects.toMatchObject({
      code: 'EMAIL_NOT_KEPT',
    });
    await expect(resend('unknown')).rejects.toMatchObject({
      code: 'EMAIL_NOT_KEPT',
    });
  });
});

describe('onlyTo', () => {
  const careful = createMailer({
    log,
    from: 'club@example.com',
    transport: {
      name: 'test',

      async send(message) {
        sent.push(message);
      },
    },
    emails: { welcome },
    onlyTo: ['Me <ME@example.com>'],
  });
  const message = { id: '1', subject: 'Hi', html: '<p>Hi</p>', text: 'Hi' };

  it('sends to these addresses, and refuses the others', async () => {
    await careful.send({ ...message, to: 'me@example.com' });

    await expect(
      careful.send({ ...message, to: 'ada@example.com' }),
    ).rejects.toThrow(/onlyTo/);
    expect(sent.map(({ to }) => to)).toEqual(['me@example.com']);
  });

  it("logs a job's email to another address, which doesn't count as sent", async () => {
    const other = createTradk({
      db: testDb.driver,
      core: club,
      jobs: { ...careful.jobs },
    });

    vi.mocked(console.log).mockClear();

    await other.run(() => enqueue(careful.jobs.welcome, { userId: ADA }));

    await work(other);

    expect(console.log).toHaveBeenCalledWith(
      expect.stringContaining('Email to ada@example.com'),
    );
    expect(sent).toEqual([]);
    expect(saved).toEqual([]);
  });
});

describe('logEmails', () => {
  it('logs the text', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});

    await logEmails().send({
      id: '1',
      from: 'a@example.com',
      to: 'b@example.com',
      subject: 'Hi',
      html: '<p>Hello</p>',
      text: 'Hello',
    });

    expect(log).toHaveBeenCalledWith('Email to b@example.com: Hi\n\nHello\n');
  });
});

describe('defineEmail', () => {
  it('checks the template and the samples against the data', () => {
    defineEmail({
      // @ts-expect-error The template needs a name
      load: async (_context, _payload: { id: string }) => ({ title: 'Hi' }),
      to: () => 'ada@example.com',
      subject: () => 'Hi',
      template: () => import('./fixtures/Welcome.js'),
    });

    defineEmail({
      load: async (_context, _payload: { id: string }) => ({ name: 'Ada' }),
      to: () => 'ada@example.com',
      subject: ({ name }) => name,
      template: () => import('./fixtures/Welcome.js'),
      // @ts-expect-error A sample without the name
      samples: { empty: {} },
    });
  });
});
