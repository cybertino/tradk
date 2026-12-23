import { createMailer, defineEmail, type EmailMessage } from '@tradk/email';

/** Shared with the test, whatever loads this file. */
const shared = globalThis as { sentEmails?: EmailMessage[] };

const hello = defineEmail({
  load: async (_context, { name }: { name: string }) =>
    name === 'nobody' ? undefined : { name, at: new Date('2026-01-02') },
  to: ({ name }) => `${name}@example.com`,
  subject: ({ name }) => `For ${name}`,
  template: () => import('./Hello.tsx'),
  samples: { ada: { name: 'Ada', at: new Date('2025-01-02') } },
});

export const mailer = createMailer({
  from: 'shop@example.com',
  transport: {
    name: 'test',

    async send(message) {
      (shared.sentEmails ??= []).push(message);
    },
  },
  emails: { hello },
});
