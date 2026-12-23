import { randomUUID } from 'node:crypto';
import type { Mailer, RenderedEmail } from '@tradk/email';

import type {
  LoadRequest,
  MailerInfo,
  RenderRequest,
  SendRequest,
} from '../shared/api.js';
import { decodeData, encodeData } from '../shared/data.js';
import type { AppModules } from './appModules.js';

/** What the page can ask for, by path. */
export function createApi(modules: AppModules) {
  return {
    '/api/emails': () => describeMailer(modules),
    '/api/load': (body: LoadRequest) => loadData(modules, body),
    '/api/render': async (body: RenderRequest) =>
      render(await modules.mailer(), body),
    '/api/send': async (body: SendRequest) =>
      sendTest(await modules.mailer(), body),
  };
}

async function describeMailer(modules: AppModules): Promise<MailerInfo> {
  const { emails, transport } = await modules.mailer();

  return {
    transport: transport.name,
    canLoad: modules.canLoad,
    emails: Object.entries(emails).map(([name, { samples = {} }]) => ({
      name,
      samples: encodeData(samples) as Record<string, unknown>,
    })),
  };
}

/** The email's data for a payload, from the app's database. */
async function loadData(
  modules: AppModules,
  { email, payload }: LoadRequest,
): Promise<{ data: unknown }> {
  const mailer = await modules.mailer();

  checkEmail(mailer, email);

  const tradk = await modules.tradk();
  const data = await tradk.run(() => mailer.load(email, payload));

  if (!data) {
    throw new Error('Nothing is sent for this: `load()` returned no data.');
  }

  return { data: encodeData(data) };
}

function render(
  mailer: Mailer,
  { email, data }: RenderRequest,
): Promise<RenderedEmail> {
  checkEmail(mailer, email);

  return mailer.render(email, decodeData(data) as object);
}

/** Sends the email to the given addresses instead of its own. */
async function sendTest(
  mailer: Mailer,
  { to, ...request }: SendRequest,
): Promise<{ sent: number }> {
  if (to.length === 0) {
    throw new Error('Give an address to send the email to.');
  }

  const { subject, html, text } = await render(mailer, request);

  for (const address of to) {
    await mailer.send({ id: randomUUID(), to: address, subject, html, text });
  }

  return { sent: to.length };
}

function checkEmail(mailer: Mailer, name: string): void {
  if (!Object.hasOwn(mailer.emails, name)) {
    throw new Error(`The mailer has no email "${name}".`);
  }
}
