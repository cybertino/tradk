import { createTradk, defineCore, enqueue } from '@tradk/framework';
import { createTexter, defineSms } from '@tradk/sms';
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import { smsLog, type ListSentSmsQuery } from '../src/index.js';

/** Who the SMS goes to, and how often sending it fails. */
let phone: string | null = '0491 570 156';
let failures = 0;
const sent: { to: string; id: string }[] = [];

const smsOf = (keepText?: false) =>
  defineSms({
    load: async (_context, { userId }: { userId: number }) => ({ userId }),
    to: () => phone,
    text: () => 'Your code is 1234',
    reference: ({ userId }) => `user:${userId}`,
    keepText,
    job: { attempts: 2, backoff: () => 0 },
  });

const log = smsLog();
const texter = createTexter({
  country: 'AU',
  transport: {
    name: 'test',

    async send({ to, id }) {
      if (failures > 0) {
        failures--;

        throw Object.assign(new Error('Refused: 1234'), { code: 'REFUSED' });
      }

      sent.push({ to, id });
    },
  },
  messages: { welcome: smsOf(), secret: smsOf(false) },
  log,
});

function createApp(testDb: TestDb) {
  return createTradk({
    db: testDb.driver,
    core: defineCore({ name: 'club', tables: {}, actions: {} }),
    plugins: { smsLog: log },
    jobs: { ...texter.jobs },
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
  phone = '0491 570 156';
  failures = 0;
  sent.length = 0;

  await testDb.sql('delete from sms_log.messages');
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
  await tradk.run(() => enqueue(texter.jobs[name], { userId: 7 }));
  await work();
}

const list = async (query?: ListSentSmsQuery) => {
  const { actions } = tradk.plugins.smsLog;
  const { messages } = await tradk.run(() => actions.listSentSms(query));

  return messages;
};

const retry = (id: string) => tradk.run(() => texter.retry(id));

it('has each attempt that failed, and is sent when it is tried again', async () => {
  failures = 2;

  await send();

  const [sms] = await list({ status: 'unsent' });
  const failure = {
    transport: 'test',
    stage: 'sending',
    code: 'REFUSED',
    message: 'Refused: 1234',
  };

  expect(sms).toMatchObject({
    status: 'failed',
    attempts: 2,
    parts: null,
    recipient: '+61491570156',
    text: 'Your code is 1234',
    failures: [
      { ...failure, attempt: 1 },
      { ...failure, attempt: 2 },
    ],
  });

  await retry(sms!.id);
  await work();

  expect(sent).toEqual([{ to: '+61491570156', id: sms!.id }]);
  expect(await list({ status: 'sent' })).toMatchObject([
    {
      id: sms!.id,
      attempts: 3,
      parts: 1,
      payload: null,
      failures: [{ attempt: 1 }, { attempt: 2 }],
    },
  ]);
  await expect(retry(sms!.id)).rejects.toMatchObject({
    code: 'SMS_NOT_FAILED',
  });
});

it("says that a number isn't a mobile one, until it's corrected", async () => {
  phone = '02 5550 1234';

  await send();

  const [sms] = await list();

  expect(sms).toMatchObject({
    status: 'failed',
    attempts: 1,
    recipient: '02 5550 1234',
    failures: [{ stage: 'number', code: 'NOT_A_MOBILE_NUMBER' }],
  });

  phone = '0491 570 157';
  await retry(sms!.id);
  await work();

  expect(await list()).toMatchObject([
    { status: 'sent', attempts: 2, recipient: '+61491570157' },
  ]);
});

it('keeps the start of a phone that is a whole text', async () => {
  phone = 'call me '.repeat(100);

  await send();

  expect((await list())[0]!.recipient).toHaveLength(255);
});

it("isn't in the log without a phone, unless it failed before", async () => {
  phone = null;
  await send();

  expect(await list()).toEqual([]);

  phone = '0491 570 156';
  failures = 2;
  await send();

  const [sms] = await list();

  phone = null;
  await retry(sms!.id);
  await work();

  const [after] = await list();

  expect(after).toMatchObject({ status: 'failed', attempts: 3 });
  expect(after!.failures.at(-1)).toMatchObject({ code: 'NO_PHONE' });
});

it('has nothing of a secret', async () => {
  failures = 2;

  await send('secret');

  const [sms] = await list();
  const rows = [
    ...(await testDb.sql('select * from sms_log.messages')),
    ...(await testDb.sql(
      'select code, message, stack from sms_log.sms_failures',
    )),
  ];

  expect(sms).toMatchObject({
    status: 'failed',
    missingReason: 'not_kept',
    failures: [{ code: 'REFUSED' }, { code: 'REFUSED' }],
  });
  expect(JSON.stringify(rows)).not.toContain('is 1234');
  expect(JSON.stringify(rows)).not.toContain('Refused');
  await expect(retry(sms!.id)).rejects.toMatchObject({
    code: 'SMS_NOT_FAILED',
  });
});

it('is found by a part of the number or the text', async () => {
  await send();

  expect(await list({ search: '570156' })).toHaveLength(1);
  expect(await list({ search: 'CODE' })).toHaveLength(1);
  expect(await list({ search: '%' })).toHaveLength(0);
});
