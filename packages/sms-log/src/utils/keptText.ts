import { databaseTime } from '@tradk/db';
import type { KeepText } from '@tradk/sms';

import { DAY } from './days.js';

/** The columns for a text that's kept from now on, or isn't. */
export function keptText(text: string | undefined, keepText: KeepText) {
  if (keepText === false) {
    return {
      text: null,
      textExpiresAt: null,
      missingReason: 'not_kept' as const,
    };
  }

  return {
    text,
    textExpiresAt:
      keepText === 'forever' ? null : databaseTime(keepText.days * DAY),
    missingReason: null,
  };
}
