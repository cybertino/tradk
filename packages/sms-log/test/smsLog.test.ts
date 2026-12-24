import { createTradk, defineCore, type Tradk } from '@tradk/framework';
import type { KeepText, SentSms } from '@tradk/sms';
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
import {
  smsLog,
  type ListSentSmsQuery,
  type SmsLogOptions,
} from '../src/index.js';

const core = defineCore({ name: 'club', tables: {}, actions: {} });
const log = smsLog();

let testDb: TestDb;
let tradk: Tradk<typeof core, { smsLog: typeof log }>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({ db: testDb.driver, core, plugins: { smsLog: log } });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  await testDb.sql('delete from sms_log.messages');
});

function sms(id: string, changes: Partial<SentSms> = {}): SentSms {
  return {
    id,
    name: 'welcome',
    message: { id, from: 'CLUB', to: '+61491570156', text: 'Welcome' },
    parts: 1,
    providerId: 'aws-1',
    reference: 'user:7',
    keepText: undefined,
    ...changes,
  };
}

const save = (sent: SentSms, options?: SmsLogOptions) =>
  tradk.run(() => (options ? smsLog(options) : log).save(sent));

const list = (query?: ListSentSmsQuery) =>
  tradk.run(() => tradk.plugins.smsLog.actions.listSentSms(query));

const get = async (id: string) =>
  (await list()).messages.find((sent) => sent.id === id);

/** Moves everything the log has `days` into the past. */
async function pass(days: number): Promise<void> {
  const interval = `interval '${days} days'`;

  await testDb.sql(
    `update sms_log.messages set sent_at = sent_at - ${interval}, text_expires_at = text_expires_at - ${interval}`,
  );
}

describe('save()', () => {
  it('keeps the SMS with what it said', async () => {
    await save(sms('1'));

    expect(await get('1')).toEqual({
      id: '1',
      name: 'welcome',
      status: 'sent',
      attempts: 1,
      recipient: '+61491570156',
      reference: 'user:7',
      parts: 1,
      providerId: 'aws-1',
      sentAt: expect.any(Date),
      text: 'Welcome',
      textExpiresAt: expect.any(Date),
      payload: null,
      missingReason: null,
      failures: [],
    });
    expect(await tradk.run(() => log.wasSent('1'))).toBe(true);
    expect(await tradk.run(() => log.wasSent('2'))).toBe(false);
  });

  it('keeps an SMS once', async () => {
    await save(sms('1'));
    await save(sms('1', { name: 'other' }));

    expect((await list()).messages).toMatchObject([{ name: 'welcome' }]);
  });

  it("doesn't keep the text if the SMS says so", async () => {
    await save(sms('1', { keepText: false }));

    expect(await get('1')).toMatchObject({
      text: null,
      missingReason: 'not_kept',
    });
  });
});

describe('expiry', () => {
  /** Saving another SMS removes what expired. */
  const saveNext = (options?: SmsLogOptions) => save(sms('next'), options);

  it('removes the text after 30 days, and the entry after a year', async () => {
    await save(sms('1'));
    await pass(29);
    await saveNext();

    expect(await get('1')).toMatchObject({ text: 'Welcome' });

    await pass(2);
    await saveNext();

    expect(await get('1')).toMatchObject({
      text: null,
      missingReason: 'expired',
    });

    await pass(335);
    await saveNext();

    expect(await get('1')).toBeUndefined();
  });

  it.each<[string, KeepText | undefined, KeepText, boolean]>([
    ["the log's", undefined, { days: 90 }, true],
    ["the SMS's own", { days: 90 }, { days: 1 }, true],
    ["the SMS's own, if shorter", { days: 1 }, 'forever', false],
    ['for good', undefined, 'forever', true],
  ])('follows the setting: %s', async (_name, own, keepText, kept) => {
    await save(sms('1', { keepText: own }), { keepText });
    await pass(60);
    await saveNext();

    expect((await get('1'))!.text !== null).toBe(kept);
  });

  it('keeps entries for as long as the app wants', async () => {
    await save(sms('1'));
    await pass(400);
    await save(sms('2'), { keepEntries: 'forever' });

    expect(await get('1')).toBeDefined();

    await save(sms('3'), { keepEntries: { days: 7 } });

    expect(await get('1')).toBeUndefined();
  });

  it('works when several workers do it at once', async () => {
    const errors = vi.spyOn(console, 'error');

    await Promise.all(
      Array.from({ length: 30 }, (_, i) => save(sms(`old-${i}`))),
    );
    await pass(40);
    await Promise.all(
      Array.from({ length: 8 }, (_, i) => save(sms(`new-${i}`))),
    );

    const rows = await testDb.sql(
      "select count(text)::int as count from sms_log.messages where id like 'old-%'",
    );

    expect(rows).toEqual([{ count: 0 }]);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('listSentSms()', () => {
  it('finds SMS by recipient and reference, the newest first', async () => {
    const { message } = sms('');

    await save(sms('1'));
    await pass(1);
    await save(sms('2', { reference: 'user:8' }));
    await pass(1);
    await save(sms('3', { message: { ...message, to: '+61491570157' } }));

    const ids = async (query?: ListSentSmsQuery) =>
      (await list(query)).messages.map(({ id }) => id);

    expect(await ids()).toEqual(['3', '2', '1']);
    expect(await ids({ recipient: '+61491570156' })).toEqual(['2', '1']);
    expect(await ids({ reference: 'user:7' })).toEqual(['3', '1']);
  });

  it('gives a page at a time', async () => {
    for (let i = 0; i < 21; i++) {
      await save(sms(String(i)));
    }

    expect(await list()).toMatchObject({ hasMore: true });

    const second = await list({ page: 2 });

    expect(second.messages).toHaveLength(1);
    expect(second.hasMore).toBe(false);
  });
});
