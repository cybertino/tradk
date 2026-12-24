import type { KeepContent, SentEmail } from '@tradk/email';
import { createTradk, defineCore, type Tradk } from '@tradk/framework';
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
import { emailLog, type EmailLogOptions } from '../src/index.js';

const core = defineCore({ name: 'club', tables: {}, actions: {} });
const log = emailLog();

let testDb: TestDb;
let tradk: Tradk<typeof core, { mails: typeof log }>;

beforeAll(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});

  testDb = await createTestDb([]);
  tradk = createTradk({ db: testDb.driver, core, plugins: { mails: log } });

  await tradk.start();
});

afterAll(async () => {
  await testDb?.drop();
});

beforeEach(async () => {
  await testDb.sql('delete from mails.emails');
});

function email(id: string, changes: Partial<SentEmail> = {}): SentEmail {
  return {
    id,
    name: 'welcome',
    payload: { userId: 7 },
    message: {
      id,
      from: 'club@example.com',
      to: 'ada@example.com',
      subject: 'Welcome',
      html: '<p>Hello</p>',
      text: 'Hello',
    },
    providerId: 'ses-1',
    reference: 'user:7',
    keepContent: undefined,
    ...changes,
  };
}

const save = (sent: SentEmail, options?: EmailLogOptions) =>
  tradk.run(() => (options ? emailLog(options) : log).save(sent));

const get = (id: string) =>
  tradk.run(() => tradk.plugins.mails.actions.getSentEmail(id));

const list = (
  query?: Parameters<typeof tradk.plugins.mails.actions.listSentEmails>[0],
) => tradk.run(() => tradk.plugins.mails.actions.listSentEmails(query));

/** Moves everything the log has `days` into the past. */
async function pass(days: number): Promise<void> {
  const interval = `interval '${days} days'`;

  await testDb.sql(`update mails.emails set sent_at = sent_at - ${interval}`);
  await testDb.sql(
    `update mails.email_contents set expires_at = expires_at - ${interval}`,
  );
}

describe('save()', () => {
  it('keeps the email with what it said', async () => {
    await save(email('1'));

    expect(await get('1')).toEqual({
      id: '1',
      name: 'welcome',
      status: 'sent',
      attempts: 1,
      recipient: 'ada@example.com',
      subject: 'Welcome',
      providerId: 'ses-1',
      attachments: null,
      reference: 'user:7',
      sentAt: expect.any(Date),
      storage: 'database',
      failures: [],
      missingReason: null,
      content: { payload: { userId: 7 }, html: '<p>Hello</p>', text: 'Hello' },
    });
    expect(await tradk.run(() => log.wasSent('1'))).toBe(true);
    expect(await tradk.run(() => log.wasSent('2'))).toBe(false);
  });

  it('knows which files went with it, without keeping them', async () => {
    const { message } = email('1');
    const file = {
      filename: 'card.pdf',
      contentType: 'application/pdf',
      content: new Uint8Array(2048),
    };
    const attachments = [{ filename: 'card.pdf', size: 2048 }];

    await save(email('1', { message: { ...message, attachments: [file] } }));

    expect((await get('1')).attachments).toEqual(attachments);
    expect(await tradk.run(() => log.load('1'))).toMatchObject({ attachments });
  });

  it('keeps an email once', async () => {
    await save(email('1'));
    await save(email('1', { name: 'other' }));

    expect((await list()).emails).toMatchObject([{ name: 'welcome' }]);
  });

  it("doesn't keep the content or the payload if the email says so", async () => {
    await save(email('1', { keepContent: false }));

    const saved = await get('1');

    expect(saved).toMatchObject({ storage: null, missingReason: 'not_kept' });
    expect(saved!.content).toBeUndefined();
    expect(await testDb.sql('select * from mails.email_contents')).toEqual([]);
  });

  it('keeps long addresses and subjects', async () => {
    const { message } = email('1');
    const long = {
      to: `${'a'.repeat(300)}@example.com`,
      subject: 'Hi'.repeat(300),
    };

    await save(email('1', { message: { ...message, ...long } }));

    expect(await get('1')).toMatchObject({
      recipient: long.to,
      subject: long.subject,
    });
  });
});

it("keeps the service's id of an email, if it gave one", async () => {
  await save(email('1'));
  await save(email('2', { providerId: undefined }));

  expect(await get('1')).toMatchObject({ providerId: 'ses-1' });
  expect(await get('2')).toMatchObject({ providerId: null });
});

describe('search', () => {
  const found = async (search: string) =>
    (await list({ search })).emails.map(({ id }) => id);

  it('finds emails by a part of the address or the subject', async () => {
    await save(email('1'));

    expect(await found('ADA@')).toEqual(['1']);
    expect(await found('elcom')).toEqual(['1']);
    expect(await found('bob')).toEqual([]);
  });

  it('takes % and _ as they are', async () => {
    await save(email('1'));

    expect(await found('%')).toEqual([]);
    expect(await found('a_a')).toEqual([]);
  });
});

describe('load()', () => {
  const load = (id: string) => tradk.run(() => log.load(id));

  it('gives what it takes to send an email again', async () => {
    await save(email('1'));

    expect(await load('1')).toEqual({
      name: 'welcome',
      payload: { userId: 7 },
      reference: 'user:7',
      to: 'ada@example.com',
      subject: 'Welcome',
      html: '<p>Hello</p>',
      text: 'Hello',
      attachments: [],
    });
  });

  it("gives nothing if the content isn't there", async () => {
    await save(email('1', { keepContent: false }));

    expect(await load('1')).toBeUndefined();
    expect(await load('unknown')).toBeUndefined();
  });
});

describe('expiry', () => {
  /** Saving another email removes what expired. */
  const saveNext = (options?: EmailLogOptions) => save(email('next'), options);

  it('removes the content after 30 days, and the entry after a year', async () => {
    await save(email('1'));
    await pass(29);
    await saveNext();

    expect((await get('1'))!.content).toBeDefined();

    await pass(2);
    await saveNext();

    expect(await get('1')).toMatchObject({
      storage: null,
      missingReason: 'expired',
      content: undefined,
    });

    await pass(335);
    await saveNext();

    await expect(get('1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });

  it.each<[string, KeepContent | undefined, KeepContent, boolean]>([
    ["the log's", undefined, { days: 90 }, true],
    ["the email's own", { days: 90 }, { days: 1 }, true],
    ["the email's own, if shorter", { days: 1 }, 'forever', false],
    ['for good', undefined, 'forever', true],
  ])('follows the setting: %s', async (_name, own, keepContent, kept) => {
    await save(email('1', { keepContent: own }), { keepContent });
    await pass(60);
    await saveNext();

    expect((await get('1'))!.content !== undefined).toBe(kept);
  });

  it('keeps entries for as long as the app wants', async () => {
    await save(email('1'));
    await pass(10);
    await saveNext({ keepEntries: 'forever' });

    expect(await get('1')).toBeDefined();

    await testDb.sql("delete from mails.emails where id = 'next'");
    await saveNext({ keepEntries: { days: 7 } });

    await expect(get('1')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    expect(
      await testDb.sql(
        "select * from mails.email_contents where email_id = '1'",
      ),
    ).toEqual([]);
  });

  it('works when several workers do it at once', async () => {
    const errors = vi.spyOn(console, 'error');

    await Promise.all(
      Array.from({ length: 30 }, (_, i) => save(email(`old-${i}`))),
    );
    await pass(40);
    await Promise.all(
      Array.from({ length: 8 }, (_, i) => save(email(`new-${i}`))),
    );

    const rows = await testDb.sql(
      "select count(*)::int as count from mails.email_contents where email_id like 'old-%'",
    );

    expect(rows).toEqual([{ count: 0 }]);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('listSentEmails()', () => {
  it('finds emails by recipient and reference, the newest first', async () => {
    const { message } = email('');

    await save(email('1'));
    await pass(1);
    await save(email('2', { reference: 'user:8' }));
    await pass(1);
    await save(email('3', { message: { ...message, to: 'bob@example.com' } }));

    const ids = async (query?: Parameters<typeof list>[0]) =>
      (await list(query)).emails.map(({ id }) => id);

    expect(await ids()).toEqual(['3', '2', '1']);
    expect(await ids({ recipient: 'ada@example.com' })).toEqual(['2', '1']);
    expect(await ids({ reference: 'user:7' })).toEqual(['3', '1']);
  });

  it('gives a page at a time', async () => {
    for (let i = 0; i < 21; i++) {
      await save(email(String(i)));
    }

    expect(await list()).toMatchObject({ hasMore: true });

    const second = await list({ page: 2 });

    expect(second.emails).toHaveLength(1);
    expect(second.hasMore).toBe(false);
  });
});
