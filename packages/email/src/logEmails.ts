import type { EmailTransport } from './transport.js';

/** Only logs the emails, for development: nobody gets them. */
export function logEmails(): EmailTransport {
  return {
    name: 'log',

    async send({ to, subject, text, attachments = [] }) {
      const files = attachments.map(
        ({ filename }) => `Attached: ${filename}\n`,
      );

      console.log(`Email to ${to}: ${subject}\n\n${text}\n${files.join('')}`);
    },
  };
}
