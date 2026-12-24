import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  createTestDb,
  type TestDb,
} from '../../postgres/test/helpers/testDb.js';
import { createTradk, defineCore } from '../src/index.js';

const core = defineCore({ name: 'club', tables: {}, actions: {} });
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

let testDb: TestDb;

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  warn.mockClear();

  testDb = await createTestDb([]);
});

afterEach(async () => {
  vi.unstubAllEnvs();
  await testDb.drop();
});

const createApp = () => createTradk({ db: testDb.driver, core });

/** Long enough for the check, which runs in the background. */
const wait = () => new Promise((resolve) => setTimeout(resolve, 200));

it("says once which migrations aren't applied, and doesn't apply them", async () => {
  const tradk = createApp();

  tradk.connect();
  tradk.connect();
  await wait();

  expect(warn).toHaveBeenCalledOnce();
  expect(warn).toHaveBeenCalledWith(
    expect.stringMatching(
      /^1 migration isn't applied.*`tradk migration apply`:\n  @tradk\/framework\/\w*create_jobs$/,
    ),
  );
  await expect(testDb.sql('select * from tradk.jobs')).rejects.toThrow();
});

it('says nothing if all are applied', async () => {
  await createApp().start();

  createApp().connect();
  await wait();

  expect(warn).not.toHaveBeenCalled();
});

it('says nothing in production', async () => {
  vi.stubEnv('NODE_ENV', 'production');

  createApp().connect();
  await wait();

  expect(warn).not.toHaveBeenCalled();
});
