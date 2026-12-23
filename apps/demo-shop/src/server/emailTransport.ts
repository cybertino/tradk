import { logEmails, type EmailTransport } from '@tradk/email';
import { useSes } from '@tradk/email-ses';
import { useSmtp } from '@tradk/email-smtp';

const { SES_REGION, SMTP_URL } = process.env;

/** With Amazon SES or a mail server, by what `.env` has. Without either, emails are only logged. */
export function emailTransport(): EmailTransport {
  if (SES_REGION) {
    return useSes({ region: SES_REGION });
  }

  if (SMTP_URL) {
    return useSmtp({ url: SMTP_URL });
  }

  return logEmails();
}
