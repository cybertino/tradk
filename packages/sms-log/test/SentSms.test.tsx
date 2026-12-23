// @vitest-environment jsdom
import { Admin, definePage } from '@tradk/admin-react';
import { createApi } from '@tradk/api/server';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk, defineCore } from '@tradk/framework';
import type { SentSms as SavedSms } from '@tradk/sms';
import { cleanup, render, screen } from '@testing-library/react';
import Fastify from 'fastify';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  expect,
  it,
  vi,
} from 'vitest';

import { createTestDb } from '../../postgres/test/helpers/testDb.js';
import { smsLog } from '../src/index.js';
import { SentSms, type SentSmsProps } from '../src/react.js';
import { smsLogRoutes } from '../src/routes.js';

vi.spyOn(console, 'log').mockImplementation(() => {});

const log = smsLog();
const testDb = await createTestDb([]);
const tradk = createTradk({
  db: testDb.driver,
  core: defineCore({ name: 'club', tables: {}, actions: {} }),
  plugins: { smsLog: log },
});

/** What an app's server does. */
const api = createApi(
  smsLogRoutes,
  {
    listSentSms: ({ query }) => tradk.plugins.smsLog.actions.listSentSms(query),
  },
  { authorize: () => true },
);
const fastify = Fastify({ forceCloseConnections: true });

let apiUrl: string;

beforeAll(async () => {
  await tradk.start();
  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(fastifyApi, { api, prefix: '/api' });

  apiUrl = `${await fastify.listen({ port: 0 })}/api`;
});

beforeEach(async () => {
  await testDb.sql('delete from sms_log.messages');
});

afterEach(cleanup);

afterAll(async () => {
  await fastify.close();
  await testDb.drop();
});

const save = (text: string, changes: Partial<SavedSms> = {}) =>
  tradk.run(() =>
    log.save({
      id: '1',
      name: 'welcome',
      message: { id: '1', from: 'CLUB', to: '+61491570156', text },
      parts: 1,
      providerId: undefined,
      reference: 'user:7',
      keepText: undefined,
      ...changes,
    }),
  );

function show(props: Omit<SentSmsProps, 'routes'>): void {
  const home = definePage({
    path: '/',
    component: () => <SentSms routes={smsLogRoutes} {...props} />,
  });

  window.history.replaceState(null, '', '/');
  render(<Admin pages={{ home }} apiUrl={apiUrl} />);
}

it('shows what the SMS about something said', async () => {
  await save('Welcome', { parts: 2 });

  show({ reference: 'user:7' });

  expect(await screen.findByText('Welcome')).toBeTruthy();
  expect(screen.getByText(/\+61491570156.*2 parts/)).toBeTruthy();
});

it("says why there's no text", async () => {
  await save('Your code is 1234', { keepText: false });

  show({ reference: 'user:7' });

  expect(await screen.findByText(/may have secrets/)).toBeTruthy();
  expect(screen.queryByText(/1234/)).toBeNull();
});

it('says that there are none', async () => {
  await save('Welcome');

  show({ recipient: '+61491570157' });

  expect(await screen.findByText('No SMS were sent.')).toBeTruthy();
});

it("shows nothing, rather than everyone's SMS, without a phone", async () => {
  await save('Welcome');

  show({ recipient: null });

  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(screen.queryByRole('region', { name: 'SMS' })).toBeNull();
});
