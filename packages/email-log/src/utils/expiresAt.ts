import { databaseTime } from '@tradk/db';
import type { KeepContent } from '@tradk/email';

import { DAY } from './days.js';

/** When a content that's kept from now on goes. `null`: never. */
export function expiresAt(keepContent: Exclude<KeepContent, false>) {
  return keepContent === 'forever'
    ? null
    : databaseTime(keepContent.days * DAY);
}
