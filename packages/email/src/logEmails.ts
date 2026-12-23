import type { EmailTransport } from './transport.js';

/** Only logs the emails, for development: nobody gets them. */
export function logEmails(): EmailTransport {
  return {
    name: 'log',

    async send({ to, subject, text }) {
      console.log(`Email to ${to}: ${subject}\n\n${text}\n`);
    },
  };
}
