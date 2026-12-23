import { createTexter } from '@tradk/sms';
import { smsLog } from '@tradk/sms-log';

import { orderReceived } from '../sms/orderReceived.ts';
import { smsTransport } from './smsTransport.ts';

/** The SMS that were sent, also a plugin of the app. */
export const sentSms = smsLog();

/** Sends the shop's SMS, in development only to the numbers in `SMS_ONLY_TO` if it's set. */
export const texter = createTexter({
  from: process.env.SMS_FROM,
  country: 'AU',
  transport: smsTransport(),
  messages: { orderReceived },
  onlyTo: process.env.SMS_ONLY_TO?.split(','),
  log: sentSms,
});
