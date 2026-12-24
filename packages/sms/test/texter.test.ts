import {
  createTradk,
  defineCore,
  enqueue,
  type JobPayload,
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

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import {
  createTexter,
  defineSms,
  type FailedSms,
  type SentSms,
  type SmsMessage,
  type SmsReceipt,
  type TexterOptions,
} from '../src/index.js';

const phones: Record<string, string | null> = {
  ada: '0491 570 156',
  guest: null,
  office: '02 5550 1234',
};

const welcome = defineSms({
  load: async (_context, { user }: { user: string }) =>
    user in phones ? { user, phone: phones[user] } : undefined,
  to: ({ phone }) => phone,
  text: ({ user }) => `Welcome, ${user}`,
  reference: ({ user }) => `user:${user}`,
  keepText: false,
  job: { attempts: 2, backoff: () => 0 },
});

const sent: SmsMessage[] = [];
const saved: SentSms[] = [];
const failed: FailedSms[] = [];
let tried = 0;
let failures = 0;
let logFails = false;
let receipt: SmsReceipt | undefined;

const options = {
  from: 'CLUB',
  country: 'AU',
  transport: {
    name: 'test',

    async send(message) {
      tried++;

      if (failures > 0) {
        failures--;

        throw new Error('The provider is down');
      }

      sent.push(message);

      return receipt;
    },
  },
  messages: { welcome },
  log: {
    async wasSent(id) {
      checkLog();

      return saved.some((sms) => sms.id === id);
    },

    async save(sms) {
      checkLog();
      saved.push(sms);
    },

    async saveFailure(sms) {
      checkLog();
      failed.push(sms);
    },

    startRetry: async () => false,
    loadJob: async () => undefined,
  },
} satisfies TexterOptions<{ welcome: typeof welcome }>;

function checkLog(): void {
  if (logFails) {
    throw new Error('The log is down');
  }
}

const texter = createTexter(options);
const core = defineCore({ name: 'club', tables: {}, actions: {} });

let testDb: TestDb;

beforeAll(async () => {
  for (const method of ['log', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(() => {});
  }

  testDb = await createTestDb([]);
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(() => {
  sent.length = 0;
  saved.length = 0;
  failed.length = 0;
  tried = 0;
  failures = 0;
  logFails = false;
  receipt = { providerId: 'sms-1' };
  vi.clearAllMocks();
});

/** Queues the SMS, and runs a worker until no job is left. */
async function send(user: string, { jobs } = texter): Promise<void> {
  const tradk = createTradk({ db: testDb.driver, core, jobs: { ...jobs } });
  const controller = new AbortController();

  await tradk.start();
  await tradk.run(() => enqueue(jobs.welcome, { user }));

  const working = tradk.work({ signal: controller.signal, pollInterval: 10 });

  try {
    await vi.waitFor(async () =>
      expect(await testDb.sql('select id from tradk.jobs')).toEqual([]),
    );
  } finally {
    controller.abort();

    await working;
  }
}

describe('an SMS', () => {
  it('is sent by the worker to the full number, and saved in the log', async () => {
    await send('ada');

    const message = {
      id: expect.any(String),
      from: 'CLUB',
      to: '+61491570156',
      text: 'Welcome, ada',
    };

    expect(sent).toEqual([message]);
    expect(saved).toEqual([
      {
        id: sent[0]!.id,
        name: 'welcome',
        message,
        parts: 1,
        providerId: 'sms-1',
        reference: 'user:ada',
        keepText: false,
      },
    ]);
  });

  it('is tried again if the provider fails', async () => {
    failures = 1;

    await send('ada');

    expect(tried).toBe(2);
    expect(sent).toHaveLength(1);
    expect(failed).toEqual([
      {
        id: sent[0]!.id,
        name: 'welcome',
        payload: { user: 'ada' },
        to: '+61491570156',
        text: 'Welcome, ada',
        reference: 'user:ada',
        transport: 'test',
        stage: 'sending',
        error: new Error('The provider is down'),
        willRetry: true,
        skipped: false,
        keepText: false,
      },
    ]);
  });

  it("isn't sent without a number or data", async () => {
    await send('guest');
    await send('unknown');

    expect(tried).toBe(0);
  });

  it("isn't sent to a number that isn't a mobile one, which isn't in the message", async () => {
    await send('office');

    expect(tried).toBe(0);
    expect(failed).toMatchObject([
      { to: '02 5550 1234', stage: 'number', willRetry: false, skipped: false },
    ]);
    expect(console.warn).toHaveBeenCalledWith(
      expect.stringContaining('"welcome"'),
    );
    expect(console.warn).not.toHaveBeenCalledWith(
      expect.stringContaining('5550'),
    );
  });

  it('is sent once, even if the log is down', async () => {
    logFails = true;

    await send('ada');

    expect(sent).toHaveLength(1);
    expect(console.error).toHaveBeenCalled();
  });

  it("doesn't count as sent if it was only checked", async () => {
    receipt = { providerId: 'sms-1', dryRun: true };

    await send('ada');

    expect(tried).toBe(1);
    expect(saved).toEqual([]);
  });
});

describe('onlyTo', () => {
  it('has the numbers that get SMS, in any form', async () => {
    await send(
      'ada',
      createTexter({ ...options, onlyTo: ['+61 491 570 156'] }),
    );

    expect(sent).toHaveLength(1);
  });

  it("logs those to others, which don't count as sent", async () => {
    await send('ada', createTexter({ ...options, onlyTo: ['0491 570 157'] }));

    expect(tried).toBe(0);
    expect(saved).toEqual([]);
    expect(console.log).toHaveBeenCalledWith(
      'SMS to +61491570156: Welcome, ada',
    );
  });
});

it("types the jobs' payloads", () => {
  expectTypeOf<JobPayload<typeof texter.jobs.welcome>>().toEqualTypeOf<{
    user: string;
  }>();
});
