import type { SmsTransport } from './transport.js';

/** Only logs the SMS, for development: nobody gets them. */
export function logSms(): SmsTransport {
  return {
    name: 'log',

    async send({ to, text }) {
      console.log(`SMS to ${to}: ${text}`);
    },
  };
}
