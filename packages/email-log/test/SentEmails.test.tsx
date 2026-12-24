// @vitest-environment jsdom
import { Admin, definePage } from '@tradk/admin-react';
import { createApi } from '@tradk/api/server';
import { createMailer } from '@tradk/email';
import { fastifyApi, fastifyTradk } from '@tradk/fastify';
import { createTradk, defineCore } from '@tradk/framework';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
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
import { emailLog } from '../src/index.js';
import {
  emailLogPages,
  SentEmails,
  type SentEmailsProps,
} from '../src/react.js';
import { emailLogRoutes } from '../src/routes.js';
import { parentPath } from '../src/utils/emailPath.js';

vi.spyOn(console, 'log').mockImplementation(() => {});

const log = emailLog();
const mailer = createMailer({
  from: 'club@example.com',
  transport: { name: 'none', send: async () => {} },
  emails: {},
  log,
});
const resend = vi.spyOn(mailer, 'resend');
const retry = vi.spyOn(mailer, 'retry');

const testDb = await createTestDb([]);
const tradk = createTradk({
  db: testDb.driver,
  core: defineCore({ name: 'club', tables: {}, actions: {} }),
  plugins: { emailLog: log },
  jobs: { ...mailer.jobs },
});
const { actions } = tradk.plugins.emailLog;

/** What an app's server does. */
const api = createApi(
  emailLogRoutes,
  {
    listSentEmails: ({ query }) => actions.listSentEmails(query),
    getSentEmail: ({ params: { id } }) => actions.getSentEmail(id),

    resendEmail: async ({ params: { id }, body: { to } }) => {
      await mailer.resend({ emailId: id, to });
    },

    retryEmail: async ({ params: { id } }) => {
      await mailer.retry(id);
    },
  },
  { authorize: () => true },
);
const fastify = Fastify({ forceCloseConnections: true });

const logPages = emailLogPages(emailLogRoutes);

let apiUrl: string;

beforeAll(async () => {
  await tradk.start();
  await fastify.register(fastifyTradk, { tradk });
  await fastify.register(fastifyApi, { api, prefix: '/api' });

  apiUrl = `${await fastify.listen({ port: 0 })}/api`;
});

beforeEach(async () => {
  await testDb.sql('delete from email_log.emails');
  resend.mockClear();
});

afterEach(cleanup);

afterAll(async () => {
  await fastify.close();
  await testDb.drop();
});

const save = (id: string, subject: string, keepContent?: false) =>
  tradk.run(() =>
    log.save({
      id,
      name: 'welcome',
      payload: {},
      providerId: undefined,
      reference: 'user:7',
      keepContent,
      message: {
        id,
        from: 'club@example.com',
        to: 'ada@example.com',
        subject,
        html: `<head></head><p>${subject}</p><script>alert(1)</script>`,
        text: subject,
      },
    }),
  );

const saveFailure = (id: string, willRetry: boolean) =>
  tradk.run(() =>
    log.saveFailure({
      id,
      name: 'welcome',
      job: { name: 'welcome', payload: {} },
      to: 'ada@example.com',
      subject: 'Welcome',
      reference: 'user:7',
      transport: 'ses',
      stage: 'sending',
      error: new Error(willRetry ? 'Timeout' : 'Not verified'),
      willRetry,
      skipped: false,
      keepContent: undefined,
    }),
  );

function show(props: Omit<SentEmailsProps, 'routes'>): void {
  const home = definePage({
    path: '/',
    component: () => <SentEmails routes={emailLogRoutes} {...props} />,
  });

  window.history.replaceState(null, '', '/');
  render(<Admin pages={{ home, ...logPages }} apiUrl={apiUrl} />);
}

function visit(path: string): void {
  window.history.replaceState(null, '', path);
  render(<Admin pages={logPages} apiUrl={apiUrl} />);
}

const open = async (subject: string) =>
  fireEvent.click(await screen.findByRole('link', { name: subject }));

it('lists the emails about something', async () => {
  await save('1', 'Welcome');

  show({ reference: 'user:7' });

  expect(await screen.findByRole('link', { name: 'Welcome' })).toBeTruthy();
});

it('marks the emails that can be shown', async () => {
  await save('1', 'Welcome');

  show({ reference: 'user:7' });

  expect(await screen.findByText('Preview')).toBeTruthy();

  cleanup();
  await testDb.sql('delete from email_log.emails');
  await save('2', 'New password', false);

  show({ reference: 'user:7' });

  expect(await screen.findByText('New password')).toBeTruthy();
  expect(screen.queryByText('Preview')).toBeNull();
});

it('says that there are none', async () => {
  await save('1', 'Welcome');

  show({ recipient: 'bob@example.com' });

  expect(await screen.findByText('No emails were sent.')).toBeTruthy();
});

it("shows nothing, rather than everyone's emails, without an address", async () => {
  await save('1', 'Welcome');

  show({ recipient: null });

  await new Promise((resolve) => setTimeout(resolve, 100));

  expect(screen.queryByRole('region', { name: 'Emails' })).toBeNull();
});

it('loads more as asked', async () => {
  for (let i = 1; i <= 21; i++) {
    await save(String(i), `Email ${i}`);
  }

  show({ reference: 'user:7' });

  fireEvent.click(await screen.findByRole('button', { name: 'Show more' }));

  await waitFor(() =>
    expect(screen.getAllByRole('link', { name: /^Email/ })).toHaveLength(21),
  );
});

it('shows an email on a page of its own, in a frame that runs no scripts', async () => {
  await save('1', 'Welcome');

  show({ reference: 'user:7' });
  await open('Welcome');

  const frame = await screen.findByTitle('The email');

  expect(window.location.pathname).toBe('/sent-emails/1');
  expect(frame.getAttribute('srcdoc')).toContain('<p>Welcome</p>');
  expect(frame.getAttribute('sandbox')).not.toMatch(/scripts|same-origin/);
});

it('goes back to the page it was opened from', async () => {
  await save('1', 'Welcome');

  show({ reference: 'user:7' });
  await open('Welcome');
  fireEvent.click(await screen.findByRole('link', { name: 'Back' }));

  expect(await screen.findByRole('link', { name: 'Welcome' })).toBeTruthy();
  expect(window.location.pathname).toBe('/');
});

it("doesn't go back to another site", () => {
  expect(parentPath('/orders/1')).toBe('/orders/1');
  expect(parentPath('//example.com')).toBeUndefined();
  expect(parentPath('/\\example.com')).toBeUndefined();
  expect(parentPath('javascript:alert(1)')).toBeUndefined();
  expect(parentPath(undefined)).toBeUndefined();
});

it('sends an email again, to another address', async () => {
  await save('1', 'Welcome');

  show({ reference: 'user:7' });
  await open('Welcome');

  fireEvent.click(await screen.findByRole('button', { name: 'Send again' }));

  const to = (await screen.findByLabelText('To')) as HTMLInputElement;

  expect(to.value).toBe('ada@example.com');

  fireEvent.change(to, { target: { value: 'ada@example.org' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send' }));

  expect(await screen.findByRole('status')).toBeTruthy();
  expect(resend).toHaveBeenCalledWith({ emailId: '1', to: 'ada@example.org' });
});

it("doesn't link to an email that can't be shown", async () => {
  await save('1', 'New password', false);

  show({ reference: 'user:7' });

  expect(await screen.findByText('New password')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'New password' })).toBeNull();
});

it("says why an email can't be shown, or sent again, if its page is opened anyway", async () => {
  await save('1', 'New password', false);

  visit('/sent-emails/1');

  expect(await screen.findByText(/may have secrets/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
});

it('has a page with all emails, which finds them by address or subject', async () => {
  await save('1', 'Welcome');
  await save('2', 'Your order');

  visit('/sent-emails');

  expect(await screen.findByRole('link', { name: 'Welcome' })).toBeTruthy();

  fireEvent.change(screen.getByLabelText('Search'), {
    target: { value: 'ORDER' },
  });

  await waitFor(() =>
    expect(screen.queryByRole('link', { name: 'Welcome' })).toBeNull(),
  );

  await open('Your order');
  fireEvent.click(await screen.findByRole('link', { name: 'Back to Emails' }));

  expect(await screen.findByRole('link', { name: 'Your order' })).toBeTruthy();
  expect(window.location.search).toBe('?search=ORDER');
});

it('says why an email was not sent, and tries it again', async () => {
  await saveFailure('1', true);
  await saveFailure('1', false);

  show({ reference: 'user:7' });

  expect(await screen.findByText('Not sent after 2 attempts')).toBeTruthy();
  expect(screen.getByText("Couldn't be sent: Not verified")).toBeTruthy();
  expect(
    screen.getByText(/^1\..*ses: Couldn't be sent: Timeout$/),
  ).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Welcome' })).toBeNull();

  expect(screen.queryAllByTitle("Some emails weren't sent")).not.toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

  expect(await screen.findByText(/will be tried again/)).toBeTruthy();
  expect(screen.queryAllByTitle("Some emails weren't sent")).toEqual([]);
  expect(retry).toHaveBeenCalledWith('1');
  expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
});

it('tells that an email was sent after some attempts', async () => {
  await saveFailure('1', true);
  await save('1', 'Welcome');

  show({ reference: 'user:7' });

  expect(await screen.findByText('Sent after 2 attempts')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Welcome' })).toBeTruthy();
});

it('has a filter for the emails that were not sent', async () => {
  await save('1', 'Your order');
  await saveFailure('2', false);

  visit('/sent-emails?status=unsent');

  expect(await screen.findByText('Welcome')).toBeTruthy();
  expect(screen.queryByText('Your order')).toBeNull();
});
