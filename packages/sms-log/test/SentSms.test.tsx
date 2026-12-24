// @vitest-environment jsdom
import { Admin, definePage } from '@tradk/admin-react';
import { createApi } from '@tradk/api/server';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk, defineCore } from '@tradk/framework';
import { createTexter, type SentSms as SavedSms } from '@tradk/sms';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
import { SentSms, smsLogPages, type SentSmsProps } from '../src/react.js';
import { smsLogRoutes } from '../src/routes.js';

vi.spyOn(console, 'log').mockImplementation(() => {});

const log = smsLog();
const texter = createTexter({
  transport: { name: 'none', send: async () => {} },
  messages: {},
  log,
});
const testDb = await createTestDb([]);
const tradk = createTradk({
  db: testDb.driver,
  core: defineCore({ name: 'club', tables: {}, actions: {} }),
  plugins: { smsLog: log },
  jobs: { ...texter.jobs },
});

/** What an app's server does. */
const api = createApi(
  smsLogRoutes,
  {
    listSentSms: ({ query }) => tradk.plugins.smsLog.actions.listSentSms(query),
    retrySms: async ({ params: { id } }) => {
      await texter.retry(id);
    },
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
  expect(screen.getByText('+61491570156')).toBeTruthy();
  expect(screen.getByText(/^Sent on .*, 2 parts$/)).toBeTruthy();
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

it('says why an SMS was not sent, and tries it again', async () => {
  await tradk.run(() =>
    log.saveFailure({
      id: '1',
      name: 'welcome',
      payload: {},
      to: '02 5550 1234',
      text: 'Welcome',
      reference: 'user:7',
      transport: 'aws',
      stage: 'number',
      error: new Error("It isn't a mobile number."),
      willRetry: false,
      skipped: false,
      keepText: undefined,
    }),
  );

  window.history.replaceState(null, '', '/sent-sms?status=unsent');
  render(<Admin pages={smsLogPages(smsLogRoutes)} apiUrl={apiUrl} />);

  expect(await screen.findByText('Not sent after 1 attempt')).toBeTruthy();
  expect(
    screen.getByText("Wrong number: It isn't a mobile number."),
  ).toBeTruthy();

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText(/will be tried again/)).toBeTruthy();
});
