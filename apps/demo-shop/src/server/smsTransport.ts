import { logSms, type SmsTransport } from '@tradk/sms';
import { useAwsSms } from '@tradk/sms-aws';

const { SMS_REGION, SMS_DRY_RUN } = process.env;

/** With AWS, if `.env` has its region. Otherwise SMS are only logged. */
export function smsTransport(): SmsTransport {
  if (SMS_REGION) {
    return useAwsSms({ region: SMS_REGION, dryRun: SMS_DRY_RUN === 'true' });
  }

  return logSms();
}
